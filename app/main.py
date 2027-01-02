"""bashdojo public web process and existing machine contracts.

The React UI is built into the image and served by this standard-library WSGI app. A separate WSGI process owns
read-only cluster access; this public process has no Kubernetes token and proxies only a sanitized status summary.

Routes
  GET /            browser portfolio, or JSON service identity for machine clients
  GET /portfolio   browser portfolio (same page as /)
  GET /about       what the lab shows, for recruiters and hiring managers, and how to check it
  GET /skills      the tools each kind of work on the home page uses, linked to the books that teach them
  GET /environment the four private services a reviewer can open after a Keycloak sign-in (/hiring is the older address)
  GET /interview   questions an interviewer would ask about the platform, each answered from the page that says it
  GET /books       PDFs and cheatsheets as books on shelves (served from /assets), and the visitor's written notes on a shelf of their own
  GET /books/<book>  one book read as a book (the reader the interview books use), a page at a time; the seeded books are listed in _SPA_ROUTES (a test keeps them equal to content/bookshelf.ts), and any other well-formed address is a book added from the site: the same page, and the reader asks the library (/api/library, its own service) whether the book exists
  GET /books/notebook  the notebook itself: search, templates and a backup file for the notes
  GET /notes       the older address of /books
  GET /study       interview question books and the visitor's own study files, kept in their browser
  GET /study/<book> one book of questions (the sixteen books are listed in _SPA_ROUTES; a test keeps them equal to the data)
  GET /study/<book>/book the same book read as a book, one question at a time, in pages that turn
  GET /progress    the visitor's learning-path ticks, kept in their browser (the private dashboard is /dashboard)
  GET /signin, /signup  the site's own pages in front of the visitors' sign-in provider (not for search results: X-Robots-Tag noindex)
  GET /dashboard   private dashboard shell (/ops is the older address); the API itself is a separate protected service
  GET /api/public/status  sanitized aggregate status from the internal read-only API, with Argo CD's application
                          names and states (app/public_inventory.py)
  GET /api/config   public OIDC issuer/client configuration, never a secret
  GET /api/version machine-readable service identity
  GET /healthz     "ok", for liveness and readiness probes
  GET /robots.txt  the crawler rules: everything public may be read; it names no host and no sitemap
  GET /api/greet   ?name=<text>  a greeting; the name is validated (1-40 of letters, digits, space . _ -)
  GET /metrics     request counters in the Prometheus text format
Every page carries its own <title> in the HTML it is sent (web/src/content/routeMeta.ts, written beside the bundle as route-meta.json).
A path that is not a page is answered with a JSON 404, never with the page shell.
Every response carries the usual hardening headers, which is what a dynamic scan looks for first.
"""

import gzip
import hashlib
import json
import os
import re
import threading
from functools import lru_cache
from html import escape
from pathlib import Path
from datetime import datetime
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from urllib.parse import parse_qs

from .public_inventory import public_applications
from .sign_in import accounts_on, security_headers, visitor_sign_in

SERVICE = "mnmsw-api-spec"

# The one input this service accepts. Anything outside it is a 400, not an echo.
_NAME_RE = re.compile(r"[A-Za-z0-9 ._-]{1,40}")

# The page's security headers depend on which sign-in providers are configured (app/sign_in.py); the functions below read the environment
# on each response, and this constant is what a deployment with none configured sends.
SECURITY_HEADERS = security_headers()

# What a browser may keep, by kind of response. The default is to keep nothing: every JSON answer, the probes, the metrics and every
# error say "no-store". Three kinds of file are kept on purpose (see _ui_asset, _asset and _page):
#   - a bundle file whose name carries the build's content hash ("assets/index-DWyXZ_aA.js"): a new build is a new name, so the
#     copy never goes stale and is kept for a year without asking again ("immutable");
#   - the page shell, the favicon and the books: the same name can hold new content, so the browser keeps a copy but asks each
#     time whether it is still current ("no-cache" and an ETag), and the answer is a 304 with no body when it is.
_NO_STORE = "no-store"
_REVALIDATE = "no-cache"
# What a crawler is told: every public page may be read. There is no "Sitemap:" line and no host in it, because no page
# names the site's address (tests/test_brand.py), and a robots file that named one would be the first to. The private
# dashboard's address is not listed either: a line that names it would advertise it.
_ROBOTS = "User-agent: *\nAllow: /\n"
_IMMUTABLE = "public, max-age=31536000, immutable"

# A PDF opened in its own tab is drawn by the browser's PDF viewer, which embeds the file; with "Cross-Origin-Embedder-Policy:
# require-corp" on the PDF itself Chrome shows a blank page (checked: every other header here is fine with it). The header
# only matters to a page that runs script, and a PDF is not one, so PDFs go without it and keep all the rest.
def _pdf_headers():
    return [header for header in security_headers() if header[0] != "Cross-Origin-Embedder-Policy"]

# The books on the Books page (web/src/content/bookshelf.ts), each read at /books/<id>; a test keeps this list equal to the data.
_BOOK_IDS = (
    "complete-notes", "complete-notes-cloud-devops", "container-orchestration", "kustomize-zero-to-hero",
    "linux-complete-notes", "linux-server-administration", "linux-handout", "git-complete-notes", "git-handout",
    "docker-study-notes", "docker-notes", "docker-handout", "jenkins-complete-notes", "jenkins-handout",
    "build-tools-handout", "nexus-handout", "aws-devops-zero-to-hero", "terraform-zero-to-hero",
    "cloud-iaas-handout", "intro-devops-handout", "microservices-handbook", "devsecops-zero-to-hero",
    "databases-handout", "production-troubleshooting", "argo-cd-pipeline", "kubernetes-autoscaling",
    "devops-commands-cheat-sheet", "devops-interview-cheat-sheet", "devops-100-questions",
    "terraform-interview-questions", "devops-scenario-questions", "python-programming-handout", "python-automation-handout",
)
# Browser routes all receive the React application shell; the client renders the page for the path.
_SPA_ROUTES = (
    "/environment", "/skills",
    "/portfolio", "/about", "/hiring",
    "/interview", "/dashboard", "/ops",
    "/signin", "/signup",
    "/notes", "/books", "/books/notebook", *(f"/books/{book}" for book in _BOOK_IDS), "/study", "/progress",
    "/study/linux", "/study/scripting", "/study/networking", "/study/git", "/study/docker", "/study/kubernetes",
    "/study/terraform", "/study/ci-cd", "/study/observability-sre", "/study/security", "/study/ansible",
    "/study/databases", "/study/aws", "/study/azure", "/study/gcp", "/study/behavioral",
    "/study/linux/book", "/study/scripting/book", "/study/networking/book", "/study/git/book", "/study/docker/book",
    "/study/kubernetes/book", "/study/terraform/book", "/study/ci-cd/book", "/study/observability-sre/book",
    "/study/security/book", "/study/ansible/book", "/study/databases/book", "/study/aws/book", "/study/azure/book",
    "/study/gcp/book", "/study/behavioral/book",
)
_ROUTES = ("/",) + _SPA_ROUTES + (
    "/healthz", "/robots.txt", "/api/greet", "/api/version", "/api/public/status", "/api/config", "/metrics",
)
_PAGE_ROUTES = {route: "ui/index.html" for route in _SPA_ROUTES}
_NOINDEX_ROUTES = ("/signin", "/signup")
# A book added from the site has no entry above: the address is its id (lower-case letters, digits and hyphens, as the library makes them), the page is
# the same shell, and the reader asks the library whether the book exists and whether this visitor may read it. Anything else under /books/ is not found.
_BOOK_PATH = re.compile(r"/books/[a-z0-9][a-z0-9-]{0,63}")
_BOOK_LABEL = "/books/:book"


def _is_page(path):
    return path in _PAGE_ROUTES or _BOOK_PATH.fullmatch(path) is not None
# The query a trailing-slash redirect keeps (a reader's "?q=1"): letters, digits and the punctuation a URL allows, nothing that could end the header line.
_SAFE_QUERY = re.compile(r"[A-Za-z0-9%._~!$&'()*+,;=:@/?-]*")
_STATIC_DIR = Path(__file__).with_name("static")
_UI_DIR = _STATIC_DIR / "ui"
_ASSET_TYPES = {
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webp": "image/webp",
    ".webm": "video/webm",
    ".mp4": "video/mp4",
    ".pdf": "application/pdf",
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


def _send(start_response, status, body, content_type, head=False, extra=(), cache=_NO_STORE):
    data = body.encode("utf-8")
    headers = [("Content-Type", content_type), ("Content-Length", str(len(data))), ("Cache-Control", cache)]
    headers += security_headers() + list(extra)
    start_response(status, headers)
    return [] if head else [data]


def _etag(*parts):
    """A weak validator: the same text, whichever way it was compressed on the way, has the same one."""
    digest = hashlib.sha256()
    for part in parts:
        digest.update(part if isinstance(part, bytes) else str(part).encode("utf-8"))
        digest.update(b"\0")
    return 'W/"%s"' % digest.hexdigest()[:20]


def _file_etag(file_path):
    """The validator of a file on disk: its size and the moment it last changed (a new build or a new book is a new value)."""
    stat = file_path.stat()
    return 'W/"%x-%x"' % (stat.st_mtime_ns, stat.st_size)


def _matches(if_none_match, etag):
    """Whether an If-None-Match header names this validator ("*" names any). Weak comparison, as RFC 9110 asks for a GET."""
    if not if_none_match:
        return False
    wanted = etag.removeprefix("W/")
    for candidate in if_none_match.split(","):
        candidate = candidate.strip()
        if candidate == "*" or candidate.removeprefix("W/") == wanted:
            return True
    return False


def _not_modified(start_response, etag, cache, extra=()):
    """A 304: no body, and the headers a cache needs to keep its copy (validator, cache rule, Vary) and every security header."""
    start_response("304 Not Modified", [("ETag", etag), ("Cache-Control", cache)] + list(extra) + security_headers())
    return []


def _prometheus_escape(value):
    return value.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n")


def _json(start_response, status, payload, head=False, extra=(), cache=_NO_STORE):
    return _send(start_response, status, json.dumps(payload) + "\n", "application/json", head, extra, cache)


_TITLE_RE = re.compile(r"<title>[^<]*</title>")
# The tags that repeat the page's description and title: the description, og:description and og:title. The shell writes each as
# <meta name="description" content="..."> (or property="og:...") on one line, which the build keeps.
_DESCRIPTION_RE = re.compile(r'(<meta (?:name="description"|property="og:description") content=")[^"]*(")')
_OG_TITLE_RE = re.compile(r'(<meta property="og:title" content=")[^"]*(")')


@lru_cache(maxsize=4)
def _read_route_meta(path, mtime_ns, size):
    """The title and description of each page, which the build writes beside the bundle (web/vite.config.ts, src/content/routeMeta.ts), read again only when the file changes."""
    try:
        table = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return table if isinstance(table, dict) else {}


def _route_meta():
    file_path = _UI_DIR / "route-meta.json"
    try:
        stat = file_path.stat()
    except OSError:
        return {}
    return _read_route_meta(str(file_path), stat.st_mtime_ns, stat.st_size)


def _with_page_meta(shell, route):
    """The page shell with the title, description and text-only social tags of the page at `route`. The script sets the same title and
    description on every change of page, but a link preview, a crawler and a reader with no script only ever see these, and the
    Content-Security-Policy allows no inline script to set them. A route with no entry in the table (or an entry that is not text) keeps
    what the shell was built with (the home page's), and so does a tag the entry has no text for."""
    entry = _route_meta().get(route)
    if not isinstance(entry, dict):
        return shell
    title, description = entry.get("title"), entry.get("description")
    if isinstance(title, str):
        shell = _TITLE_RE.sub(lambda _match: "<title>%s</title>" % escape(title, quote=False), shell, count=1)
        shell = _OG_TITLE_RE.sub(lambda match: match.group(1) + escape(title, quote=True) + match.group(2), shell, count=1)
    if isinstance(description, str):
        shell = _DESCRIPTION_RE.sub(lambda match: match.group(1) + escape(description, quote=True) + match.group(2), shell)
    return shell


def _page(start_response, filename, head=False, route=None, if_none_match=""):
    """Serve the built React application shell for a browser route, titled and described for the page at `route`.

    The shell names the bundle files of one build, so it is never kept without asking: "no-cache" and an ETag of what is sent
    (which differs by route, as the title does), so a second visit is a 304 with no body. It is the page that says which
    hashed files to fetch, which is why it is the one thing here that must always be current."""
    try:
        body = (_STATIC_DIR / filename).read_text(encoding="utf-8")
    except OSError:
        return _json(start_response, "503 Service Unavailable", {"error": "page unavailable"}, head)
    if route is not None:
        body = _with_page_meta(body, route)
    etag = _etag(body)
    if _matches(if_none_match, etag):
        return _not_modified(start_response, etag, _REVALIDATE)
    # The two account pages are for a person who is about to sign in, not for a search result.
    extra = [("ETag", etag)] + ([("X-Robots-Tag", "noindex")] if route in _NOINDEX_ROUTES else [])
    return _send(start_response, "200 OK", body, "text/html; charset=utf-8", head, extra=extra, cache=_REVALIDATE)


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


def _asset(start_response, path, head=False, byte_range=None, accept_encoding="", if_none_match=""):
    """Serve the small, source-controlled portfolio assets from the assets directory.

    Their names carry no hash (a book or a picture can be replaced under the same name), so they are kept but never trusted:
    "no-cache" and an ETag, and a visit that finds the file unchanged gets a 304 instead of the book again."""
    relative = path.removeprefix("/assets/")
    if not relative or "/" in relative or "\\" in relative or relative in (".", ".."):
        _count("assets", "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    file_path = _STATIC_DIR / "assets" / relative
    if file_path.suffix not in _ASSET_TYPES or not file_path.is_file():
        _count("assets", "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    security = _pdf_headers() if file_path.suffix == ".pdf" else security_headers()
    try:
        etag = _file_etag(file_path)
    except OSError:
        _count("assets", "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    if _matches(if_none_match, etag):  # before the file is read: a book that has not changed costs no more than its headers
        _count("assets", "304")
        start_response("304 Not Modified", [("ETag", etag), ("Cache-Control", _REVALIDATE)]
                       + ([("Vary", "Accept-Encoding")] if file_path.suffix in _COMPRESSIBLE else []) + security)
        return []
    try:
        size = file_path.stat().st_size
        wanted = _byte_range(byte_range, size)
        # A range is read from the file, not cut from a copy of all of it: a PDF viewer asks for a large book a piece at a time.
        if wanted:
            with file_path.open("rb") as handle:
                handle.seek(wanted[0])
                piece = handle.read(wanted[1] - wanted[0] + 1)
        else:
            piece = file_path.read_bytes() if wanted is None else b""
    except OSError:
        _count("assets", "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    if wanted is False:
        _count("assets", "416")
        start_response("416 Range Not Satisfiable", [("Content-Range", f"bytes */{size}"), ("Content-Length", "0"),
                                                      ("Cache-Control", _NO_STORE)] + security_headers())
        return []
    headers = [("Content-Type", _ASSET_TYPES[file_path.suffix]), ("Accept-Ranges", "bytes"),
               ("ETag", etag), ("Cache-Control", _REVALIDATE)]
    if wanted:
        first, last = wanted
        _count("assets", "206")
        headers += [("Content-Range", f"bytes {first}-{last}/{size}"), ("Content-Length", str(last - first + 1))]
        status, body = "206 Partial Content", piece
    else:
        _count("assets", "200")
        body, encoding = _encoded(file_path, piece, accept_encoding)
        headers += encoding + [("Content-Length", str(len(body)))]
        status = "200 OK"
    start_response(status, headers + security)
    return [] if head else [body]


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


_HASHED_NAME = re.compile(r".+-[A-Za-z0-9_-]{8}\.[A-Za-z0-9]+")


@lru_cache(maxsize=4)
def _read_hashed_assets(path, mtime_ns, size):
    try:
        names = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return frozenset()
    return frozenset(name for name in names if isinstance(name, str)) if isinstance(names, list) else frozenset()


def _is_hashed(relative):
    """Whether a file under /ui/ is one the build named by its content ("assets/index-DWyXZ_aA.js"). Both must hold: the build
    lists it in hashed-assets.json (written from the bundle it just made, so a file that is not its output is never on it), and
    its name ends in the hash. A file that is missing from the list, or the list itself missing, is not hashed, and is not kept."""
    parts = relative.split("/")
    if len(parts) != 2 or parts[0] != "assets" or not _HASHED_NAME.fullmatch(parts[1]):
        return False
    file_path = _UI_DIR / "hashed-assets.json"
    try:
        stat = file_path.stat()
    except OSError:
        return False
    return relative in _read_hashed_assets(str(file_path), stat.st_mtime_ns, stat.st_size)


def _ui_asset(start_response, path, head=False, accept_encoding="", if_none_match=""):
    """Serve nested Vite bundle files without allowing traversal outside the build directory.

    A file named by its hash is kept for a year ("immutable"); any other file here (the favicon, the title table) is kept but
    checked each time, as the books are."""
    relative = path.removeprefix("/ui/")
    parts = Path(relative).parts
    if not relative or "\\" in relative or "\x00" in relative or any(part in (".", "..") for part in parts):
        _count("ui", "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    file_path = (_UI_DIR / Path(*parts)).resolve()
    if not file_path.is_relative_to(_UI_DIR.resolve()) or file_path.suffix not in _ASSET_TYPES or not file_path.is_file():
        _count("ui", "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    cache = _IMMUTABLE if _is_hashed(relative) else _REVALIDATE
    try:
        etag = _file_etag(file_path)
        if _matches(if_none_match, etag):
            _count("ui", "304")
            return _not_modified(start_response, etag, cache,
                                 [("Vary", "Accept-Encoding")] if file_path.suffix in _COMPRESSIBLE else [])
        body = file_path.read_bytes()
    except OSError:
        _count("ui", "404")
        return _json(start_response, "404 Not Found", {"error": "not found"}, head)
    _count("ui", "200")
    body, encoding = _encoded(file_path, body, accept_encoding)
    headers = [("Content-Type", _ASSET_TYPES[file_path.suffix]), ("Content-Length", str(len(body))),
               ("ETag", etag), ("Cache-Control", cache)]
    headers += encoding + security_headers()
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
    """Only public OIDC settings belong in browser configuration; never return secrets. `oidc_*` is the operations dashboard's sign-in
    (the lab's Keycloak). `accounts` switches on the visitors' Sign in and Create account buttons (and the saving of notes and progress
    to an account): off unless ACCOUNTS_ENABLED is exactly "true" and a provider is configured, so the site shows none of it, and
    names no provider, until the service behind it is ready. The visitors' provider is a different one from the lab's."""
    config = {
        "oidc_issuer": os.environ.get("OIDC_ISSUER", ""),
        "oidc_client_id": os.environ.get("OIDC_CLIENT_ID", ""),
        "accounts": accounts_on(),
    }
    if config["accounts"]:
        config["visitor_issuer"], config["visitor_client_id"] = visitor_sign_in()
    return config


def _wants_html(environ):
    """Keep the machine-readable root contract while browsers receive the portfolio."""
    return "text/html" in environ.get("HTTP_ACCEPT", "").lower()


def app(environ, start_response):
    """The WSGI entry point."""
    method = environ.get("REQUEST_METHOD", "GET")
    path = environ.get("PATH_INFO", "/") or "/"
    route = path if path in _ROUTES else (_BOOK_LABEL if _BOOK_PATH.fullmatch(path) else "other")

    if method not in ("GET", "HEAD"):
        _count(route, "405")
        return _json(start_response, "405 Method Not Allowed", {"error": "method not allowed"},
                     extra=[("Allow", "GET, HEAD")])
    head = method == "HEAD"

    if_none_match = environ.get("HTTP_IF_NONE_MATCH", "")

    if path.startswith("/assets/"):
        return _asset(start_response, path, head, environ.get("HTTP_RANGE"), environ.get("HTTP_ACCEPT_ENCODING", ""), if_none_match)

    if path.startswith("/ui/"):
        return _ui_asset(start_response, path, head, environ.get("HTTP_ACCEPT_ENCODING", ""), if_none_match)

    # "/about/" is the page "/about": a known page with a slash (or more) on the end moves to the address without it, and
    # nothing else does (an unknown path stays a 404, so no address a visitor types is ever sent somewhere the server has not listed).
    # The new address is a path alone, taken from the list and never from the request, so the reply cannot point off this site.
    if path.endswith("/") and _is_page(path.rstrip("/")):
        target = path.rstrip("/")
        query = environ.get("QUERY_STRING", "")
        if query and _SAFE_QUERY.fullmatch(query):
            target += "?" + query
        _count(route, "301")
        return _json(start_response, "301 Moved Permanently", {"moved": target}, head, extra=[("Location", target)], cache=_REVALIDATE)

    if _is_page(path):
        _count(route, "200")
        return _page(start_response, "ui/index.html", head, route=path, if_none_match=if_none_match)

    if path == "/" and _wants_html(environ):
        _count(route, "200")
        return _page(start_response, "ui/index.html", head, route=path, if_none_match=if_none_match)

    if path == "/":
        _count(route, "200")
        return _json(start_response, "200 OK", {"service": SERVICE, "version": version()}, head)

    if path == "/healthz":
        _count(route, "200")
        return _send(start_response, "200 OK", "ok\n", "text/plain; charset=utf-8", head)

    if path == "/robots.txt":
        _count(route, "200")
        return _send(start_response, "200 OK", _ROBOTS, "text/plain; charset=utf-8", head, cache=_REVALIDATE)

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
