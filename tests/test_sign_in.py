"""Which sign-in providers the site is configured with, what /api/config tells the browser about them, and the page's
Content-Security-Policy that follows from it (app/sign_in.py). Needs the built bundle, like the tests of the page shell."""
import json
import os
import unittest
from unittest import mock

from tests.test_app import call, call_bytes


class SignInConfigTest(unittest.TestCase):
    VISITORS = {"VISITOR_OIDC_ISSUER": "https://idp.example/", "VISITOR_OIDC_CLIENT_ID": "site-client"}

    def test_visitor_accounts_are_switched_on_only_by_an_exact_true(self):
        for value, expected in (("true", True), ("True", False), ("1", False), ("yes", False), ("", False)):
            with mock.patch.dict(os.environ, {"ACCOUNTS_ENABLED": value, **self.VISITORS}, clear=True):
                self.assertIs(json.loads(call("/api/config")[2])["accounts"], expected, value)

    def test_visitor_accounts_need_a_provider_and_name_it_only_when_on(self):
        on = {"ACCOUNTS_ENABLED": "true", **self.VISITORS}
        with mock.patch.dict(os.environ, on, clear=True):
            config = json.loads(call("/api/config")[2])
        self.assertEqual((config["accounts"], config["visitor_issuer"], config["visitor_client_id"]), (True, "https://idp.example/", "site-client"))
        for broken in ({"VISITOR_OIDC_ISSUER": ""}, {"VISITOR_OIDC_ISSUER": "http://idp.example/"}, {"VISITOR_OIDC_CLIENT_ID": ""},
                       {"VISITOR_OIDC_CLIENT_ID": "a b"}, {"VISITOR_OIDC_ISSUER": "https://idp.example/?x=1"}):
            with mock.patch.dict(os.environ, {**on, **broken}, clear=True):
                config = json.loads(call("/api/config")[2])
            self.assertEqual(set(config), {"oidc_issuer", "oidc_client_id", "accounts"}, broken)
            self.assertFalse(config["accounts"], broken)
        with mock.patch.dict(os.environ, {"ACCOUNTS_ENABLED": "false", **self.VISITORS}, clear=True):
            self.assertNotIn("visitor_issuer", json.loads(call("/api/config")[2]))

    def test_the_page_may_talk_only_to_the_providers_it_is_configured_with(self):
        def connect_sources(env):
            with mock.patch.dict(os.environ, env, clear=True):
                policy = call_bytes("/about")[1]["Content-Security-Policy"]
            return {part.split()[0]: part.split()[1:] for part in (item.strip() for item in policy.split(";")) if part}

        plain = connect_sources({})
        self.assertEqual((plain["connect-src"], plain["form-action"]), (["'self'"], ["'self'"]))
        lab = connect_sources({"OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab"})
        self.assertEqual(lab["connect-src"], ["'self'", "https://keycloak.lab.internal"])
        off = connect_sources({**self.VISITORS, "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab"})
        self.assertEqual(off["connect-src"], ["'self'", "https://keycloak.lab.internal"])  # the visitors' provider is named only once accounts are on
        both = connect_sources({"ACCOUNTS_ENABLED": "true", **self.VISITORS, "VISITOR_OIDC_EXTRA_ORIGINS": "https://tokens.idp.example, https://cdn.example:8443",
                                "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab"})
        expected = ["'self'", "https://keycloak.lab.internal", "https://idp.example", "https://tokens.idp.example", "https://cdn.example:8443"]
        self.assertEqual((both["connect-src"], both["form-action"]), (expected, expected))
        self.assertEqual(both["default-src"], ["'none'"])
        self.assertEqual(both["script-src"], ["'self'"])

    def test_nothing_but_a_plain_https_origin_can_reach_the_policy(self):
        hostile = ["https://idp.example; script-src *", "https://idp.example/ script-src *", "javascript:alert(1)", "http://idp.example",
                   "https://user:pw@idp.example", "https://idp.example?x", "https://idp.exa mple", "https://", "https://idp.example\r\nX-Evil: 1",
                   "https://idp.example:99999999"]
        for value in hostile:
            with mock.patch.dict(os.environ, {"ACCOUNTS_ENABLED": "true", "VISITOR_OIDC_CLIENT_ID": "c", "VISITOR_OIDC_ISSUER": value,
                                              "VISITOR_OIDC_EXTRA_ORIGINS": value}, clear=True):
                status, headers, _ = call_bytes("/about")
            self.assertEqual(status, "200 OK", value)
            self.assertNotIn("idp.example", headers["Content-Security-Policy"], value)
            self.assertNotIn("script-src *", headers["Content-Security-Policy"], value)


class AccountPagesTest(unittest.TestCase):
    def test_sign_in_and_sign_up_are_pages_of_their_own_and_are_kept_out_of_search(self):
        for route, title in (("/signin", "Sign in · bashdojo"), ("/signup", "Create account · bashdojo")):
            status, headers, body = call(route, accept="text/html")
            self.assertEqual(status, "200 OK", route)
            self.assertIn("<title>%s</title>" % title, body, route)
            self.assertEqual(headers["X-Robots-Tag"], "noindex", route)
            self.assertEqual(headers["Cache-Control"], "no-cache", route)
        # an ordinary page is not marked, and the robots file still names nothing to keep out
        self.assertNotIn("X-Robots-Tag", call("/books", accept="text/html")[1])
        self.assertNotIn("X-Robots-Tag", call("/", accept="text/html")[1])


if __name__ == "__main__":
    unittest.main()
