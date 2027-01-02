"""The books library API: a shelf of books kept as files in an S3 bucket, with no database.

    GET    /api/library/shelf           the shelves. Every call needs a sign-in: any signed-in account sees the public books, an editor sees all of them.
    GET    /api/library/files/<id>      one book's file, with byte ranges. The same sign-in; a private book answers 404 to anyone but an editor.
    POST   /api/library/books           an editor adds a book: the file is the body, its details are in the X-Book-Meta header.
    PATCH  /api/library/books/<id>      an editor changes a title, author, shelf or who may read it.
    DELETE /api/library/books/<id>      an editor removes a book and its file.

The bucket holds `shelf.json` (the whole shelf, replaced in one piece on each change) and `files/<id>.<ext>`. Who is who comes
from app/visitor_auth.py: the sign-in provider's ID token, checked against its published keys; an editor is a person whose `sub` is
listed in BOOKS_EDITOR_SUBJECTS. The public site stays read-only; only this service holds a key to the bucket.
Configuration, all from the environment: BOOKS_S3_ENDPOINT, BOOKS_S3_BUCKET, BOOKS_S3_ACCESS_KEY, BOOKS_S3_SECRET_KEY.
"""

import copy
import hashlib
import json
import os
import re
import sys
import tempfile
import threading
import time
from datetime import datetime, timezone
from urllib.parse import unquote

from .dashboard_api import Forbidden, IdentityUnavailable, RateLimited, Unauthorized
from .visitor_auth import authorize
from . import library_shelf as lib
from .library_shelf import ApiError, only as _only
from .s3 import S3Client, S3Error

MAX_BYTES = 100 * 1024 * 1024
_CHUNK = 64 * 1024
_MAX_JSON = 16 * 1024
_MANIFEST = "shelf.json"
_RANGE_RE = re.compile(r"bytes=\d*-\d*")
_IDENTITY_SECONDS = 30
_MAX_IDENTITIES = 64
_MANIFEST_SECONDS = 15
_SECURITY_HEADERS = [
    ("X-Content-Type-Options", "nosniff"),
    ("X-Frame-Options", "DENY"),
    ("Referrer-Policy", "no-referrer"),
    ("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; sandbox"),
    ("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()"),
    ("Cross-Origin-Resource-Policy", "same-origin"),
]
# A book's file is opened by a browser's own PDF viewer when it is opened in a tab, and Chrome shows nothing for a PDF that arrives
# with the `sandbox` directive. The rest of the policy stays: a file is never a page, so it may load nothing and be framed by no one.
_FILE_HEADERS = [(name, "default-src 'none'; frame-ancestors 'none'" if name == "Content-Security-Policy" else value)
                 for name, value in _SECURITY_HEADERS]

_manifest_lock = threading.Lock()
_manifest_cache = {"at": 0.0, "data": None}
_identity_lock = threading.Lock()
_identities = {}
_upload_slot = threading.Semaphore(1)
_clients = {}


def _log(event, **fields):
    sys.stdout.write(json.dumps({"event": event, **fields}, separators=(",", ":")) + "\n")
    sys.stdout.flush()


def _s3():
    """The client for the configured bucket (made once for each configuration)."""
    settings = tuple(os.environ.get(name, "") for name in (
        "BOOKS_S3_ENDPOINT", "BOOKS_S3_BUCKET", "BOOKS_S3_ACCESS_KEY", "BOOKS_S3_SECRET_KEY"))
    if settings not in _clients:
        try:
            _clients[settings] = S3Client(*settings)
        except ValueError as error:
            raise ApiError(503, "library storage is not configured") from error
    return _clients[settings]


def reset_state():
    """Forget what is cached in the process, for isolated tests."""
    with _manifest_lock:
        _manifest_cache.update(at=0.0, data=None)
    with _identity_lock:
        _identities.clear()
    _clients.clear()


# ---- who is asking

def _identity(environ, any_user=False):
    """None for a visitor with no token, else who the token belongs to (an editor; with `any_user`, any signed-in person, which is what
    the visitor-account service asks). A token that is not valid raises Unauthorized; a valid one of someone who is not an editor
    raises Forbidden (never with `any_user`). Answers are kept for a few seconds so that a PDF viewer asking for many pieces of a book
    does not have each of them checked again."""
    header = environ.get("HTTP_AUTHORIZATION", "")
    if not header:
        return None
    key = hashlib.sha256(header.encode("utf-8", "replace")).digest() + (b"+" if any_user else b"")
    now = time.monotonic()
    with _identity_lock:
        cached = _identities.get(key)
        if cached and cached[0] > now:
            return cached[1]
    identity = authorize(environ, any_user=True) if any_user else authorize(environ)
    with _identity_lock:
        for stale in [k for k, (until, _) in _identities.items() if until <= now]:
            del _identities[stale]
        if len(_identities) >= _MAX_IDENTITIES:
            _identities.pop(next(iter(_identities)))
        _identities[key] = (now + _IDENTITY_SECONDS, identity)
    return identity


def _who(environ, write):
    """(editor?, identity) for a request; raises ApiError for the answers that stop it. Nothing here is open to a visitor with no sign-in:
    reading needs any signed-in account, and writing needs an editor."""
    try:
        identity = _identity(environ, any_user=not write)
    except Forbidden:
        raise ApiError(403, "editor access required")
    except Unauthorized:
        raise ApiError(401, "authentication required")
    except RateLimited:
        raise ApiError(429, "rate limit exceeded", [("Retry-After", "60")])
    except IdentityUnavailable:
        raise ApiError(503, "identity service unavailable")
    if identity is None:
        raise ApiError(401, "authentication required")
    return bool(identity["groups"]), identity


# ---- the shelf (shelf.json)

def _load(s3, fresh=False):
    now = time.monotonic()
    if not fresh and _manifest_cache["data"] is not None and now - _manifest_cache["at"] < _MANIFEST_SECONDS:
        return _manifest_cache["data"]
    try:
        raw = s3.get_bytes(_MANIFEST)
    except S3Error as error:
        _log("library.store_error", where="read_shelf", status=error.status)
        raise ApiError(503, "library storage unavailable")
    if raw is None:
        data = {"version": 1, "shelves": []}
    else:
        try:
            data = json.loads(raw)
        except ValueError:
            data = None
        if not lib.valid_manifest(data):
            _log("library.bad_shelf")
            raise ApiError(503, "the shelf file is not readable")
    _manifest_cache.update(at=now, data=data)
    return data


def _save(s3, data):
    try:
        s3.put_bytes(_MANIFEST, (json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n").encode("utf-8"),
                     "application/json")
    except S3Error as error:
        _log("library.store_error", where="write_shelf", status=error.status)
        raise ApiError(503, "library storage unavailable")
    _manifest_cache.update(at=time.monotonic(), data=data)


# ---- checking what an editor sends

def _meta(environ):
    raw = environ.get("HTTP_X_BOOK_META", "")
    try:
        meta = json.loads(unquote(raw, errors="strict"))
    except (ValueError, UnicodeError):
        raise ApiError(400, "X-Book-Meta must be percent-encoded JSON")
    if not isinstance(meta, dict):
        raise ApiError(400, "X-Book-Meta must be a JSON object")
    return meta


def _json_body(environ):
    try:
        length = int(environ.get("CONTENT_LENGTH") or 0)
    except ValueError:
        raise ApiError(400, "bad content length")
    if not 0 < length <= _MAX_JSON:
        raise ApiError(400, "a JSON body of up to 16 KiB is required")
    try:
        body = json.loads(environ["wsgi.input"].read(length))
    except ValueError:
        raise ApiError(400, "the body is not JSON")
    if not isinstance(body, dict):
        raise ApiError(400, "the body must be a JSON object")
    return body


def _spool(environ):
    """Read the request body into a temporary file, counting and hashing it as it arrives: (file, length, sha256, ext)."""
    try:
        length = int(environ.get("CONTENT_LENGTH") or "")
    except ValueError:
        raise ApiError(411, "Content-Length is required")
    if length < 12:
        raise ApiError(400, "the file is empty or too small")
    if length > MAX_BYTES:
        raise ApiError(413, f"files are limited to {MAX_BYTES // (1024 * 1024)} MB")
    stream = environ["wsgi.input"]
    spool = tempfile.TemporaryFile()
    digest = hashlib.sha256()
    ext = None
    head = b""
    try:
        remaining = length
        while remaining:
            chunk = stream.read(min(_CHUNK, remaining))
            if not chunk:
                raise ApiError(400, "the body ended before its Content-Length")
            remaining -= len(chunk)
            if ext is None:
                head += chunk[:16 - len(head)]
                if len(head) >= 16 or not remaining:
                    ext = lib.kind_of(head)
            digest.update(chunk)
            spool.write(chunk)
        spool.seek(0)
    except BaseException:
        spool.close()
        raise
    return spool, length, digest.hexdigest(), ext


# ---- the calls

def _shelf_call(environ):
    editor, _ = _who(environ, write=False)
    data = _load(_s3())
    return 200, {"editor": editor, "shelves": lib.shelves_for(data, editor)}


def _add_call(environ):
    _, identity = _who(environ, write=True)
    meta = _meta(environ)
    title = lib.text(meta.get("title"), 120, "title")
    author = lib.text(meta.get("author"), 80, "author", required=False)
    shelf_name = lib.text(meta.get("shelf"), 60, "shelf")
    visibility = lib.visibility(meta.get("visibility", "private"))
    if not _upload_slot.acquire(blocking=False):
        raise ApiError(429, "another upload is in progress", [("Retry-After", "60")])
    spool = None
    key = None
    try:
        spool, length, sha, ext = _spool(environ)
        pages = lib.pages(meta.get("pages"), ext)
        s3 = _s3()
        # Only one upload runs at a time, so the id chosen here cannot be taken by another upload before the entry is added.
        current = _load(s3, fresh=True)
        book_id = lib.slug(title, {book["id"] for shelf in current["shelves"] for book in shelf["books"]})
        key = f"files/{book_id}.{ext}"
        try:
            s3.put(key, spool, length, sha, lib.TYPES[ext])
        except S3Error as error:
            _log("library.store_error", where="write_file", status=error.status)
            raise ApiError(503, "library storage unavailable")
        book = {"id": book_id, "title": title, "ext": ext, "pages": pages, "bytes": length, "sha256": sha,
                "visibility": visibility, "added": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}
        if author:
            book["author"] = author
        with _manifest_lock:
            data = copy.deepcopy(_load(s3, fresh=True))
            shelf = next((item for item in data["shelves"] if item["name"] == shelf_name), None)
            if shelf is None:
                shelf = {"name": shelf_name, "blurb": "", "books": []}
                data["shelves"].append(shelf)
            shelf["books"].append(book)
            _save(s3, data)
        key = None
        _log("library.add", subject=identity["subject"], id=book_id, bytes=length, visibility=visibility)
        return 201, lib.view(book)
    finally:
        if key is not None:
            # The file is stored but the entry was not added: take the file out again rather than leave it with no entry.
            try:
                _s3().delete(key)
            except (S3Error, ApiError):
                _log("library.orphan_file", key=key)
        if spool is not None:
            spool.close()
        _upload_slot.release()


def _change_call(environ, book_id):
    _, identity = _who(environ, write=True)
    body = _json_body(environ)
    unknown = set(body) - {"title", "author", "shelf", "visibility"}
    if unknown or not body:
        raise ApiError(400, "send one or more of: title, author, shelf, visibility")
    s3 = _s3()
    with _manifest_lock:
        data = copy.deepcopy(_load(s3, fresh=True))
        shelf, book = lib.find(data, book_id)
        if book is None:
            raise ApiError(404, "no such book")
        if "title" in body:
            book["title"] = lib.text(body["title"], 120, "title")
        if "author" in body:
            author = lib.text(body["author"], 80, "author", required=False)
            if author:
                book["author"] = author
            else:
                book.pop("author", None)
        if "visibility" in body:
            book["visibility"] = lib.visibility(body["visibility"])
        if "shelf" in body:
            target_name = lib.text(body["shelf"], 60, "shelf")
            if target_name != shelf["name"]:
                shelf["books"].remove(book)
                target = next((item for item in data["shelves"] if item["name"] == target_name), None)
                if target is None:
                    target = {"name": target_name, "blurb": "", "books": []}
                    data["shelves"].append(target)
                target["books"].append(book)
                data["shelves"] = [item for item in data["shelves"] if item["books"] or item.get("blurb")]
        _save(s3, data)
    _log("library.change", subject=identity["subject"], id=book_id, fields=sorted(body))
    return 200, lib.view(book)


def _delete_call(environ, book_id):
    _, identity = _who(environ, write=True)
    s3 = _s3()
    with _manifest_lock:
        data = copy.deepcopy(_load(s3, fresh=True))
        shelf, book = lib.find(data, book_id)
        if book is None:
            raise ApiError(404, "no such book")
        shelf["books"].remove(book)
        data["shelves"] = [item for item in data["shelves"] if item["books"] or item.get("blurb")]
        _save(s3, data)
        try:
            s3.delete(f"files/{book_id}.{book['ext']}")
        except S3Error as error:
            _log("library.orphan_file", id=book_id, status=error.status)
    _log("library.delete", subject=identity["subject"], id=book_id)
    return 200, {"deleted": book_id}


def _file_call(environ, book_id, head, start_response):
    editor, _ = _who(environ, write=False)
    s3 = _s3()
    _, book = lib.find(_load(s3), book_id)
    if book is None or (book["visibility"] != "public" and not editor):
        raise ApiError(404, "no such book")
    requested = environ.get("HTTP_RANGE", "")
    byte_range = requested if _RANGE_RE.fullmatch(requested) and requested != "bytes=-" else None
    try:
        download = s3.open(f"files/{book_id}.{book['ext']}", byte_range)
    except S3Error as error:
        if error.status == 416:
            start_response("416 Range Not Satisfiable", [("Content-Range", f"bytes */{book.get('bytes', 0)}"),
                                                          ("Content-Length", "0"), ("Cache-Control", "no-store")] + _FILE_HEADERS)
            return []
        _log("library.store_error", where="read_file", status=error.status)
        raise ApiError(503 if error.status != 404 else 404, "the file is not available")
    headers = [("Content-Type", lib.TYPES[book["ext"]]), ("Accept-Ranges", "bytes"),
               ("Content-Disposition", f'inline; filename="{book_id}.{book["ext"]}"'),
               ("Cache-Control", "private, no-cache" if book["visibility"] == "public" else "private, no-store")] + _FILE_HEADERS
    for name in ("Content-Length", "Content-Range", "ETag"):
        value = download.header(name)
        if value:
            headers.append((name, value))
    start_response("206 Partial Content" if download.status == 206 else "200 OK", headers)
    if head:
        download.close()
        return []
    return _stream(download)


def _stream(download):
    try:
        while True:
            chunk = download.read(_CHUNK)
            if not chunk:
                return
            yield chunk
    finally:
        download.close()


def _send(start_response, status, payload, head=False, extra=()):
    body = (json.dumps(payload, separators=(",", ":")) + "\n").encode("utf-8")
    headers = [("Content-Type", "application/json; charset=utf-8"), ("Content-Length", str(len(body))),
               ("Cache-Control", "no-store")] + _SECURITY_HEADERS + list(extra)
    start_response(status, headers)
    return [] if head else [body]


_REASONS = {200: "OK", 201: "Created", 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found",
            405: "Method Not Allowed", 411: "Length Required", 413: "Payload Too Large", 415: "Unsupported Media Type",
            429: "Too Many Requests", 503: "Service Unavailable"}


def app(environ, start_response):
    method = environ.get("REQUEST_METHOD", "GET")
    path = environ.get("PATH_INFO", "/") or "/"
    head = method == "HEAD"
    try:
        if path == "/healthz":
            return _send(start_response, "200 OK", {"status": "ok"}, head)
        if path == "/api/library/shelf":
            _only(method, "GET", "HEAD")
            status, payload = _shelf_call(environ)
        elif path.startswith("/api/library/files/"):
            _only(method, "GET", "HEAD")
            book_id = path.removeprefix("/api/library/files/")
            if not lib.ID_RE.fullmatch(book_id):
                raise ApiError(404, "no such book")
            return _file_call(environ, book_id, head, start_response)
        elif path == "/api/library/books":
            _only(method, "POST")
            status, payload = _add_call(environ)
        elif path.startswith("/api/library/books/"):
            _only(method, "PATCH", "DELETE")
            book_id = path.removeprefix("/api/library/books/")
            if not lib.ID_RE.fullmatch(book_id):
                raise ApiError(404, "no such book")
            status, payload = (_change_call if method == "PATCH" else _delete_call)(environ, book_id)
        else:
            raise ApiError(404, "not found")
    except ApiError as error:
        return _send(start_response, f"{error.status} {_REASONS.get(error.status, 'Error')}", {"error": error.message}, head,
                     error.headers)
    return _send(start_response, f"{status} {_REASONS[status]}", payload, head)
