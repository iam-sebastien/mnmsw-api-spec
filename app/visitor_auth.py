"""Who a visitor is, from the ID token their sign-in provider issued (OpenID Connect), checked against the provider's published keys.

The site signs people in with any standard OpenID Connect provider (Auth0, Google, Cognito, Zitadel, ...), never with the lab's own
identity service. The browser sends the provider's ID token; this module decides whether to believe it, using the standard library
only (the image has no other Python dependency):

  1. the token must be a three-part JWT signed with RS256 (no other algorithm is accepted: not "none", not HS256 with the public key);
  2. the signature is checked against the provider's published signing keys, read from the provider's discovery document over HTTPS
     and kept for an hour (a key id never seen before makes one refresh, at most every five minutes);
  3. `iss` is exactly the configured issuer, `aud` names this site's client (and `azp` does too when there are several), `exp` has
     not passed, `iat` and `nbf` are not in the future, and there is a `sub`.

Configuration, from the environment: VISITOR_OIDC_ISSUER (exactly the `issuer` the provider publishes, https), VISITOR_OIDC_CLIENT_ID,
BOOKS_EDITOR_SUBJECTS (comma-separated `sub` values of the people who may edit the library; nobody is an editor when it is empty).
VISITOR_OIDC_CA_FILE names an extra certificate authority, for a provider behind a private one.

`authorize` answers like the dashboard's own check (app/dashboard_api.py), with the same errors, so the services built on it do not care
which provider is behind it. The subject it returns starts with the issuer, so the same `sub` from a different provider can never
reach someone else's saved notes.
"""
import base64
import hashlib
import hmac
import json
import os
import re
import ssl
import threading
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, HTTPSHandler, Request, build_opener

from .dashboard_api import Forbidden, IdentityUnavailable, RateLimited, Unauthorized, _check_rate_limit  # noqa: F401 (re-exported)

EDITOR_GROUP = "bashdojo-books-editor"
MIN_KEY_BITS = 2048
_TOKEN_RE = re.compile(r"[A-Za-z0-9_-]{2,4096}\.[A-Za-z0-9_-]{2,4096}\.[A-Za-z0-9_-]{2,4096}")
_CLIENT_RE = re.compile(r"[A-Za-z0-9._@-]{1,200}")
_ADDRESS_RE = re.compile(r"[\x21-\x7e]{1,2048}")
_KEYS_SECONDS = 3600
_REFRESH_GAP_SECONDS = 300
_FAILURE_PAUSE_SECONDS = 5
_LEEWAY_SECONDS = 30
_MAX_DOCUMENT = 256 * 1024
# DER of DigestInfo for SHA-256, the fixed prefix of an RSASSA-PKCS1-v1_5 signature's padded message (RFC 8017, section 9.2).
_SHA256_PREFIX = bytes.fromhex("3031300d060960864801650304020105000420")

_lock = threading.Lock()
_keys = {"issuer": None, "at": 0.0, "tried": 0.0, "by_kid": {}, "only": None}


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def _https_only(url):
    parts = urlsplit(url)
    return bool(parts.scheme == "https" and parts.hostname and not parts.username and not parts.password and not parts.fragment)


def _get_json(url):
    """One small JSON document over HTTPS, with no redirects. IdentityUnavailable when it cannot be had."""
    if not _https_only(url):
        raise IdentityUnavailable
    try:
        ca_file = os.environ.get("VISITOR_OIDC_CA_FILE")
        context = ssl.create_default_context(cafile=ca_file) if ca_file else ssl.create_default_context()
        opener = build_opener(_NoRedirect(), HTTPSHandler(context=context))
        with opener.open(Request(url, headers={"Accept": "application/json"}), timeout=3) as response:
            if response.status != 200:
                raise IdentityUnavailable
            body = response.read(_MAX_DOCUMENT + 1)
    except HTTPError as error:
        error.close()
        raise IdentityUnavailable from error
    except (URLError, OSError, ssl.SSLError, TimeoutError) as error:
        raise IdentityUnavailable from error
    if len(body) > _MAX_DOCUMENT:
        raise IdentityUnavailable
    try:
        document = json.loads(body)
    except ValueError as error:
        raise IdentityUnavailable from error
    if not isinstance(document, dict):
        raise IdentityUnavailable
    return document


def _b64(text):
    try:
        return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
    except ValueError as error:
        raise Unauthorized from error


def _json(text):
    try:
        value = json.loads(_b64(text))
    except ValueError as error:
        raise Unauthorized from error
    if not isinstance(value, dict):
        raise Unauthorized
    return value


def _public_key(jwk):
    """(modulus, exponent) of a usable RSA signing key, else None."""
    if not isinstance(jwk, dict) or jwk.get("kty") != "RSA" or jwk.get("use") not in (None, "sig") or jwk.get("alg") not in (None, "RS256"):
        return None
    try:
        n, e = int.from_bytes(_b64(jwk["n"]), "big"), int.from_bytes(_b64(jwk["e"]), "big")
    except (KeyError, TypeError, Unauthorized):
        return None
    if n.bit_length() < MIN_KEY_BITS or e < 3 or e % 2 == 0 or e.bit_length() > 64:
        return None
    return n, e


def _load_keys(issuer, now):
    """Read the provider's signing keys (caller holds the lock)."""
    _keys["tried"] = now
    discovery = _get_json(issuer.rstrip("/") + "/.well-known/openid-configuration")
    if discovery.get("issuer") != issuer or not isinstance(discovery.get("jwks_uri"), str):
        raise IdentityUnavailable
    document = _get_json(discovery["jwks_uri"])
    listed = document.get("keys")
    if not isinstance(listed, list) or len(listed) > 50:
        raise IdentityUnavailable
    by_kid, usable = {}, []
    for jwk in listed:
        key = _public_key(jwk)
        if key is None:
            continue
        usable.append(key)
        if isinstance(jwk.get("kid"), str):
            by_kid[jwk["kid"]] = key
    if not usable:
        raise IdentityUnavailable
    _keys.update(issuer=issuer, at=now, by_kid=by_kid, only=usable[0] if len(usable) == 1 else None)


def _key_for(issuer, kid, now):
    with _lock:
        if _keys["issuer"] != issuer or now - _keys["at"] > _KEYS_SECONDS:
            if now - _keys["tried"] < _FAILURE_PAUSE_SECONDS:
                raise IdentityUnavailable  # the provider just failed to answer: do not make every request wait for it again
            _keys.update(issuer=None, at=0.0, by_kid={}, only=None)
            _load_keys(issuer, now)
        key = _keys["by_kid"].get(kid) if kid is not None else _keys["only"]
        if key is None and now - _keys["tried"] >= _REFRESH_GAP_SECONDS:
            _load_keys(issuer, now)  # the provider may have rotated its keys
            key = _keys["by_kid"].get(kid) if kid is not None else _keys["only"]
        return key


def reset_keys():
    """Forget the cached keys, for isolated tests."""
    with _lock:
        _keys.update(issuer=None, at=0.0, tried=0.0, by_kid={}, only=None)


def _signature_ok(signing_input, signature, key):
    n, e = key
    size = (n.bit_length() + 7) // 8
    if len(signature) != size:
        return False
    value = int.from_bytes(signature, "big")
    if value >= n:
        return False
    tail = _SHA256_PREFIX + hashlib.sha256(signing_input).digest()
    if size < len(tail) + 11:
        return False
    expected = b"\x00\x01" + b"\xff" * (size - len(tail) - 3) + b"\x00" + tail
    return hmac.compare_digest(pow(value, e, n).to_bytes(size, "big"), expected)


def _number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def verify_id_token(token, issuer, client_id, now=None):
    """The token's claims when it is a genuine, current ID token for this site; else Unauthorized (IdentityUnavailable when the
    provider's keys could not be had)."""
    now = time.time() if now is None else now
    if not _TOKEN_RE.fullmatch(token):
        raise Unauthorized
    head, body, tail = token.split(".")
    header = _json(head)
    kid = header.get("kid")
    if header.get("alg") != "RS256" or not (kid is None or (isinstance(kid, str) and 0 < len(kid) <= 256)):
        raise Unauthorized
    key = _key_for(issuer, kid, now)
    if key is None or not _signature_ok(f"{head}.{body}".encode("ascii"), _b64(tail), key):
        raise Unauthorized
    claims = _json(body)
    audience = claims.get("aud")
    audiences = [audience] if isinstance(audience, str) else audience if isinstance(audience, list) else []
    subject = claims.get("sub")
    if (claims.get("iss") != issuer
            or client_id not in audiences
            or (len(audiences) > 1 and claims.get("azp") != client_id)
            or not _number(claims.get("exp")) or claims["exp"] <= now - _LEEWAY_SECONDS
            or ("iat" in claims and (not _number(claims["iat"]) or claims["iat"] > now + 300))
            or ("nbf" in claims and (not _number(claims["nbf"]) or claims["nbf"] > now + _LEEWAY_SECONDS))
            or not isinstance(subject, str) or not 0 < len(subject) <= 255):
        raise Unauthorized
    return claims


def _editors():
    return {item.strip() for item in os.environ.get("BOOKS_EDITOR_SUBJECTS", "").split(",") if item.strip()}


def configured():
    """(issuer, client id) when the site is set up for visitor sign-in, else None."""
    issuer = os.environ.get("VISITOR_OIDC_ISSUER", "").strip()
    client_id = os.environ.get("VISITOR_OIDC_CLIENT_ID", "").strip()
    if not _ADDRESS_RE.fullmatch(issuer) or not _https_only(issuer) or urlsplit(issuer).query or not _CLIENT_RE.fullmatch(client_id):
        return None
    return issuer, client_id


def authorize(environ, any_user=False):
    """Who the bearer token belongs to: {"subject", "groups"}. Anyone with a valid sign-in, or with `any_user` off only an editor (a
    `sub` in BOOKS_EDITOR_SUBJECTS; the others get Forbidden)."""
    header = environ.get("HTTP_AUTHORIZATION", "")
    if not isinstance(header, str) or not header.startswith("Bearer "):
        raise Unauthorized
    token = header[7:]
    if len(token) > 8192 or not _TOKEN_RE.fullmatch(token):
        raise Unauthorized
    _check_rate_limit(token)
    setup = configured()
    if setup is None:
        raise IdentityUnavailable
    issuer, client_id = setup
    claims = verify_id_token(token, issuer, client_id)
    groups = [EDITOR_GROUP] if claims["sub"] in _editors() else []
    if not any_user and not groups:
        raise Forbidden
    return {"subject": f"{issuer}|{claims['sub']}", "groups": groups}
