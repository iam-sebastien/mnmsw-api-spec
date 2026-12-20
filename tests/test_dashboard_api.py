import base64
import json
import os
import unittest
from unittest import mock
from wsgiref.util import setup_testing_defaults

from app import dashboard_api


def call(path, authorization=None, method="GET"):
    environ = {"REQUEST_METHOD": method, "PATH_INFO": path, "QUERY_STRING": ""}
    if authorization:
        environ["HTTP_AUTHORIZATION"] = authorization
    setup_testing_defaults(environ)
    captured = {}

    def start_response(status, headers):
        captured["status"] = status
        captured["headers"] = dict(headers)

    body = b"".join(dashboard_api.app(environ, start_response)).decode("utf-8")
    return captured["status"], captured["headers"], body


def token(claims):
    payload = base64.urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip("=")
    return "header.%s.signature" % payload


class DashboardApiTest(unittest.TestCase):
    def setUp(self):
        self.snapshot = {
            "checked_at": "2026-12-19T12:00:00Z",
            "sources": {"kubernetes": "healthy", "argocd": "healthy", "prometheus": "healthy"},
            "nodes": [{"name": "worker-1", "ready": True, "version": "v1.34.13"}],
            "applications": [{"name": "portfolio", "health": "Healthy", "sync": "Synced"}],
            "metrics": {"cpu_cores": 0.5, "memory_bytes": 1024},
        }

    def test_public_status_returns_only_approved_aggregate_fields(self):
        with mock.patch.object(dashboard_api, "collect_snapshot", return_value=self.snapshot):
            status, headers, body = call("/api/public/status")

        self.assertEqual(status, "200 OK")
        self.assertTrue(headers["Content-Type"].startswith("application/json"))
        self.assertEqual(json.loads(body), {
            "status": "healthy",
            "checked_at": "2026-12-19T12:00:00Z",
        })

    def test_public_status_does_not_claim_health_when_a_source_is_degraded(self):
        snapshot = dict(self.snapshot, sources={"kubernetes": "healthy", "argocd": "degraded"})
        with mock.patch.object(dashboard_api, "collect_snapshot", return_value=snapshot):
            _, _, body = call("/api/public/status")

        self.assertEqual(json.loads(body)["status"], "degraded")

    def test_public_status_reports_unavailable_without_live_sources(self):
        with mock.patch.object(dashboard_api, "collect_snapshot", side_effect=dashboard_api.DataUnavailable):
            status, _, body = call("/api/public/status")

        self.assertEqual(status, "200 OK")
        self.assertEqual(json.loads(body), {"status": "unavailable", "checked_at": None})

    def test_public_status_does_not_claim_health_with_an_invalid_check_time(self):
        snapshot = dict(self.snapshot, checked_at="not-a-dateZ")
        with mock.patch.object(dashboard_api, "collect_snapshot", return_value=snapshot):
            _, _, body = call("/api/public/status")

        self.assertEqual(json.loads(body), {"status": "unavailable", "checked_at": None})

    def test_private_overview_rejects_missing_bearer_without_collecting_data(self):
        with mock.patch.object(dashboard_api, "collect_snapshot") as collect:
            status, _, _ = call("/api/ops/overview")

        self.assertEqual(status, "401 Unauthorized")
        collect.assert_not_called()

    def test_private_overview_requires_the_configured_keycloak_group(self):
        claims = {
            "iss": "https://keycloak.lab.internal/realms/homelab",
            "azp": "platform-lab",
            "sub": "user-1",
            "exp": 4102444800,
        }
        with mock.patch.dict(os.environ, {
            "OIDC_USERINFO_URL": "https://keycloak.lab.internal/realms/homelab/protocol/openid-connect/userinfo",
            "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab",
            "OIDC_CLIENT_ID": "platform-lab",
            "OIDC_REQUIRED_GROUP": "platform-lab-ops-readonly",
        }), mock.patch.object(dashboard_api, "fetch_userinfo", return_value={"sub": "user-1", "groups": []}), \
             mock.patch.object(dashboard_api, "collect_snapshot") as collect:
            status, _, _ = call("/api/ops/overview", "Bearer %s" % token(claims))

        self.assertEqual(status, "403 Forbidden")
        collect.assert_not_called()

    def test_private_overview_rejects_a_token_for_another_client(self):
        claims = {
            "iss": "https://keycloak.lab.internal/realms/homelab",
            "azp": "grafana",
            "sub": "user-1",
            "exp": 4102444800,
        }
        with mock.patch.dict(os.environ, {
            "OIDC_USERINFO_URL": "https://keycloak.lab.internal/realms/homelab/protocol/openid-connect/userinfo",
            "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab",
            "OIDC_CLIENT_ID": "platform-lab",
            "OIDC_REQUIRED_GROUP": "platform-lab-ops-readonly",
        }), mock.patch.object(dashboard_api, "fetch_userinfo", return_value={"sub": "user-1", "groups": [
            "platform-lab-ops-readonly",
        ]}), mock.patch.object(dashboard_api, "collect_snapshot") as collect:
            status, _, _ = call("/api/ops/overview", "Bearer %s" % token(claims))

        self.assertEqual(status, "401 Unauthorized")
        collect.assert_not_called()

    def test_private_overview_returns_detail_only_after_keycloak_validation(self):
        claims = {
            "iss": "https://keycloak.lab.internal/realms/homelab",
            "azp": "platform-lab",
            "sub": "user-1",
            "exp": 4102444800,
        }
        with mock.patch.dict(os.environ, {
            "OIDC_USERINFO_URL": "https://keycloak.lab.internal/realms/homelab/protocol/openid-connect/userinfo",
            "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab",
            "OIDC_CLIENT_ID": "platform-lab",
            "OIDC_REQUIRED_GROUP": "platform-lab-ops-readonly",
        }), mock.patch.object(dashboard_api, "fetch_userinfo", return_value={
            "sub": "user-1", "groups": ["platform-lab-ops-readonly"],
        }), mock.patch.object(dashboard_api, "collect_snapshot", return_value=self.snapshot):
            status, _, body = call("/api/ops/overview", "Bearer %s" % token(claims))

        self.assertEqual(status, "200 OK")
        self.assertEqual(json.loads(body), self.snapshot)

    def test_private_overview_fails_closed_when_keycloak_is_unavailable(self):
        claims = {
            "iss": "https://keycloak.lab.internal/realms/homelab",
            "azp": "platform-lab",
            "sub": "user-1",
            "exp": 4102444800,
        }
        with mock.patch.dict(os.environ, {
            "OIDC_USERINFO_URL": "https://keycloak.lab.internal/realms/homelab/protocol/openid-connect/userinfo",
            "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab",
            "OIDC_CLIENT_ID": "platform-lab",
            "OIDC_REQUIRED_GROUP": "platform-lab-ops-readonly",
        }), mock.patch.object(dashboard_api, "fetch_userinfo", side_effect=dashboard_api.IdentityUnavailable), \
             mock.patch.object(dashboard_api, "collect_snapshot") as collect:
            status, _, _ = call("/api/ops/overview", "Bearer %s" % token(claims))

        self.assertEqual(status, "503 Service Unavailable")
        collect.assert_not_called()

    def test_private_overview_rejects_non_get_methods(self):
        status, headers, _ = call("/api/ops/overview", method="POST")
        self.assertEqual(status, "405 Method Not Allowed")
        self.assertEqual(headers["Allow"], "GET, HEAD")


if __name__ == "__main__":
    unittest.main()
