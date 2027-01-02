"""A signed-in visitor's saved data (notes and learning progress), kept as one small file per account in the library's bucket.

    GET    /api/account/data    the saved data and its version: {"version": n, "data": {...} or null}. Version 0 is "nothing saved yet".
    PUT    /api/account/data    replace it: body {"data": {...}}, header If-Match: <the version last read>. A different version
                                answers 412 with the version that is there now, so nothing is overwritten unseen (the browser
                                reads, merges and sends again).
    DELETE /api/account/data    delete it for good.

Who the caller is comes from the same sign-in check as the library's (books_api._identity, with `any_user`: being an editor is not
needed, only a valid sign-in from the provider the site is set up with: app/visitor_auth.py). The file is named from a hash of the account's subject, so the bucket holds no user names, and a token can reach only
its own file. The service stores what it is sent as long as it is the right shape and size; the browser merges and decides what it
means. Nothing here is served to anyone else, and nothing is logged about what it holds or whose it is.
"""

import hashlib
import json
import re
import threading
from datetime import datetime, timezone

from . import books_api
from .dashboard_api import IdentityUnavailable, RateLimited, Unauthorized
from .library_shelf import ApiError, only as _only
from .s3 import S3Error

MAX_BYTES = 2_500_000
_KEYS = ("notes", "deleted", "progress")
_LIMITS = {"notes": (list, 2000), "deleted": (dict, 5000), "progress": (dict, 200)}
_lock = threading.Lock()
_REASONS = {200: "OK", 400: "Bad Request", 401: "Unauthorized", 405: "Method Not Allowed", 411: "Length Required",
            412: "Precondition Failed", 413: "Payload Too Large", 428: "Precondition Required", 429: "Too Many Requests",
            503: "Service Unavailable"}


def _subject(environ):
    try:
        identity = books_api._identity(environ, any_user=True)
    except Unauthorized:
        raise ApiError(401, "authentication required")
    except RateLimited:
        raise ApiError(429, "rate limit exceeded", [("Retry-After", "60")])
    except IdentityUnavailable:
        raise ApiError(503, "identity service unavailable")
    if identity is None:
        raise ApiError(401, "authentication required")
    return identity["subject"]


def _key(subject):
    return "accounts/" + hashlib.sha256(("account:" + subject).encode("utf-8")).hexdigest() + ".json"


def _valid(data):
    if not isinstance(data, dict) or not data or set(data) - set(_KEYS):
        return False
    for name, value in data.items():
        kind, most = _LIMITS[name]
        if not isinstance(value, kind) or len(value) > most:
            return False
    if any(not isinstance(note, dict) for note in data.get("notes", ())):
        return False
    if any(not isinstance(id_, str) or len(id_) > 100 or isinstance(at, bool) or not isinstance(at, (int, float))
           for id_, at in data.get("deleted", {}).items()):
        return False
    return all(isinstance(key, str) and len(key) <= 100 and isinstance(one, dict) for key, one in data.get("progress", {}).items())


def _body(environ):
    try:
        length = int(environ.get("CONTENT_LENGTH") or "")
    except ValueError:
        raise ApiError(411, "Content-Length is required")
    if length > MAX_BYTES:
        raise ApiError(413, f"saved data is limited to {MAX_BYTES // 1000} KB")
    raw = environ["wsgi.input"].read(length) if length > 0 else b""
    if len(raw) != length or not raw:
        raise ApiError(400, "the body is empty or ended before its Content-Length")
    try:
        body = json.loads(raw)
    except ValueError:
        raise ApiError(400, "the body is not JSON")
    if not isinstance(body, dict) or set(body) != {"data"} or not _valid(body["data"]):
        raise ApiError(400, 'send {"data": {...}} with notes, deleted and progress in the shapes the site keeps them')
    return body["data"]


def _version_sent(environ):
    raw = environ.get("HTTP_IF_MATCH", "").strip().strip('"')
    if not re.fullmatch(r"\d{1,9}", raw):
        raise ApiError(428, "send If-Match with the version you last read (0 if there is none)")
    return int(raw)


def _read(s3, key):
    """(version, data) as stored; (0, None) for an account with nothing saved. A file that cannot be read is an error: never overwritten."""
    try:
        raw = s3.get_bytes(key, limit=MAX_BYTES + 4096)
    except S3Error as error:
        books_api._log("account.store_error", where="read", status=error.status)
        raise ApiError(503, "account storage unavailable")
    if raw is None:
        return 0, None
    try:
        stored = json.loads(raw)
        if not isinstance(stored, dict) or not isinstance(stored["version"], int) or not _valid(stored["data"]):
            raise ValueError
    except (ValueError, KeyError):
        books_api._log("account.bad_file")
        raise ApiError(503, "the saved data is not readable")
    return stored["version"], stored["data"]


def _get_call(environ):
    s3 = books_api._s3()
    with _lock:
        version, data = _read(s3, _key(_subject(environ)))
    return 200, {"version": version, "data": data}


def _put_call(environ):
    key = _key(_subject(environ))
    sent = _version_sent(environ)
    data = _body(environ)
    s3 = books_api._s3()
    with _lock:
        version, _ = _read(s3, key)
        if version != sent:
            return 412, {"error": "the saved data changed since you read it", "version": version}
        stored = {"version": version + 1, "updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "data": data}
        try:
            s3.put_bytes(key, (json.dumps(stored, separators=(",", ":"), ensure_ascii=False) + "\n").encode("utf-8"), "application/json")
        except S3Error as error:
            books_api._log("account.store_error", where="write", status=error.status)
            raise ApiError(503, "account storage unavailable")
    books_api._log("account.put", version=version + 1, bytes=len(json.dumps(data)))
    return 200, {"version": version + 1}


def _delete_call(environ):
    key = _key(_subject(environ))
    s3 = books_api._s3()
    with _lock:
        try:
            s3.delete(key)
        except S3Error as error:
            books_api._log("account.store_error", where="delete", status=error.status)
            raise ApiError(503, "account storage unavailable")
    books_api._log("account.delete")
    return 200, {"deleted": True}


def app(environ, start_response):
    method = environ.get("REQUEST_METHOD", "GET")
    path = environ.get("PATH_INFO", "/") or "/"
    head = method == "HEAD"
    try:
        if path != "/api/account/data":
            raise ApiError(404, "not found")
        _only(method, "GET", "HEAD", "PUT", "DELETE")
        status, payload = {"GET": _get_call, "HEAD": _get_call, "PUT": _put_call, "DELETE": _delete_call}[method](environ)
    except ApiError as error:
        return books_api._send(start_response, f"{error.status} {_REASONS.get(error.status, books_api._REASONS.get(error.status, 'Error'))}",
                               {"error": error.message}, head, error.headers)
    return books_api._send(start_response, f"{status} {_REASONS[status]}", payload, head)
