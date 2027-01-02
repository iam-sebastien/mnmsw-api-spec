"""Test helpers: throwaway RSA keys made at run time (so no private key is ever stored in the repository), and signed ID tokens."""
import base64
import hashlib
import json
import random
import time

_RANDOM = random.SystemRandom()
_SMALL_PRIMES = [p for p in range(3, 200) if all(p % q for q in range(2, int(p ** 0.5) + 1))]
PREFIX = bytes.fromhex("3031300d060960864801650304020105000420")
ISSUER = "https://idp.example/"
CLIENT = "site-client"
DISCOVERY = ISSUER + ".well-known/openid-configuration"
JWKS = "https://idp.example/keys"


def _probably_prime(n, rounds=24):
    if n < 2:
        return False
    for p in _SMALL_PRIMES:
        if n % p == 0:
            return n == p
    d, r = n - 1, 0
    while d % 2 == 0:
        d, r = d // 2, r + 1
    for _ in range(rounds):
        x = pow(_RANDOM.randrange(2, n - 1), d, n)
        if x in (1, n - 1):
            continue
        for _ in range(r - 1):
            x = pow(x, 2, n)
            if x == n - 1:
                break
        else:
            return False
    return True


def _prime(bits):
    while True:
        candidate = _RANDOM.getrandbits(bits) | (1 << (bits - 1)) | (1 << (bits - 2)) | 1
        if _probably_prime(candidate):
            return candidate


def make_key(bits=1024):
    """(n, e, d) of a fresh RSA key. 1024 bits is small, and the module under test rejects it unless its minimum is lowered."""
    e = 65537
    while True:
        p, q = _prime(bits // 2), _prime(bits // 2)
        if p != q and (p - 1) % e and (q - 1) % e:
            n = p * q
            if n.bit_length() == bits:
                return n, e, pow(e, -1, (p - 1) * (q - 1))


def b64(data):
    return base64.urlsafe_b64encode(data).decode().rstrip("=")


def _sign(message, key):
    n, _, d = key
    size = (n.bit_length() + 7) // 8
    tail = PREFIX + hashlib.sha256(message).digest()
    padded = b"\x00\x01" + b"\xff" * (size - len(tail) - 3) + b"\x00" + tail
    return pow(int.from_bytes(padded, "big"), d, n).to_bytes(size, "big")


def jwk(key, kid="k1", **extra):
    n, e, _ = key
    return {"kty": "RSA", "kid": kid, "use": "sig", "alg": "RS256",
            "n": b64(n.to_bytes((n.bit_length() + 7) // 8, "big")), "e": b64(e.to_bytes((e.bit_length() + 7) // 8, "big")), **extra}


def id_token(key, kid="k1", header=None, **claims):
    """A compact JWT signed with `key`. Claims default to a valid token for ISSUER and CLIENT; pass None for a claim to drop it."""
    now = time.time()
    payload = {"iss": ISSUER, "aud": CLIENT, "sub": "user-1", "iat": now - 5, "exp": now + 600, **claims}
    payload = {k: v for k, v in payload.items() if v is not None}
    head = {"alg": "RS256", "typ": "JWT", "kid": kid, **(header or {})}
    head = {k: v for k, v in head.items() if v is not None}
    signing_input = f"{b64(json.dumps(head).encode())}.{b64(json.dumps(payload).encode())}"
    return f"{signing_input}.{b64(_sign(signing_input.encode(), key))}"


class Provider:
    """The provider's two documents (discovery and keys), with a record of what was fetched. Stands in for visitor_auth._get_json."""

    def __init__(self, keys, issuer=ISSUER):
        from app.dashboard_api import IdentityUnavailable
        self._unavailable = IdentityUnavailable
        self.documents = {DISCOVERY: {"issuer": issuer, "jwks_uri": JWKS}, JWKS: {"keys": keys}}
        self.fetched = []
        self.down = False

    def __call__(self, url):
        self.fetched.append(url)
        if self.down or url not in self.documents:
            raise self._unavailable
        return self.documents[url]
