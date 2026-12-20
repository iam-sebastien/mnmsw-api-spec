"""Platform Engineering Lab: a small portfolio service whose job is to be built, scanned, signed and deployed.

It is a plain WSGI application (standard library only), served by gunicorn in the container. The public portfolio is
static and deliberately dependency-light; the point is the platform around it: tests with coverage, dependency and
image scans, an SBOM, a signature, and a handoff to a separate CD repository.

Routes
  GET /            browser portfolio, or JSON service identity for machine clients
  GET /portfolio   browser portfolio
  GET /projects    engineering projects and platform proof
  GET /journal     engineering notes and lessons learned
  GET /architecture infrastructure architecture explorer
  GET /security    security and DevSecOps controls
  GET /observability monitoring, logs and traces
  GET /docs        engineering documentation index
  GET /api/version machine-readable service identity
  GET /healthz     "ok", for liveness and readiness probes
  GET /api/greet   ?name=<text>  a greeting; the name is validated (1-40 of letters, digits, space . _ -)
  GET /metrics     request counters in the Prometheus text format
Every response carries the usual hardening headers, which is what a dynamic scan looks for first.
"""

import json
import os
import re
import threading
from pathlib import Path
from urllib.parse import parse_qs

SERVICE = "mnmsw-api-spec"

# The one input this service accepts. Anything outside it is a 400, not an echo.
_NAME_RE = re.compile(r"[A-Za-z0-9 ._-]{1,40}")

# Sent with every response. The service returns JSON and text only, so the policy can forbid everything.
SECURITY_HEADERS = [
    ("X-Content-Type-Options", "nosniff"),
    ("X-Frame-Options", "DENY"),
    ("Referrer-Policy", "no-referrer"),
    ("Content-Security-Policy", "default-src 'none'; style-src 'self'; img-src 'self'; frame-ancestors 'none'"),
    ("Cache-Control", "no-store"),
    # What the OWASP ZAP baseline scan of the delivery pipeline reports as a warning when it is missing, and a warning
    # stops the delivery before production. A JSON service needs no browser feature and shares nothing with other origins.
    ("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()"),
    ("Cross-Origin-Resource-Policy", "same-origin"),
    ("Cross-Origin-Opener-Policy", "same-origin"),
    ("Cross-Origin-Embedder-Policy", "require-corp"),
]

_ROUTES = ("/", "/portfolio", "/projects", "/journal", "/architecture", "/healthz", "/api/greet", "/api/version", "/metrics")
_PAGE_ROUTES = {
    "/portfolio": "index.html",
    "/projects": "projects.html",
    "/journal": "journal.html",
    "/architecture": "architecture.html",
    "/security": "security.html",
    "/observability": "observability.html",
    "/docs": "docs.html",
}
_STATIC_DIR = Path(__file__).with_name("static")
_ASSET_TYPES = {
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
}

# Request counts by (route, status code). Unknown paths all count as "other", so a scanner probing random URLs
# cannot grow the label set without limit. One gunicorn worker with threads (see the Dockerfile) keeps this
# per-process counter meaningful; the lock is for those threads.
_lock = threading.Lock()
_requests = {}


def version():
    """The build's version, read at call time so a test can change it."""
    return os.environ.get("APP_VERSION", "dev")


def _count(route, code):
    with _lock:
        _requests[(route, code)] = _requests.get((route, code), 0) + 1


def reset_counters():
    """Empty the request counters (used by the tests)."""
    with _lock:
        _requests.clear()


def _metrics_text():
    with _lock:
        items = sorted(_requests.items())
    lines = [
        "# HELP sample_app_requests_total Requests handled, by route and status code.",
        "# TYPE sample_app_requests_total counter",
    ]
    for (route, code), n in items:
        lines.append('sample_app_requests_total{route="%s",code="%s"} %d' % (route, code, n))
    lines += [
        "# HELP sample_app_info The running version.",
        "# TYPE sample_app_info gauge",
        'sample_app_info{version="%s"} 1' % _prometheus_escape(version()),
    ]
    return "\n".join(lines) + "\n"


def _send(start_response, status, body, content_type, head=False, extra=()):
    data = body.encode("utf-8")
    headers = [("Content-Type", content_type), ("Content-Length", str(len(data)))]
    headers += SECURITY_HEADERS + list(extra)
    start_response(status, headers)
    return [] if head else [data]


def _prometheus_escape(value):
    return value.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n")


def _json(start_response, status, payload, head=False, extra=()):
    return _send(start_response, status, json.dumps(payload) + "\n", "application/json", head, extra)


def _page(start_response, filename, head=False):
    """Serve a public portfolio page without introducing a frontend runtime dependency."""
    try:
        body = (_STATIC_DIR / filename).read_text(encoding="utf-8")
    except OSError:
        return _json(start_response, "503 Service Unavailable", {"error": "page unavailable"}, head)
    return _send(start_response, "200 OK", body, "text/html; charset=utf-8", head)


def _asset(start_response, path, head=False):
    """Serve the small, source-controlled portfolio assets from the assets directory."""
    relative = path.removeprefix("/assets/")
    if not relative or "/" in relative or "\\" in relative or relative in (".", ".."):
        _count(path, "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    file_path = _STATIC_DIR / "assets" / relative
    if file_path.suffix not in _ASSET_TYPES or not file_path.is_file():
        _count(path, "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    try:
        body = file_path.read_bytes()
    except OSError:
        _count(path, "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    _count(path, "200")
    headers = [("Content-Type", _ASSET_TYPES[file_path.suffix]), ("Content-Length", str(len(body)))]
    headers += SECURITY_HEADERS
    start_response("200 OK", headers)
    return [] if head else [body]


def _wants_html(environ):
    """Keep the machine-readable root contract while browsers receive the portfolio."""
    return "text/html" in environ.get("HTTP_ACCEPT", "").lower()


def app(environ, start_response):
    """The WSGI entry point."""
    method = environ.get("REQUEST_METHOD", "GET")
    path = environ.get("PATH_INFO", "/") or "/"
    route = path if path in _ROUTES else "other"

    if method not in ("GET", "HEAD"):
        _count(route, "405")
        return _json(start_response, "405 Method Not Allowed", {"error": "method not allowed"},
                     extra=[("Allow", "GET, HEAD")])
    head = method == "HEAD"

    if path.startswith("/assets/"):
        return _asset(start_response, path, head)

    if path in _PAGE_ROUTES:
        _count(route, "200")
        return _page(start_response, _PAGE_ROUTES[path], head)

    if path == "/" and _wants_html(environ):
        _count(route, "200")
        return _page(start_response, "index.html", head)

    if path == "/":
        _count(route, "200")
        return _json(start_response, "200 OK", {"service": SERVICE, "version": version()}, head)

    if path == "/healthz":
        _count(route, "200")
        return _send(start_response, "200 OK", "ok\n", "text/plain; charset=utf-8", head)

    if path == "/api/greet":
        # keep_blank_values: "?name=" is a name that is empty (a 400), not a missing name (the default).
        # fullmatch, not match with ^...$: "$" would also accept a trailing newline.
        name = parse_qs(environ.get("QUERY_STRING", ""), keep_blank_values=True).get("name", ["world"])[0]
        if not _NAME_RE.fullmatch(name):
            _count(route, "400")
            return _json(start_response, "400 Bad Request",
                         {"error": "name must be 1-40 characters: letters, digits, space, '.', '_' or '-'"}, head)
        _count(route, "200")
        return _json(start_response, "200 OK", {"message": "Hello, %s!" % name}, head)

    if path == "/api/version":
        _count(route, "200")
        return _json(start_response, "200 OK", {"service": SERVICE, "version": version()}, head)

    if path == "/metrics":
        _count(route, "200")
        return _send(start_response, "200 OK", _metrics_text(), "text/plain; version=0.0.4; charset=utf-8", head)

    _count(route, "404")
    return _json(start_response, "404 Not Found", {"error": "not found"}, head)
