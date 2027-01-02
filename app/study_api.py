"""The interview questions, served only to a signed-in visitor.

    GET /api/study/books              every book's rows, in one answer: {"<slug>": [row, ...], ...}
    GET /api/study/books/<slug>       one book's rows (each row is [question, level, companies, more])
    GET /api/study/answers/<slug>     one book's answers, one entry per row in the same order ({"html": ..., "mmd": ...})

The questions and their answers are not part of the page's script: they are files of the image (STUDY_DATA_DIR, default
app/study_data/books/<slug>.json and app/study_data/answers/<slug>.json) that this service reads and sends to a caller whose sign-in
checks out (the same check as the library's, app/books_api.py: any account the provider vouches for, an editor or not). Nothing is
answered to a caller with no sign-in, not even whether a book exists. The files are read-only data; nothing is written, and the name of a
book is only ever looked up in the list of files that are there, never joined into a path.
"""

import gzip
import hashlib
import json
import os
import re
import threading
from pathlib import Path

from . import books_api
from .library_shelf import ApiError, only as _only

_SLUG = re.compile(r"[a-z0-9][a-z0-9-]{0,39}")
_KINDS = ("books", "answers")
_lock = threading.Lock()
_files = {}  # (kind, slug) -> (body, gzipped body, etag); the data does not change while the process runs


def _root():
    return Path(os.environ.get("STUDY_DATA_DIR") or Path(__file__).resolve().parent / "study_data")


def reset_state():
    """Forget what is cached in the process, for isolated tests."""
    with _lock:
        _files.clear()


def _slugs(kind):
    """The books that have a file of this kind: what is on disk, so a name that is not there is never turned into a path."""
    try:
        return sorted(path.stem for path in (_root() / kind).glob("*.json") if _SLUG.fullmatch(path.stem))
    except OSError:
        return []


def _entry(kind, slug):
    key = (kind, slug)
    with _lock:
        if key in _files:
            return _files[key]
    if slug not in _slugs(kind):
        raise ApiError(404, "no such book")
    try:
        body = (_root() / kind / f"{slug}.json").read_bytes().strip()
    except OSError:
        raise ApiError(503, "the questions are not available")
    return _keep(key, body)


def _keep(key, body):
    found = (body + b"\n", gzip.compress(body + b"\n", 6, mtime=0), '"' + hashlib.sha256(body).hexdigest()[:32] + '"')
    with _lock:
        _files[key] = found
    return found


def _all_books():
    """Every book's rows as one JSON object, put together from the files' own bytes (no need to parse them)."""
    key = ("books", "*")
    with _lock:
        if key in _files:
            return _files[key]
    slugs = _slugs("books")
    if not slugs:
        raise ApiError(503, "the questions are not available")
    parts = [json.dumps(slug).encode() + b":" + _entry("books", slug)[0].strip() for slug in slugs]
    return _keep(key, b"{" + b",".join(parts) + b"}")


def _call(environ, path, head, start_response):
    books_api._who(environ, write=False)  # 401 (no sign-in or a bad one), 429 or 503, as for the library: before anything is looked up
    if path == "/api/study/books":
        body, zipped, etag = _all_books()
    else:
        parts = path.split("/")
        if len(parts) != 5 or parts[:3] != ["", "api", "study"] or parts[3] not in _KINDS or not _SLUG.fullmatch(parts[4]):
            raise ApiError(404, "not found")
        body, zipped, etag = _entry(parts[3], parts[4])
    headers = [("Content-Type", "application/json; charset=utf-8"), ("ETag", etag), ("Cache-Control", "private, no-cache"),
               ("Vary", "Authorization, Accept-Encoding")] + books_api._SECURITY_HEADERS
    if environ.get("HTTP_IF_NONE_MATCH", "") == etag:
        start_response("304 Not Modified", headers)
        return []
    if "gzip" in environ.get("HTTP_ACCEPT_ENCODING", "").lower():
        body = zipped
        headers.append(("Content-Encoding", "gzip"))
    start_response("200 OK", headers + [("Content-Length", str(len(body)))])
    return [] if head else [body]


def app(environ, start_response):
    method = environ.get("REQUEST_METHOD", "GET")
    path = (environ.get("PATH_INFO", "/") or "/").rstrip("/")
    try:
        _only(method, "GET", "HEAD")
        return _call(environ, path, method == "HEAD", start_response)
    except ApiError as error:
        return books_api._send(start_response, f"{error.status} {books_api._REASONS.get(error.status, 'Error')}", {"error": error.message},
                               method == "HEAD", error.headers)
