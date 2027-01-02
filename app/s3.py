"""A small S3 client for the books library: path-style requests signed with AWS Signature Version 4, standard library only.

The library keeps its files in one bucket of the in-cluster SeaweedFS (plain HTTP inside the cluster). It needs four calls: put an
object, get one (a byte range of it, for a PDF viewer), delete one, and read a small one whole. Every request signs its real payload
hash, so a body that changed on the way is refused by the store. Nothing here is specific to the library: the keys it is given are
checked by the caller.
"""

import hashlib
import hmac
import http.client
import time
from urllib.parse import quote, urlsplit

EMPTY_SHA256 = hashlib.sha256(b"").hexdigest()
_CHUNK = 64 * 1024


class S3Error(Exception):
    """The store answered with an error (`status`), or could not be reached (status 0)."""

    def __init__(self, status, message=""):
        super().__init__(f"{status} {message}".strip())
        self.status = status


def _hmac(key, message):
    return hmac.new(key, message.encode("utf-8"), hashlib.sha256).digest()


def authorization(method, uri, query, headers, payload_hash, access_key, secret_key, region, amz_date):
    """The Authorization header value for one request (Signature Version 4).

    `uri` and `query` are already encoded as they are sent; `headers` maps lower-case names to the values that are signed (it must hold
    host, x-amz-content-sha256 and x-amz-date); `amz_date` looks like 20130524T000000Z.
    """
    names = sorted(headers)
    canonical_headers = "".join(f"{name}:{' '.join(headers[name].split())}\n" for name in names)
    signed = ";".join(names)
    canonical = "\n".join([method, uri, query, canonical_headers, signed, payload_hash])
    day = amz_date[:8]
    scope = f"{day}/{region}/s3/aws4_request"
    to_sign = "\n".join(["AWS4-HMAC-SHA256", amz_date, scope, hashlib.sha256(canonical.encode("utf-8")).hexdigest()])
    key = _hmac(("AWS4" + secret_key).encode("utf-8"), day)
    for part in (region, "s3", "aws4_request"):
        key = _hmac(key, part)
    signature = hmac.new(key, to_sign.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"AWS4-HMAC-SHA256 Credential={access_key}/{scope},SignedHeaders={signed},Signature={signature}"


class Download:
    """An open answer to a get: read it in pieces and close it, which also closes the connection."""

    def __init__(self, connection, response):
        self._connection = connection
        self._response = response
        self.status = response.status

    def header(self, name, default=None):
        return self._response.getheader(name, default)

    def read(self, size=_CHUNK):
        return self._response.read(size)

    def close(self):
        self._connection.close()


class S3Client:
    def __init__(self, endpoint, bucket, access_key, secret_key, region="us-east-1", timeout=30, clock=time.time):
        parts = urlsplit(endpoint)
        if parts.scheme not in ("http", "https") or not parts.hostname or parts.username or parts.path not in ("", "/"):
            raise ValueError("the S3 endpoint must be http(s)://host[:port]")
        if not bucket or not access_key or not secret_key:
            raise ValueError("the S3 bucket and keys are required")
        self._tls = parts.scheme == "https"
        self._host = parts.hostname
        self._port = parts.port or (443 if self._tls else 80)
        self._netloc = parts.netloc
        self.bucket = bucket
        self._access_key = access_key
        self._secret_key = secret_key
        self._region = region
        self._timeout = timeout
        self._clock = clock

    def _request(self, method, key, payload_hash=EMPTY_SHA256, body=None, extra=None):
        uri = "/" + quote(self.bucket, safe="") + "/" + quote(key, safe="/")
        amz_date = time.strftime("%Y%m%dT%H%M%SZ", time.gmtime(self._clock()))
        signed = {"host": self._netloc, "x-amz-content-sha256": payload_hash, "x-amz-date": amz_date}
        headers = {
            "Host": self._netloc,
            "x-amz-content-sha256": payload_hash,
            "x-amz-date": amz_date,
            "Authorization": authorization(method, uri, "", signed, payload_hash, self._access_key, self._secret_key,
                                           self._region, amz_date),
        }
        headers.update(extra or {})
        factory = http.client.HTTPSConnection if self._tls else http.client.HTTPConnection
        connection = factory(self._host, self._port, timeout=self._timeout)
        try:
            connection.request(method, uri, body=body, headers=headers)
            return connection, connection.getresponse()
        except (OSError, http.client.HTTPException) as error:
            connection.close()
            raise S3Error(0, "store unreachable") from error

    def put(self, key, body, length, sha256_hex, content_type="application/octet-stream"):
        """Store `body` (bytes or a file opened for reading) of `length` bytes, whose SHA-256 is `sha256_hex`."""
        connection, response = self._request("PUT", key, sha256_hex, body,
                                             {"Content-Length": str(length), "Content-Type": content_type})
        try:
            response.read()
        except (OSError, http.client.HTTPException) as error:
            raise S3Error(0, "store unreachable") from error
        finally:
            connection.close()
        if response.status not in (200, 201, 204):
            raise S3Error(response.status, "put refused")

    def put_bytes(self, key, data, content_type="application/octet-stream"):
        self.put(key, data, len(data), hashlib.sha256(data).hexdigest(), content_type)

    def open(self, key, byte_range=None):
        """Start a get; returns a `Download` (status 200 or 206). A missing key is S3Error(404), a bad range S3Error(416)."""
        connection, response = self._request("GET", key, extra={"Range": byte_range} if byte_range else None)
        if response.status in (200, 206):
            return Download(connection, response)
        connection.close()
        raise S3Error(response.status, "get refused")

    def get_bytes(self, key, limit=8 * 1024 * 1024):
        """A small object whole, or None where there is none."""
        try:
            download = self.open(key)
        except S3Error as error:
            if error.status == 404:
                return None
            raise
        try:
            data = download.read(limit + 1)
        except (OSError, http.client.HTTPException) as error:
            raise S3Error(0, "store unreachable") from error
        finally:
            download.close()
        if len(data) > limit:
            raise S3Error(0, "object larger than expected")
        return data

    def delete(self, key):
        """Remove an object; removing one that is not there is not an error."""
        connection, response = self._request("DELETE", key)
        try:
            response.read()
        except (OSError, http.client.HTTPException) as error:
            raise S3Error(0, "store unreachable") from error
        finally:
            connection.close()
        if response.status not in (200, 204, 404):
            raise S3Error(response.status, "delete refused")
