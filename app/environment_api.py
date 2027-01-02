"""The addresses of the services on the Explore environment page, served only to a signed-in visitor.

    GET /api/environment/services     [{"id": "argocd", "href": "https://argocd.lab.internal/"}, ...]

The addresses are not part of the page's script: they are a file of the image (ENVIRONMENT_DATA_DIR, default
app/environment_data/services.json) that this service reads and sends to a caller whose sign-in checks out (the same check as the
library's, app/books_api.py: any account the provider vouches for, an editor or not). Nothing is answered to a caller with no sign-in,
not even whether the path exists. The file is read-only data; it is checked when it is first read (a list of an id and an https address
each, with no user name, no password and no repeated id) and a file that fails the check is a failure of the service, never a page of
half of it.
"""

import hashlib
import json
import os
import re
import threading
from pathlib import Path
from urllib.parse import urlsplit

from . import books_api
from .library_shelf import ApiError, only as _only

_PATH = "/api/environment/services"
_ID = re.compile(r"[a-z0-9][a-z0-9-]{0,39}")
_lock = threading.Lock()
_kept = []  # [(body, etag)] once the file has been read and has passed; the data does not change while the process runs


def _file():
    return Path(os.environ.get("ENVIRONMENT_DATA_DIR") or Path(__file__).resolve().parent / "environment_data") / "services.json"


def reset_state():
    """Forget what is cached in the process, for isolated tests."""
    with _lock:
        _kept.clear()


def _checked(text):
    services = json.loads(text)
    if not isinstance(services, list) or not services:
        raise ValueError("not a list of services")
    seen = set()
    for service in services:
        if not isinstance(service, dict) or set(service) != {"id", "href"}:
            raise ValueError("a service is an id and an address")
        if not isinstance(service["id"], str) or not _ID.fullmatch(service["id"]) or service["id"] in seen:
            raise ValueError("an id is a short lower-case name, used once")
        seen.add(service["id"])
        address = urlsplit(service["href"]) if isinstance(service["href"], str) else None
        if address is None or address.scheme != "https" or not address.hostname or address.username or address.password:
            raise ValueError("an address is a plain https address")
    return services


def _entry():
    with _lock:
        if _kept:
            return _kept[0]
    try:
        services = _checked(_file().read_text(encoding="utf-8"))
    except (OSError, ValueError):  # JSONDecodeError and UnicodeDecodeError are ValueErrors
        raise ApiError(503, "the services are not available")
    body = json.dumps(services, separators=(",", ":")).encode() + b"\n"
    found = (body, '"' + hashlib.sha256(body).hexdigest()[:32] + '"')
    with _lock:
        _kept[:] = [found]
    return found


def _call(environ, path, head, start_response):
    books_api._who(environ, write=False)  # 401 (no sign-in or a bad one), 429 or 503, as for the library: before anything is looked up
    if path != _PATH:
        raise ApiError(404, "not found")
    body, etag = _entry()
    headers = [("Content-Type", "application/json; charset=utf-8"), ("ETag", etag), ("Cache-Control", "private, no-cache"),
               ("Vary", "Authorization")] + books_api._SECURITY_HEADERS
    if environ.get("HTTP_IF_NONE_MATCH", "") == etag:
        start_response("304 Not Modified", headers)
        return []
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
