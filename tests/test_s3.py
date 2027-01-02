"""The S3 client: its signature against the worked example in AWS's documentation, and its requests against a small in-process store
that refuses a body whose hash is not the one signed, or a signature that is not the one the request should carry."""
import hashlib
import io
import re
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from app.s3 import EMPTY_SHA256, S3Client, S3Error, authorization

ACCESS = "AKIAIOSFODNN7EXAMPLE"
SECRET = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"


class SignatureTests(unittest.TestCase):
    def test_it_matches_the_get_object_example_in_the_aws_documentation(self):
        headers = {"host": "examplebucket.s3.amazonaws.com", "range": "bytes=0-9", "x-amz-content-sha256": EMPTY_SHA256,
                   "x-amz-date": "20130524T000000Z"}
        header = authorization("GET", "/test.txt", "", headers, EMPTY_SHA256, ACCESS, SECRET, "us-east-1", "20130524T000000Z")
        self.assertEqual(header, "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request,"
                                 "SignedHeaders=host;range;x-amz-content-sha256;x-amz-date,"
                                 "Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41")

    def test_a_changed_payload_hash_or_key_changes_the_signature(self):
        base = {"host": "h", "x-amz-content-sha256": EMPTY_SHA256, "x-amz-date": "20130524T000000Z"}
        first = authorization("PUT", "/b/k", "", base, EMPTY_SHA256, ACCESS, SECRET, "us-east-1", "20130524T000000Z")
        other = dict(base, **{"x-amz-content-sha256": hashlib.sha256(b"x").hexdigest()})
        self.assertNotEqual(first, authorization("PUT", "/b/k", "", other, other["x-amz-content-sha256"], ACCESS, SECRET, "us-east-1",
                                                 "20130524T000000Z"))
        self.assertNotEqual(first, authorization("PUT", "/b/k", "", base, EMPTY_SHA256, ACCESS, SECRET + "x", "us-east-1", "20130524T000000Z"))


class FakeStore(BaseHTTPRequestHandler):
    objects = {}
    seen = []

    def log_message(self, *_args):
        pass

    def _check(self, body_hash):
        """Recompute the signature from what arrived and compare it with the one sent."""
        sent = self.headers["Authorization"] or ""
        match = re.fullmatch(r"AWS4-HMAC-SHA256 Credential=(\S+?)/(\d{8})/us-east-1/s3/aws4_request,SignedHeaders=(\S+),Signature=([0-9a-f]{64})", sent)
        if not match or match.group(1) != ACCESS:
            return False
        signed = {name: self.headers[name] for name in match.group(3).split(";")}
        expected = authorization(self.command, self.path, "", signed, self.headers["x-amz-content-sha256"], ACCESS, SECRET,
                                 "us-east-1", self.headers["x-amz-date"])
        return expected == sent and self.headers["x-amz-content-sha256"] == body_hash and signed["host"] == self.headers["Host"]

    def _answer(self, status, body=b"", headers=()):
        self.send_response(status)
        self.send_header("Content-Length", str(len(body)))
        for name, value in headers:
            self.send_header(name, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_PUT(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        if not self._check(hashlib.sha256(body).hexdigest()):
            return self._answer(403)
        self.objects[self.path] = body
        self.seen.append(("PUT", self.path, self.headers["Content-Type"]))
        self._answer(200)

    def do_GET(self):
        if not self._check(EMPTY_SHA256):
            return self._answer(403)
        body = self.objects.get(self.path)
        if body is None:
            return self._answer(404)
        wanted = re.fullmatch(r"bytes=(\d+)-(\d*)", self.headers.get("Range") or "")
        if not wanted:
            return self._answer(200, body)
        first = int(wanted.group(1))
        last = int(wanted.group(2)) if wanted.group(2) else len(body) - 1
        if first >= len(body):
            return self._answer(416)
        last = min(last, len(body) - 1)
        self._answer(206, body[first:last + 1], [("Content-Range", f"bytes {first}-{last}/{len(body)}")])

    def do_DELETE(self):
        if not self._check(EMPTY_SHA256):
            return self._answer(403)
        self.objects.pop(self.path, None)
        self._answer(204)


class ClientTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), FakeStore)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.endpoint = "http://127.0.0.1:%d" % cls.server.server_address[1]

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        FakeStore.objects.clear()
        FakeStore.seen.clear()
        self.client = S3Client(self.endpoint, "books", ACCESS, SECRET, clock=lambda: 1369353600)

    def test_a_small_object_goes_in_and_comes_back_whole(self):
        self.client.put_bytes("shelf.json", b'{"a":1}', "application/json")
        self.assertEqual(self.client.get_bytes("shelf.json"), b'{"a":1}')
        self.assertEqual(FakeStore.seen, [("PUT", "/books/shelf.json", "application/json")])

    def test_a_file_is_sent_from_disk_with_its_real_hash(self):
        data = bytes(range(256)) * 1000
        self.client.put("files/a-book.pdf", io.BytesIO(data), len(data), hashlib.sha256(data).hexdigest(), "application/pdf")
        self.assertEqual(FakeStore.objects["/books/files/a-book.pdf"], data)

    def test_a_body_that_is_not_the_one_signed_is_refused(self):
        with self.assertRaises(S3Error) as caught:
            self.client.put("files/x.pdf", b"changed", 7, hashlib.sha256(b"original").hexdigest())
        self.assertEqual(caught.exception.status, 403)
        self.assertNotIn("/books/files/x.pdf", FakeStore.objects)

    def test_wrong_keys_are_refused(self):
        wrong = S3Client(self.endpoint, "books", ACCESS, "not-the-secret", clock=lambda: 1369353600)
        with self.assertRaises(S3Error) as caught:
            wrong.put_bytes("k", b"v")
        self.assertEqual(caught.exception.status, 403)

    def test_a_range_comes_back_as_a_partial_answer(self):
        self.client.put_bytes("files/b.pdf", bytes(range(100)))
        download = self.client.open("files/b.pdf", "bytes=10-19")
        try:
            self.assertEqual((download.status, download.header("Content-Range")), (206, "bytes 10-19/100"))
            self.assertEqual(download.read(), bytes(range(10, 20)))
        finally:
            download.close()

    def test_a_missing_object_is_404_and_reads_as_none(self):
        with self.assertRaises(S3Error) as caught:
            self.client.open("nope")
        self.assertEqual(caught.exception.status, 404)
        self.assertIsNone(self.client.get_bytes("nope"))

    def test_a_range_past_the_end_is_416(self):
        self.client.put_bytes("k", b"abc")
        with self.assertRaises(S3Error) as caught:
            self.client.open("k", "bytes=99-")
        self.assertEqual(caught.exception.status, 416)

    def test_delete_removes_an_object_and_does_not_mind_one_that_is_gone(self):
        self.client.put_bytes("k", b"abc")
        self.client.delete("k")
        self.client.delete("k")
        self.assertNotIn("/books/k", FakeStore.objects)

    def test_a_store_that_cannot_be_reached_is_status_zero(self):
        gone = S3Client("http://127.0.0.1:1", "books", ACCESS, SECRET, timeout=1)
        with self.assertRaises(S3Error) as caught:
            gone.get_bytes("k")
        self.assertEqual(caught.exception.status, 0)

    def test_an_object_larger_than_asked_is_refused_rather_than_read_into_memory(self):
        self.client.put_bytes("big", b"x" * 100)
        with self.assertRaises(S3Error):
            self.client.get_bytes("big", limit=10)

    def test_the_endpoint_and_keys_are_checked(self):
        for endpoint in ("ftp://h", "http://", "http://u:p@h", "http://h/path"):
            with self.assertRaises(ValueError, msg=endpoint):
                S3Client(endpoint, "b", "a", "s")
        with self.assertRaises(ValueError):
            S3Client("http://h", "", "a", "s")


if __name__ == "__main__":
    unittest.main()
