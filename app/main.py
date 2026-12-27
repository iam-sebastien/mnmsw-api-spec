"""Platform Engineering Lab public web process and existing machine contracts.

The React UI is built into the image and served by this standard-library WSGI app. A separate WSGI process owns
read-only cluster access; this public process has no Kubernetes token and proxies only a sanitized status summary.

Routes
  GET /            browser portfolio, or JSON service identity for machine clients
  GET /portfolio   browser portfolio (same page as /)
  GET /architecture  the whole cluster as one map, with the path of a commit and how a reviewer gets in
  GET /about       what the lab shows, for recruiters and hiring managers, and how to check it
  GET /resume      the owner's resume (no phone or email)
  GET /environment the four private services a reviewer can open after a Keycloak sign-in (/hiring is the older address)
  GET /live        the cluster in 3D from the public status feed
  GET /kubernetes  the cluster and its platform components
  GET /kubernetes/inventory     every Argo CD application with its live sync and health
  GET /kubernetes/restore-drill  the first Velero backup and restore, recorded
  GET /ci-cd       CI/CD and GitOps delivery
  GET /ci-cd/run   one real pipeline run, from merge to staging, with its timestamps
  GET /interview   questions an interviewer would ask about the platform, each answered from the page that says it
  GET /interview-qa  the visitor's own notes, added as files and kept in their browser (the server holds none)
  GET /devsecops   security controls (/security is the older address of the same page)
  GET /devsecops/admission  what the cluster's admission checks refused or warned about, in recorded dry-runs
  GET /observability monitoring, logs and traces
  GET /projects, /docs, /work  older addresses of /architecture
  GET /dashboard   private dashboard shell (/ops is the older address); the API itself is a separate protected service
  GET /api/public/status  sanitized aggregate status from the internal read-only API, with Argo CD's application
                          names and states (app/public_inventory.py)
  GET /api/config   public OIDC issuer/client configuration, never a secret
  GET /api/version machine-readable service identity
  GET /healthz     "ok", for liveness and readiness probes
  GET /api/greet   ?name=<text>  a greeting; the name is validated (1-40 of letters, digits, space . _ -)
  GET /metrics     request counters in the Prometheus text format
Every response carries the usual hardening headers, which is what a dynamic scan looks for first.
"""

import gzip
import json
import os
import re
import threading
from functools import lru_cache
from pathlib import Path
from datetime import datetime
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from urllib.parse import parse_qs

from .public_inventory import public_applications

SERVICE = "mnmsw-api-spec"

# The one input this service accepts. Anything outside it is a 400, not an echo.
_NAME_RE = re.compile(r"[A-Za-z0-9 ._-]{1,40}")

# Browser assets are local bundles. Keycloak is the only allowed cross-origin connection for OIDC.
SECURITY_HEADERS = [
    ("X-Content-Type-Options", "nosniff"),
    ("X-Frame-Options", "DENY"),
    ("Referrer-Policy", "no-referrer"),
    ("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
     "img-src 'self' data:; media-src 'self'; font-src 'self'; connect-src 'self' https://keycloak.lab.internal; "
     "form-action 'self' https://keycloak.lab.internal; base-uri 'self'; object-src 'none'; frame-ancestors 'none'"),
    ("Cache-Control", "no-store"),
    # What the OWASP ZAP baseline scan of the delivery pipeline reports as a warning when it is missing, and a warning
    # stops the delivery before production. A JSON service needs no browser feature and shares nothing with other origins.
    ("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()"),
    ("Cross-Origin-Resource-Policy", "same-origin"),
    ("Cross-Origin-Opener-Policy", "same-origin"),
    ("Cross-Origin-Embedder-Policy", "require-corp"),
]

# Browser routes all receive the React application shell; the client renders the page for the path.
_SPA_ROUTES = (
    "/architecture", "/environment", "/resume", "/work", "/work/platform", "/work/delivery", "/work/observability",
    "/portfolio", "/live", "/about", "/hiring", "/kubernetes", "/ci-cd", "/devsecops", "/security", "/observability",
    "/ci-cd/run", "/devsecops/admission", "/kubernetes/inventory", "/kubernetes/restore-drill",
    "/interview", "/interview-qa", "/projects", "/docs", "/dashboard", "/ops",
)
_ROUTES = ("/",) + _SPA_ROUTES + (
    "/healthz", "/api/greet", "/api/version", "/api/public/status", "/api/config", "/metrics",
)
_PAGE_ROUTES = {route: "ui/index.html" for route in _SPA_ROUTES}
_STATIC_DIR = Path(__file__).with_name("static")
_UI_DIR = _STATIC_DIR / "ui"
_ASSET_TYPES = {
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webp": "image/webp",
    ".webm": "video/webm",
    ".mp4": "video/mp4",
    ".ico": "image/x-icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
}

# Text shrinks to about a third when it is sent compressed (the main script of the site goes from 527 KB to 170 KB), and the
# first paint of a client-rendered page waits for that script, so on a slow connection this is most of the wait. Images,
# fonts and video are already compressed and are sent as they are.
_COMPRESSIBLE = {".css", ".js", ".svg", ".json"}
_MIN_COMPRESS_BYTES = 1024


def _accepts_gzip(header):
    """Whether an Accept-Encoding header allows gzip: named, and not refused with q=0."""
    for part in (header or "").split(","):
        name, _, params = part.strip().partition(";")
        if name.strip().lower() not in ("gzip", "x-gzip"):
            continue
        quality = re.search(r"q\s*=\s*([^;\s]*)", params)
        try:
            return float(quality.group(1)) > 0 if quality else True
        except ValueError:
            return False
    return False


@lru_cache(maxsize=64)
def _gzipped(path, mtime_ns, size):
    """One compressed copy per file and version, made on first request (mtime=0 keeps the bytes the same every time)."""
    return gzip.compress(Path(path).read_bytes(), compresslevel=9, mtime=0)


def _encoded(file_path, body, accept_encoding):
    """The body to send and the headers that describe it: gzip when the client allows it and the file is text worth shrinking."""
    if file_path.suffix not in _COMPRESSIBLE:
        return body, []
    headers = [("Vary", "Accept-Encoding")]
    if len(body) >= _MIN_COMPRESS_BYTES and _accepts_gzip(accept_encoding):
        stat = file_path.stat()
        body = _gzipped(str(file_path), stat.st_mtime_ns, stat.st_size)
        headers.append(("Content-Encoding", "gzip"))
    return body, headers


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
    """Serve the built React application shell for a browser route."""
    try:
        body = (_STATIC_DIR / filename).read_text(encoding="utf-8")
    except OSError:
        return _json(start_response, "503 Service Unavailable", {"error": "page unavailable"}, head)
    return _send(start_response, "200 OK", body, "text/html; charset=utf-8", head)


_RANGE_RE = re.compile(r"bytes=(\d*)-(\d*)")


def _byte_range(header, size):
    """Read a single `Range: bytes=...` header against a body of `size` bytes.

    Returns (first, last) inclusive, None when the header is absent or not a single well-formed range (the whole body is
    then served, which RFC 9110 allows), or False when the range lies beyond the body. Safari will not play a video
    unless the server answers its byte-range requests, which is why the assets directory does this.
    """
    match = _RANGE_RE.fullmatch((header or "").strip())
    if not match or match.group(1) == match.group(2) == "":
        return None
    first, last = match.groups()
    if first == "":  # "-N" is the last N bytes
        count = int(last)
        return (max(size - count, 0), size - 1) if count and size else False
    start = int(first)
    if last and int(last) < start:
        return None
    return (start, min(int(last), size - 1) if last else size - 1) if start < size else False


def _asset(start_response, path, head=False, byte_range=None, accept_encoding=""):
    """Serve the small, source-controlled portfolio assets from the assets directory."""
    relative = path.removeprefix("/assets/")
    if not relative or "/" in relative or "\\" in relative or relative in (".", ".."):
        _count("assets", "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    file_path = _STATIC_DIR / "assets" / relative
    if file_path.suffix not in _ASSET_TYPES or not file_path.is_file():
        _count("assets", "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    try:
        body = file_path.read_bytes()
    except OSError:
        _count("assets", "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    wanted = _byte_range(byte_range, len(body))
    if wanted is False:
        _count("assets", "416")
        start_response("416 Range Not Satisfiable", [("Content-Range", f"bytes */{len(body)}"), ("Content-Length", "0")]
                       + SECURITY_HEADERS)
        return []
    headers = [("Content-Type", _ASSET_TYPES[file_path.suffix]), ("Accept-Ranges", "bytes")]
    if wanted:
        first, last = wanted
        _count("assets", "206")
        headers += [("Content-Range", f"bytes {first}-{last}/{len(body)}"), ("Content-Length", str(last - first + 1))]
        status, body = "206 Partial Content", body[first:last + 1]
    else:
        _count("assets", "200")
        body, encoding = _encoded(file_path, body, accept_encoding)
        headers += encoding + [("Content-Length", str(len(body)))]
        status = "200 OK"
    start_response(status, headers + SECURITY_HEADERS)
    return [] if head else [body]


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _ui_asset(start_response, path, head=False, accept_encoding=""):
    """Serve nested Vite bundle files without allowing traversal outside the build directory."""
    relative = path.removeprefix("/ui/")
    parts = Path(relative).parts
    if not relative or "\\" in relative or "\x00" in relative or any(part in (".", "..") for part in parts):
        _count("ui", "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    file_path = (_UI_DIR / Path(*parts)).resolve()
    if not file_path.is_relative_to(_UI_DIR.resolve()) or file_path.suffix not in _ASSET_TYPES or not file_path.is_file():
        _count("ui", "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    try:
        body = file_path.read_bytes()
    except OSError:
        _count("ui", "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    _count("ui", "200")
    body, encoding = _encoded(file_path, body, accept_encoding)
    headers = [("Content-Type", _ASSET_TYPES[file_path.suffix]), ("Content-Length", str(len(body)))]
    headers += encoding + SECURITY_HEADERS
    start_response("200 OK", headers)
    return [] if head else [body]


def _unavailable_public_status():
    return {"status": "unavailable", "checked_at": None}


def _valid_timestamp(value):
    if not isinstance(value, str) or not value.endswith("Z"):
        return False
    try:
        parsed = datetime.fromisoformat(value[:-1] + "+00:00")
    except ValueError:
        return False
    return parsed.tzinfo is not None


def _public_status():
    """Fetch and strictly allowlist aggregate fields from the internal status API."""
    endpoint = os.environ.get("DASHBOARD_API_PUBLIC_URL", "").strip()
    if not endpoint:
        return _unavailable_public_status()
    parsed = urlsplit(endpoint)
    internal_host = bool(parsed.hostname and (parsed.hostname.endswith(".svc")
                                              or parsed.hostname.endswith(".svc.cluster.local")))
    try:
        local_host = bool(parsed.hostname and parsed.hostname in ("localhost", "127.0.0.1", "::1"))
        parsed.port
    except ValueError:
        return _unavailable_public_status()
    if (parsed.scheme not in ("http", "https") or not (internal_host or local_host)
            or parsed.username or parsed.password or parsed.path != "/api/public/status"
            or parsed.query or parsed.fragment):
        return _unavailable_public_status()

    try:
        request = Request(endpoint, headers={"Accept": "application/json"})
        opener = build_opener(_NoRedirect())
        with opener.open(request, timeout=6) as response:
            if response.status != 200:
                return _unavailable_public_status()
            raw = response.read(64 * 1024 + 1)
        if len(raw) > 64 * 1024:
            return _unavailable_public_status()
        payload = json.loads(raw)
    except (HTTPError, URLError, OSError, TimeoutError, ValueError, json.JSONDecodeError):
        return _unavailable_public_status()

    if not isinstance(payload, dict) or payload.get("status") not in ("healthy", "degraded", "unavailable"):
        return _unavailable_public_status()
    checked_at = payload.get("checked_at")
    if checked_at is not None and not _valid_timestamp(checked_at):
        return _unavailable_public_status()
    if payload["status"] != "unavailable" and checked_at is None:
        return _unavailable_public_status()
    if payload["status"] == "unavailable":
        return {"status": "unavailable", "checked_at": checked_at}
    # The application list is filtered here again: the public process trusts no field it did not check itself.
    return {"status": payload["status"], "checked_at": checked_at,
            "applications": public_applications(payload.get("applications"))}


def _public_config():
    """Only public OIDC settings belong in browser configuration; never return secrets."""
    return {
        "oidc_issuer": os.environ.get("OIDC_ISSUER", ""),
        "oidc_client_id": os.environ.get("OIDC_CLIENT_ID", ""),
    }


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
        return _asset(start_response, path, head, environ.get("HTTP_RANGE"), environ.get("HTTP_ACCEPT_ENCODING", ""))

    if path.startswith("/ui/"):
        return _ui_asset(start_response, path, head, environ.get("HTTP_ACCEPT_ENCODING", ""))

    if path in _PAGE_ROUTES:
        _count(route, "200")
        return _page(start_response, _PAGE_ROUTES[path], head)

    if path == "/" and _wants_html(environ):
        _count(route, "200")
        return _page(start_response, "ui/index.html", head)

    if path == "/":
        _count(route, "200")
        return _json(start_response, "200 OK", {"service": SERVICE, "version": version()}, head)

    if path == "/healthz":
        _count(route, "200")
        return _send(start_response, "200 OK", "ok\n", "text/plain; charset=utf-8", head)

    if path == "/api/public/status":
        _count(route, "200")
        return _json(start_response, "200 OK", _public_status(), head)

    if path == "/api/config":
        _count(route, "200")
        return _json(start_response, "200 OK", _public_config(), head)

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
