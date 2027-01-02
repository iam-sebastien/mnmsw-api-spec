import time
import unittest
from unittest import mock

from app import dashboard_api, visitor_auth
from app.visitor_auth import Forbidden, IdentityUnavailable, RateLimited, Unauthorized
from tests.id_token_fakes import CLIENT, DISCOVERY, ISSUER, JWKS, Provider, b64, id_token, jwk, make_key

REAL_GET_JSON = visitor_auth._get_json
KEY = make_key()
OTHER_KEY = make_key()
ENV = {"VISITOR_OIDC_ISSUER": ISSUER, "VISITOR_OIDC_CLIENT_ID": CLIENT, "BOOKS_EDITOR_SUBJECTS": "editor-1, editor-2"}


def asking(token):
    return {"HTTP_AUTHORIZATION": "Bearer " + token}


class VisitorAuthCase(unittest.TestCase):
    def setUp(self):
        visitor_auth.reset_keys()
        dashboard_api.reset_rate_limits()
        self.provider = Provider([jwk(KEY)])
        for patcher in (mock.patch.object(visitor_auth, "_get_json", side_effect=self.provider), mock.patch.dict("os.environ", ENV),
                        mock.patch.object(visitor_auth, "MIN_KEY_BITS", 1024)):
            patcher.start()
        self.addCleanup(mock.patch.stopall)

    def refused(self, token, error=Unauthorized, **kwargs):
        with self.assertRaises(error):
            visitor_auth.authorize(asking(token), **kwargs)


class WhoIsAskingTest(VisitorAuthCase):
    def test_anyone_with_a_genuine_token_is_known_by_issuer_and_subject(self):
        self.assertEqual(visitor_auth.authorize(asking(id_token(KEY)), any_user=True),
                         {"subject": ISSUER + "|user-1", "groups": []})

    def test_the_same_subject_from_another_provider_is_another_person(self):
        first = visitor_auth.authorize(asking(id_token(KEY)), any_user=True)["subject"]
        with mock.patch.dict("os.environ", {"VISITOR_OIDC_ISSUER": "https://other.example/"}):
            visitor_auth.reset_keys()
            self.provider.documents["https://other.example/.well-known/openid-configuration"] = {"issuer": "https://other.example/", "jwks_uri": JWKS}
            second = visitor_auth.authorize(asking(id_token(KEY, iss="https://other.example/")), any_user=True)["subject"]
        self.assertNotEqual(first, second)

    def test_only_a_listed_subject_is_an_editor(self):
        editor = visitor_auth.authorize(asking(id_token(KEY, sub="editor-2")))
        self.assertEqual(editor["groups"], [visitor_auth.EDITOR_GROUP])
        self.refused(id_token(KEY, sub="someone"), Forbidden)
        self.assertEqual(visitor_auth.authorize(asking(id_token(KEY, sub="someone")), any_user=True)["groups"], [])

    def test_nobody_is_an_editor_while_the_list_is_empty(self):
        with mock.patch.dict("os.environ", {"BOOKS_EDITOR_SUBJECTS": " , "}):
            self.refused(id_token(KEY, sub="editor-1"), Forbidden)

    def test_the_site_must_be_set_up_first(self):
        for env in ({"VISITOR_OIDC_ISSUER": ""}, {"VISITOR_OIDC_CLIENT_ID": ""}, {"VISITOR_OIDC_ISSUER": "http://idp.example/"},
                    {"VISITOR_OIDC_ISSUER": ISSUER + "?x=1"}, {"VISITOR_OIDC_CLIENT_ID": "bad client!"}):
            with mock.patch.dict("os.environ", env):
                self.refused(id_token(KEY), IdentityUnavailable, any_user=True)

    def test_no_token_or_not_a_bearer_token(self):
        for environ in ({}, {"HTTP_AUTHORIZATION": ""}, {"HTTP_AUTHORIZATION": "Basic abc"}, {"HTTP_AUTHORIZATION": "Bearer "}):
            with self.assertRaises(Unauthorized):
                visitor_auth.authorize(environ, any_user=True)

    def test_a_busy_token_is_slowed_down(self):
        token = id_token(KEY)
        with mock.patch.dict("os.environ", {"OIDC_RATE_LIMIT_MAX": "2"}):
            visitor_auth.authorize(asking(token), any_user=True)
            visitor_auth.authorize(asking(token), any_user=True)
            self.refused(token, RateLimited, any_user=True)


class TokenChecksTest(VisitorAuthCase):
    def test_a_token_signed_by_another_key_is_refused(self):
        self.refused(id_token(OTHER_KEY), any_user=True)

    def test_a_changed_payload_is_refused(self):
        head, _, tail = id_token(KEY, sub="user-1").split(".")
        forged = id_token(KEY, sub="editor-1").split(".")[1]
        self.refused(f"{head}.{forged}.{tail}", any_user=True)

    def test_only_rs256_is_accepted(self):
        for alg in ("none", "HS256", "RS384", "ES256", None):
            self.refused(id_token(KEY, header={"alg": alg}), any_user=True)
        self.refused(id_token(KEY).rsplit(".", 1)[0] + ".", any_user=True)

    def test_issuer_must_be_exactly_the_configured_one(self):
        for iss in ("https://idp.example", "https://idp.example/x", "https://evil.example/", None, 5):
            self.refused(id_token(KEY, iss=iss), any_user=True)

    def test_the_token_must_be_for_this_site(self):
        for claims in ({"aud": "another-site"}, {"aud": ["another-site"]}, {"aud": None}, {"aud": 7}, {"aud": [CLIENT, "x"]},
                       {"aud": [CLIENT, "x"], "azp": "x"}):
            self.refused(id_token(KEY, **claims), any_user=True)
        self.assertTrue(visitor_auth.authorize(asking(id_token(KEY, aud=[CLIENT, "x"], azp=CLIENT)), any_user=True))
        self.assertTrue(visitor_auth.authorize(asking(id_token(KEY, aud=[CLIENT])), any_user=True))

    def test_time_claims(self):
        now = time.time()
        self.refused(id_token(KEY, exp=now - 120), any_user=True)
        self.refused(id_token(KEY, exp=None), any_user=True)
        self.refused(id_token(KEY, exp="soon"), any_user=True)
        self.refused(id_token(KEY, exp=True), any_user=True)
        self.refused(id_token(KEY, iat=now + 3600), any_user=True)
        self.refused(id_token(KEY, nbf=now + 3600), any_user=True)
        self.assertTrue(visitor_auth.authorize(asking(id_token(KEY, exp=now - 10)), any_user=True))  # a little clock skew is fine

    def test_it_needs_a_sensible_subject(self):
        for sub in (None, "", 5, ["a"], "s" * 256):
            self.refused(id_token(KEY, sub=sub), any_user=True)

    def test_a_token_that_is_not_a_jwt_is_refused(self):
        token = id_token(KEY)
        head, body, tail = token.split(".")
        for bad in ("", "a.b", f"{head}.{body}", f"{head}.{body}.{tail}.x", "..", f"{b64(b'[]')}.{body}.{tail}",
                    f"{b64(b'not json')}.{body}.{tail}", f"{head}.{b64(b'[1]')}.{tail}", f"{head}.{body}.{tail[:-4]}", "x" * 9000):
            self.refused(bad, any_user=True)


class SigningKeysTest(VisitorAuthCase):
    def test_keys_are_fetched_once_and_kept(self):
        for _ in range(3):
            visitor_auth.authorize(asking(id_token(KEY)), any_user=True)
            dashboard_api.reset_rate_limits()
        self.assertEqual(self.provider.fetched, [DISCOVERY, JWKS])

    def test_a_new_key_id_makes_one_refresh_and_no_more_for_five_minutes(self):
        visitor_auth.authorize(asking(id_token(KEY)), any_user=True)
        self.provider.documents[JWKS] = {"keys": [jwk(KEY), jwk(OTHER_KEY, kid="k2")]}
        with mock.patch.object(visitor_auth.time, "time", return_value=time.time() + 400):
            self.assertTrue(visitor_auth.authorize(asking(id_token(OTHER_KEY, kid="k2")), any_user=True))
        fetched = len(self.provider.fetched)
        self.assertEqual(fetched, 4)
        for _ in range(3):  # a token with a key id nobody published cannot make the service ask the provider again and again
            self.refused(id_token(KEY, kid="never-published"), any_user=True)
        self.assertEqual(len(self.provider.fetched), fetched)

    def test_keys_are_read_again_after_an_hour(self):
        visitor_auth.authorize(asking(id_token(KEY)), any_user=True)
        with mock.patch.object(visitor_auth.time, "time", return_value=time.time() + 4000):
            visitor_auth.authorize(asking(id_token(KEY, exp=time.time() + 9000)), any_user=True)
        self.assertEqual(len(self.provider.fetched), 4)

    def test_a_provider_that_cannot_be_reached_is_unavailable_and_not_asked_again_at_once(self):
        self.provider.down = True
        self.refused(id_token(KEY), IdentityUnavailable, any_user=True)
        self.refused(id_token(KEY), IdentityUnavailable, any_user=True)
        self.assertEqual(len(self.provider.fetched), 1)
        self.provider.down = False
        with mock.patch.object(visitor_auth.time, "time", return_value=time.time() + 10):
            self.assertTrue(visitor_auth.authorize(asking(id_token(KEY, exp=time.time() + 900)), any_user=True))

    def test_a_discovery_document_for_another_issuer_is_not_believed(self):
        self.provider.documents[DISCOVERY]["issuer"] = "https://evil.example/"
        self.refused(id_token(KEY), IdentityUnavailable, any_user=True)

    def test_keys_must_come_from_an_https_address(self):
        self.provider.documents[DISCOVERY]["jwks_uri"] = "http://idp.example/keys"
        with mock.patch.object(visitor_auth, "_get_json", side_effect=lambda url: REAL_GET_JSON(url) if url.startswith("http://") else self.provider(url)):
            self.refused(id_token(KEY), IdentityUnavailable, any_user=True)

    def test_weak_and_unsuitable_keys_are_ignored(self):
        with mock.patch.object(visitor_auth, "MIN_KEY_BITS", 2048):
            self.refused(id_token(KEY), IdentityUnavailable, any_user=True)  # a 1024-bit key is too small: no usable key at all
        visitor_auth.reset_keys()
        self.provider.documents[JWKS] = {"keys": [jwk(KEY, use="enc"), jwk(KEY, alg="RS512"), {"kty": "EC"}, "junk", jwk(KEY, e="AQ")]}
        self.refused(id_token(KEY), IdentityUnavailable, any_user=True)

    def test_without_a_key_id_a_single_published_key_is_used_but_several_are_ambiguous(self):
        self.assertTrue(visitor_auth.authorize(asking(id_token(KEY, kid=None)), any_user=True))
        visitor_auth.reset_keys()
        self.provider.documents[JWKS] = {"keys": [jwk(KEY), jwk(OTHER_KEY, kid="k2")]}
        self.refused(id_token(KEY, kid=None), any_user=True)

    def test_only_https_addresses_are_fetched(self):
        for url in ("http://idp.example/x", "file:///etc/passwd", "https://user:pw@idp.example/x", "ftp://idp.example/x", "https:///x"):
            with self.assertRaises(IdentityUnavailable):
                visitor_auth._get_json(url)


if __name__ == "__main__":
    unittest.main()
