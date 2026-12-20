"""Private, read-only API for live Platform Lab operations data."""

import base64
import hashlib
import json
import os
import re
import ssl
import threading
import time
from datetime import datetime
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, HTTPSHandler, Request, build_opener

from .live_sources import DataUnavailable, collect_snapshot
from .public_inventory import public_applications

_GROUP_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9:_-]{0,127}")
_TOKEN_RE = re.compile(r"[A-Za-z0-9._~-]{20,8192}")
_RATE_WINDOW_SECONDS = 60
_DEFAULT_RATE_LIMIT = 30
_MAX_RATE_BUCKETS = 2048
_RATE_LOCK = threading.Lock()
_RATE_BUCKETS = {}
_REVIEWER_SERVICES = (
    ("argocd", "Argo CD", "DASHBOARD_REVIEW_ARGOCD_URL", "argocd-readonly", {"argocd-admins"},
     "argocd.lab.internal"),
    ("jenkins", "Jenkins", "DASHBOARD_REVIEW_JENKINS_URL", "jenkins-readonly", {
        "jenkins-admins", "jenkins-seed", "jenkins-qa-approvers", "jenkins-release-approvers",
    }, "jenkins.lab.internal"),
    ("grafana", "Grafana", "DASHBOARD_REVIEW_GRAFANA_URL", "grafana-viewers", {
        "grafana-admins", "grafana-editors",
    }, "grafana.lab.internal"),
    ("homepage", "Homepage", "DASHBOARD_REVIEW_HOMEPAGE_URL", "platform-lab-ops-readonly", set(),
     "reviewer-homepage.taila775f0.ts.net"),
)
_SECURITY_HEADERS = [
    ("X-Content-Type-Options", "nosniff"),
    ("X-Frame-Options", "DENY"),
    ("Referrer-Policy", "no-referrer"),
    ("Cache-Control", "no-store"),
    ("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; object-src 'none'"),
    ("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()"),
    ("Cross-Origin-Resource-Policy", "same-origin"),
    ("Cross-Origin-Opener-Policy", "same-origin"),
    ("Cross-Origin-Embedder-Policy", "require-corp"),
]


class IdentityUnavailable(Exception):
    """Keycloak could not validate the user's access token."""


class Unauthorized(Exception):
    """No valid access token was provided."""


class Forbidden(Exception):
    """The authenticated user lacks the required read-only group."""


class RateLimited(Exception):
    """The same bearer token exceeded the private API request budget."""


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _send(start_response, status, payload, head=False, extra=()):
    body = (json.dumps(payload, separators=(",", ":")) + "\n").encode("utf-8")
    headers = [("Content-Type", "application/json; charset=utf-8"), ("Content-Length", str(len(body)))]
    headers.extend(_SECURITY_HEADERS)
    headers.extend(extra)
    start_response(status, headers)
    return [] if head else [body]


def public_status(snapshot):
    """Project a source snapshot onto the only fields permitted on the public site.

    Besides the aggregate state, a live answer lists Argo CD's applications, reduced by `public_applications` to
    their names and states. An unavailable answer lists nothing.
    """
    checked_at = snapshot.get("checked_at") if isinstance(snapshot, dict) else None
    try:
        valid_time = isinstance(checked_at, str) and checked_at.endswith("Z")
        if valid_time:
            datetime.fromisoformat(checked_at[:-1] + "+00:00")
    except ValueError:
        valid_time = False
    if not valid_time:
        return {"status": "unavailable", "checked_at": None}
    sources = snapshot.get("sources", {}) if isinstance(snapshot, dict) else {}
    required = (sources.get("kubernetes"), sources.get("argocd")) if isinstance(sources, dict) else ()
    if len(required) != 2 or any(state not in ("healthy", "degraded", "unavailable") for state in required):
        return {"status": "unavailable", "checked_at": None}
    if any(state == "unavailable" for state in required):
        status = "unavailable"
    elif any(state != "healthy" for state in required):
        status = "degraded"
    else:
        status = "healthy"
    if status == "unavailable":
        return {"status": status, "checked_at": checked_at}
    applications = public_applications(snapshot.get("applications"))
    return {"status": status, "checked_at": checked_at, "applications": applications}


def _decode_claims(token):
    parts = token.split(".")
    if len(parts) != 3:
        raise Unauthorized
    try:
        payload = parts[1] + "=" * (-len(parts[1]) % 4)
        claims = json.loads(base64.urlsafe_b64decode(payload.encode("ascii")))
    except (ValueError, UnicodeError, json.JSONDecodeError) as error:
        raise Unauthorized from error
    if not isinstance(claims, dict):
        raise Unauthorized
    return claims


def fetch_userinfo(token, url=None):
    """Ask Keycloak to validate the bearer token; never follow redirects with credentials."""
    endpoint = url or os.environ.get("OIDC_USERINFO_URL", "")
    parsed = urlsplit(endpoint)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password or parsed.fragment:
        raise IdentityUnavailable
    try:
        ca_file = os.environ.get("OIDC_CA_FILE")
        context = ssl.create_default_context(cafile=ca_file) if ca_file else ssl.create_default_context()
        request = Request(endpoint, headers={"Authorization": "Bearer " + token, "Accept": "application/json"})
        opener = build_opener(_NoRedirect(), HTTPSHandler(context=context))
        with opener.open(request, timeout=3) as response:
            if response.status != 200:
                raise Unauthorized
            body = response.read(64 * 1024 + 1)
    except HTTPError as error:
        error.close()
        if error.code in (401, 403):
            raise Unauthorized from error
        raise IdentityUnavailable from error
    except (URLError, OSError, ssl.SSLError, TimeoutError) as error:
        raise IdentityUnavailable from error
    if len(body) > 64 * 1024:
        raise IdentityUnavailable
    try:
        result = json.loads(body)
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise IdentityUnavailable from error
    if not isinstance(result, dict):
        raise IdentityUnavailable
    return result


def reset_rate_limits():
    """Clear in-process token buckets for isolated tests."""
    with _RATE_LOCK:
        _RATE_BUCKETS.clear()


def _check_rate_limit(token):
    try:
        limit = int(os.environ.get("OIDC_RATE_LIMIT_MAX", _DEFAULT_RATE_LIMIT))
    except (TypeError, ValueError):
        limit = _DEFAULT_RATE_LIMIT
    if limit < 1 or limit > 1000:
        limit = _DEFAULT_RATE_LIMIT

    key = hashlib.sha256(token.encode("ascii")).digest()
    now = time.monotonic()
    with _RATE_LOCK:
        expired = [bucket for bucket, (started, _) in _RATE_BUCKETS.items()
                   if now - started >= _RATE_WINDOW_SECONDS]
        for bucket in expired:
            del _RATE_BUCKETS[bucket]

        started, count = _RATE_BUCKETS.get(key, (now, 0))
        if count >= limit:
            raise RateLimited
        _RATE_BUCKETS[key] = (started, count + 1)

        if len(_RATE_BUCKETS) > _MAX_RATE_BUCKETS:
            oldest = min(_RATE_BUCKETS, key=lambda bucket: _RATE_BUCKETS[bucket][0])
            del _RATE_BUCKETS[oldest]


def authorize(environ):
    header = environ.get("HTTP_AUTHORIZATION", "")
    if not isinstance(header, str) or not header.startswith("Bearer "):
        raise Unauthorized
    token = header[7:]
    if not _TOKEN_RE.fullmatch(token):
        raise Unauthorized
    _check_rate_limit(token)

    issuer = os.environ.get("OIDC_ISSUER", "")
    client_id = os.environ.get("OIDC_CLIENT_ID", "")
    required_group = os.environ.get("OIDC_REQUIRED_GROUP", "platform-lab-ops-readonly")
    if not issuer or not client_id or not _GROUP_RE.fullmatch(required_group):
        raise IdentityUnavailable

    userinfo = fetch_userinfo(token)
    claims = _decode_claims(token)
    try:
        expires = float(claims.get("exp", 0))
    except (TypeError, ValueError):
        raise Unauthorized
    if (
        claims.get("iss") != issuer
        or claims.get("azp") != client_id
        or not claims.get("sub")
        or claims.get("sub") != userinfo.get("sub")
        or expires <= time.time()
    ):
        raise Unauthorized
    groups = userinfo.get("groups", [])
    if not isinstance(groups, list) or required_group not in groups:
        raise Forbidden
    return {"subject": userinfo["sub"], "groups": groups}


def _reviewer_service_links(groups):
    """Return only configured HTTPS links for users with explicit viewer-only roles."""
    group_set = {group for group in groups if isinstance(group, str)} if isinstance(groups, list) else set()
    links = []
    for service_id, label, env_name, viewer_group, elevated_groups, allowed_host in _REVIEWER_SERVICES:
        if viewer_group not in group_set or elevated_groups.intersection(group_set):
            continue
        href = os.environ.get(env_name, "").strip()
        try:
            parsed = urlsplit(href)
            port = parsed.port
        except ValueError:
            continue
        if (parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password
                or parsed.query or parsed.fragment or parsed.hostname.lower() != allowed_host
                or port not in (None, 443)):
            continue
        links.append({"id": service_id, "label": label, "href": href})
    return links


def app(environ, start_response):
    method = environ.get("REQUEST_METHOD", "GET")
    path = environ.get("PATH_INFO", "/") or "/"
    head = method == "HEAD"
    if method not in ("GET", "HEAD"):
        return _send(start_response, "405 Method Not Allowed", {"error": "method not allowed"}, head,
                     extra=[("Allow", "GET, HEAD")])

    if path == "/healthz":
        return _send(start_response, "200 OK", {"status": "ok"}, head)

    if path == "/api/public/status":
        try:
            return _send(start_response, "200 OK", public_status(collect_snapshot()), head)
        except Exception:
            return _send(start_response, "200 OK", {"status": "unavailable", "checked_at": None}, head)

    if path == "/api/ops/overview":
        try:
            identity = authorize(environ)
        except RateLimited:
            return _send(start_response, "429 Too Many Requests", {"error": "rate limit exceeded"}, head,
                         extra=[("Retry-After", str(_RATE_WINDOW_SECONDS))])
        except Unauthorized:
            return _send(start_response, "401 Unauthorized", {"error": "authentication required"}, head)
        except Forbidden:
            return _send(start_response, "403 Forbidden", {"error": "read-only access required"}, head)
        except IdentityUnavailable:
            return _send(start_response, "503 Service Unavailable", {"error": "identity service unavailable"}, head)
        try:
            snapshot = collect_snapshot()
            snapshot["reviewer_links"] = _reviewer_service_links(identity["groups"])
            return _send(start_response, "200 OK", snapshot, head)
        except DataUnavailable:
            return _send(start_response, "503 Service Unavailable", {"error": "live data unavailable"}, head)
        except Exception:
            return _send(start_response, "503 Service Unavailable", {"error": "live data unavailable"}, head)

    return _send(start_response, "404 Not Found", {"error": "not found"}, head)
