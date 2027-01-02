"""Shared by the books library tests: an in-memory store standing in for the bucket, a WSGI caller, and the base test case."""
import hashlib
import io
import json
import re
from unittest import mock
from urllib.parse import quote
from wsgiref.util import setup_testing_defaults
import unittest

from app import books_api
from app.dashboard_api import Forbidden, IdentityUnavailable, RateLimited, Unauthorized
from app.s3 import S3Error

EDITOR = {"subject": "editor-1", "groups": ["bashdojo-books-editor"]}
VISITOR = {"subject": "visitor-1", "groups": []}
OTHER_VISITOR = {"subject": "visitor-2", "groups": []}
PDF = b"%PDF-1.4\n" + bytes(range(256)) * 20
PNG = b"\x89PNG\r\n\x1a\n" + bytes(300)


class FakeDownload:
    def __init__(self, status, headers, data):
        self.status, self._headers, self._data, self.closed = status, headers, io.BytesIO(data), False

    def header(self, name, default=None):
        return self._headers.get(name, default)

    def read(self, size=65536):
        return self._data.read(size)

    def close(self):
        self.closed = True


class FakeStore:
    """The bucket: a dict, with switches to make a kind of call fail."""

    def __init__(self):
        self.objects = {}
        self.fail_put = set()
        self.down = False
        self.downloads = []

    def _check(self, key, prefixes=None):
        if self.down:
            raise S3Error(0, "store unreachable")
        if prefixes and any(key.startswith(prefix) for prefix in prefixes):
            raise S3Error(500, "refused")

    def put(self, key, body, length, sha256_hex, content_type="application/octet-stream"):
        self._check(key, self.fail_put)
        data = body if isinstance(body, bytes) else body.read()
        assert len(data) == length and hashlib.sha256(data).hexdigest() == sha256_hex, "the signed length and hash are the body's"
        self.objects[key] = data

    def put_bytes(self, key, data, content_type="application/octet-stream"):
        self.put(key, data, len(data), hashlib.sha256(data).hexdigest(), content_type)

    def get_bytes(self, key, limit=0):
        self._check(key)
        return self.objects.get(key)

    def open(self, key, byte_range=None):
        self._check(key)
        if key not in self.objects:
            raise S3Error(404)
        data = self.objects[key]
        if not byte_range:
            download = FakeDownload(200, {"Content-Length": str(len(data)), "ETag": '"abc"'}, data)
        else:
            first, last = re.fullmatch(r"bytes=(\d*)-(\d*)", byte_range).groups()
            first = int(first or 0)
            last = min(int(last) if last else len(data) - 1, len(data) - 1)
            if first >= len(data):
                raise S3Error(416)
            download = FakeDownload(206, {"Content-Length": str(last - first + 1), "Content-Range": f"bytes {first}-{last}/{len(data)}",
                                          "ETag": '"abc"'}, data[first:last + 1])
        self.downloads.append(download)
        return download

    def delete(self, key):
        self._check(key)
        self.objects.pop(key, None)


def shelf_json(*shelves):
    return (json.dumps({"version": 1, "shelves": list(shelves)}) + "\n").encode()


def book(book_id, title="A book", visibility="public", ext="pdf", **extra):
    return {"id": book_id, "title": title, "ext": ext, "pages": 3, "bytes": len(PDF), "sha256": "0" * 64,
            "visibility": visibility, "added": "2027-01-02T00:00:00Z", **extra}


def identity_for(environ, any_user=False):
    """What app.dashboard_api.authorize answers for the test tokens. A signed-in person who is not an editor (`visitor`, `visitor2`) is
    known only to a caller that asks for any_user, as the library's editor checks do not."""
    header = environ.get("HTTP_AUTHORIZATION", "")
    if any_user and header in ("Bearer visitor", "Bearer visitor2"):
        return VISITOR if header == "Bearer visitor" else OTHER_VISITOR
    return {"Bearer editor": lambda: EDITOR, "Bearer visitor": _raise(Forbidden), "Bearer visitor2": _raise(Forbidden),
            "Bearer bad": _raise(Unauthorized), "Bearer busy": _raise(RateLimited),
            "Bearer down": _raise(IdentityUnavailable)}[header]()


def _raise(error):
    def fail():
        raise error
    return fail


def call(method, path, headers=None, body=b"", meta=None):
    environ = {"REQUEST_METHOD": method, "PATH_INFO": path, "QUERY_STRING": "", "wsgi.input": io.BytesIO(body)}
    if body or method in ("POST", "PATCH"):
        environ["CONTENT_LENGTH"] = str(len(body))
    if meta is not None:
        environ["HTTP_X_BOOK_META"] = quote(json.dumps(meta))
    for name, value in (headers or {}).items():
        environ["HTTP_" + name.upper().replace("-", "_")] = value
    setup_testing_defaults(environ)
    environ["wsgi.input"] = io.BytesIO(body)
    captured = {}

    def start_response(status, response_headers):
        captured["status"], captured["headers"] = status, dict(response_headers)

    chunks = books_api.app(environ, start_response)
    data = b"".join(chunks)
    if hasattr(chunks, "close"):
        chunks.close()
    return captured["status"], captured["headers"], data


def as_json(result):
    status, headers, body = result
    return status, headers, json.loads(body)


EDITOR_AUTH = {"Authorization": "Bearer editor"}
VISITOR_AUTH = {"Authorization": "Bearer visitor"}  # signed in, not an editor: what every reader now needs


class LibraryCase(unittest.TestCase):
    def setUp(self):
        books_api.reset_state()
        self.store = FakeStore()
        patches = [mock.patch.object(books_api, "_s3", return_value=self.store),
                   mock.patch.object(books_api, "authorize", side_effect=identity_for),
                   mock.patch.object(books_api, "_log")]
        self.authorize, self.log = patches[1].start(), patches[2].start()
        patches[0].start()
        self.addCleanup(mock.patch.stopall)

    def seed(self):
        self.store.objects["shelf.json"] = shelf_json(
            {"name": "Kubernetes", "blurb": "Clusters.", "books": [book("open-book", "Open book", author="An Author"),
                                                                 book("closed-book", "Closed book", "private")]},
            {"name": "Secrets", "blurb": "", "books": [book("hidden", "Hidden", "private")]})
        for book_id in ("open-book", "closed-book", "hidden"):
            self.store.objects[f"files/{book_id}.pdf"] = PDF

    def shelf(self, headers=VISITOR_AUTH):
        return as_json(call("GET", "/api/library/shelf", headers))

    def add(self, meta=None, body=PDF, headers=EDITOR_AUTH):
        meta = {"title": "Linux Notes", "shelf": "Linux"} if meta is None else meta
        return as_json(call("POST", "/api/library/books", headers, body, meta))
