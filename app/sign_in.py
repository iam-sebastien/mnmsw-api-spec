"""Which sign-in providers this deployment talks to, and what the page's security headers allow because of it.

Two providers can be configured, and they are different things: the lab's own Keycloak (OIDC_ISSUER, the operations dashboard) and the
visitors' provider (VISITOR_OIDC_ISSUER, any standard OpenID Connect service: Sign in and Create account on the public site). The page may
connect to an origin only when it is configured and, for the visitors' provider, only while accounts are switched on."""
import os
import re
from urllib.parse import urlsplit

# Browser assets are local bundles. The only cross-origin connections are to the sign-in providers this deployment is configured
# with (see sign_in_origins): the lab's Keycloak for the operations dashboard, the visitors' provider for the public site.
_CSP = ("default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; "
        "font-src 'self'; connect-src 'self'{origins}; form-action 'self'{origins}; base-uri 'self'; object-src 'none'; "
        "frame-ancestors 'none'")
_HOST_RE = re.compile(r"[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?(:[0-9]{1,5})?")
_CLIENT_ID_RE = re.compile(r"[A-Za-z0-9._@-]{1,200}")
_PRINTABLE_RE = re.compile(r"[\x21-\x7e]{1,2048}")


def https_origin(value):
    """"https://host[:port]" for an https address with no credentials, query or fragment; else None. Nothing else may reach the CSP."""
    value = value.strip()
    if not _PRINTABLE_RE.fullmatch(value):
        return None  # no space, control character or non-ASCII anywhere: a policy directive cannot be smuggled in after a space
    try:
        parts = urlsplit(value)
        port = parts.port
    except ValueError:
        return None
    if (parts.scheme != "https" or not parts.hostname or parts.username or parts.password or parts.query or parts.fragment
            or not _HOST_RE.fullmatch(parts.netloc)):
        return None
    return f"https://{parts.hostname}" + (f":{port}" if port else "")


def visitor_sign_in():
    """(issuer, client id) for the visitors' sign-in when the site is set up for it, else None. The issuer is exactly what the provider
    publishes as its `issuer` (Auth0's ends in a slash); the client is a public one (no secret): the browser signs people in with PKCE."""
    issuer = os.environ.get("VISITOR_OIDC_ISSUER", "").strip()
    client_id = os.environ.get("VISITOR_OIDC_CLIENT_ID", "").strip()
    if https_origin(issuer) is None or not _CLIENT_ID_RE.fullmatch(client_id):
        return None
    return issuer, client_id


def accounts_on():
    """Visitors' accounts are offered only when asked for (ACCOUNTS_ENABLED exactly "true") and a provider is configured."""
    return os.environ.get("ACCOUNTS_ENABLED", "") == "true" and visitor_sign_in() is not None


def sign_in_origins():
    """The origins the page may talk to for signing in. The visitors' provider counts only while accounts are on; some providers keep
    their token endpoint on another host than the issuer, which VISITOR_OIDC_EXTRA_ORIGINS (space or comma separated) names."""
    found = [https_origin(os.environ.get("OIDC_ISSUER", ""))]
    if accounts_on():
        found.append(https_origin(os.environ["VISITOR_OIDC_ISSUER"]))
        found += [https_origin(item) for item in os.environ.get("VISITOR_OIDC_EXTRA_ORIGINS", "").replace(",", " ").split()]
    return list(dict.fromkeys(origin for origin in found if origin))


def security_headers():
    origins = "".join(" " + origin for origin in sign_in_origins())
    return [
        ("X-Content-Type-Options", "nosniff"),
        ("X-Frame-Options", "DENY"),
        ("Referrer-Policy", "no-referrer"),
        ("Content-Security-Policy", _CSP.format(origins=origins)),
        # What the OWASP ZAP baseline scan of the delivery pipeline reports as a warning when it is missing, and a warning
        # stops the delivery before production. A JSON service needs no browser feature and shares nothing with other origins.
        ("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()"),
        ("Cross-Origin-Resource-Policy", "same-origin"),
        ("Cross-Origin-Opener-Policy", "same-origin"),
        ("Cross-Origin-Embedder-Policy", "require-corp"),
    ]
