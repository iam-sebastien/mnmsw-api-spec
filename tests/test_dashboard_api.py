import base64
import io
import json
import os
import unittest
from unittest import mock
from urllib.error import HTTPError, URLError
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


class FakeResponse:
    def __init__(self, payload, status=200):
        self.payload = payload
        self.status = status

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def read(self, limit=-1):
        return self.payload if limit < 0 else self.payload[:limit]


class DashboardApiTest(unittest.TestCase):
    def setUp(self):
        dashboard_api.reset_rate_limits()
        self.snapshot = {
            "checked_at": "2026-12-19T12:00:00Z",
            "sources": {"kubernetes": "healthy", "argocd": "healthy", "prometheus": "healthy"},
            "nodes": [{"name": "worker-1", "ready": True, "version": "v1.34.13"}],
            "applications": [{"name": "portfolio", "namespace": "app-dev", "project": "workloads", "health": "Healthy",
                              "sync": "Synced", "auto": True, "revision": "abc123"}],
            "metrics": {"cpu_cores": 0.5, "memory_bytes": 1024},
        }

    def test_public_status_returns_only_approved_aggregate_fields(self):
        snapshot = dict(self.snapshot, reviewer_links=[{
            "id": "argocd", "label": "Argo CD", "href": "https://argocd.lab.internal/",
        }, {
            "id": "homepage", "label": "Homepage", "href": "https://homepage.lab.internal/",
        }])
        with mock.patch.object(dashboard_api, "collect_snapshot", return_value=snapshot):
            status, headers, body = call("/api/public/status")

        self.assertEqual(status, "200 OK")
        self.assertTrue(headers["Content-Type"].startswith("application/json"))
        self.assertEqual(json.loads(body), {
            "status": "healthy",
            "checked_at": "2026-12-19T12:00:00Z",
            "applications": [{"name": "portfolio", "project": "workloads", "namespace": "app-dev", "sync": "Synced",
                              "health": "Healthy", "auto": True}],
        })
        self.assertNotIn("worker-1", body)
        self.assertNotIn("abc123", body)

    def test_public_status_does_not_claim_health_when_a_source_is_degraded(self):
        snapshot = dict(self.snapshot, sources={"kubernetes": "healthy", "argocd": "degraded"})
        with mock.patch.object(dashboard_api, "collect_snapshot", return_value=snapshot):
            _, _, body = call("/api/public/status")

        self.assertEqual(json.loads(body)["status"], "degraded")

    def test_public_status_is_unavailable_when_a_required_source_is_missing(self):
        snapshot = dict(self.snapshot, sources={})
        with mock.patch.object(dashboard_api, "collect_snapshot", return_value=snapshot):
            _, _, body = call("/api/public/status")

        self.assertEqual(json.loads(body), {"status": "unavailable", "checked_at": None})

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
        self.assertEqual(json.loads(body), dict(self.snapshot, reviewer_links=[]))

    def test_private_overview_includes_only_service_links_for_viewer_groups(self):
        claims = {
            "iss": "https://keycloak.lab.internal/realms/homelab",
            "azp": "platform-lab",
            "sub": "reviewer-1",
            "exp": 4102444800,
        }
        groups = [
            "platform-lab-ops-readonly",
            "argocd-readonly",
            "jenkins-readonly",
            "grafana-viewers",
        ]
        with mock.patch.dict(os.environ, {
            "OIDC_USERINFO_URL": "https://keycloak.lab.internal/realms/homelab/protocol/openid-connect/userinfo",
            "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab",
            "OIDC_CLIENT_ID": "platform-lab",
            "OIDC_REQUIRED_GROUP": "platform-lab-ops-readonly",
            "DASHBOARD_REVIEW_ARGOCD_URL": "https://argocd.lab.internal/applications",
            "DASHBOARD_REVIEW_JENKINS_URL": "https://jenkins.lab.internal/",
            "DASHBOARD_REVIEW_GRAFANA_URL": "https://grafana.lab.internal/",
        }, clear=True), mock.patch.object(dashboard_api, "fetch_userinfo", return_value={
            "sub": "reviewer-1", "groups": groups,
        }), mock.patch.object(dashboard_api, "collect_snapshot", return_value=self.snapshot):
            status, _, body = call("/api/ops/overview", "Bearer %s" % token(claims))

        self.assertEqual(status, "200 OK")
        self.assertEqual(json.loads(body)["reviewer_links"], [
            {"id": "argocd", "label": "Argo CD", "href": "https://argocd.lab.internal/applications"},
            {"id": "jenkins", "label": "Jenkins", "href": "https://jenkins.lab.internal/"},
            {"id": "grafana", "label": "Grafana", "href": "https://grafana.lab.internal/"},
        ])

    def test_private_overview_includes_homepage_for_operations_reviewers(self):
        claims = {
            "iss": "https://keycloak.lab.internal/realms/homelab",
            "azp": "platform-lab",
            "sub": "reviewer-homepage-1",
            "exp": 4102444800,
        }
        with mock.patch.dict(os.environ, {
            "OIDC_USERINFO_URL": "https://keycloak.lab.internal/realms/homelab/protocol/openid-connect/userinfo",
            "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab",
            "OIDC_CLIENT_ID": "platform-lab",
            "OIDC_REQUIRED_GROUP": "platform-lab-ops-readonly",
            "DASHBOARD_REVIEW_HOMEPAGE_URL": "https://homepage.lab.internal/",
        }, clear=True), mock.patch.object(dashboard_api, "fetch_userinfo", return_value={
            "sub": "reviewer-homepage-1", "groups": ["platform-lab-ops-readonly"],
        }), mock.patch.object(dashboard_api, "collect_snapshot", return_value=self.snapshot):
            status, _, body = call("/api/ops/overview", "Bearer %s" % token(claims))

        self.assertEqual(status, "200 OK")
        self.assertEqual(json.loads(body)["reviewer_links"], [
            {"id": "homepage", "label": "Homepage", "href": "https://homepage.lab.internal/"},
        ])

    def test_private_overview_hides_links_for_elevated_roles_and_untrusted_urls(self):
        claims = {
            "iss": "https://keycloak.lab.internal/realms/homelab",
            "azp": "platform-lab",
            "sub": "reviewer-2",
            "exp": 4102444800,
        }
        groups = [
            "platform-lab-ops-readonly",
            "argocd-readonly", "argocd-admins",
            "jenkins-readonly", "jenkins-qa-approvers",
            "grafana-viewers",
        ]
        with mock.patch.dict(os.environ, {
            "OIDC_USERINFO_URL": "https://keycloak.lab.internal/realms/homelab/protocol/openid-connect/userinfo",
            "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab",
            "OIDC_CLIENT_ID": "platform-lab",
            "OIDC_REQUIRED_GROUP": "platform-lab-ops-readonly",
            "DASHBOARD_REVIEW_ARGOCD_URL": "https://argocd.lab.internal/",
            "DASHBOARD_REVIEW_JENKINS_URL": "http://jenkins.lab.internal/",
            "DASHBOARD_REVIEW_GRAFANA_URL": "https://outside.example/",
        }, clear=True), mock.patch.object(dashboard_api, "fetch_userinfo", return_value={
            "sub": "reviewer-2", "groups": groups,
        }), mock.patch.object(dashboard_api, "collect_snapshot", return_value=self.snapshot):
            status, _, body = call("/api/ops/overview", "Bearer %s" % token(claims))

        self.assertEqual(status, "200 OK")
        self.assertEqual(json.loads(body)["reviewer_links"], [])

    def test_operations_group_alone_grants_only_the_homepage(self):
        claims = {
            "iss": "https://keycloak.lab.internal/realms/homelab",
            "azp": "platform-lab",
            "sub": "reviewer-3",
            "exp": 4102444800,
        }
        with mock.patch.dict(os.environ, {
            "OIDC_USERINFO_URL": "https://keycloak.lab.internal/realms/homelab/protocol/openid-connect/userinfo",
            "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab",
            "OIDC_CLIENT_ID": "platform-lab",
            "OIDC_REQUIRED_GROUP": "platform-lab-ops-readonly",
            "DASHBOARD_REVIEW_ARGOCD_URL": "https://argocd.lab.internal/applications",
            "DASHBOARD_REVIEW_JENKINS_URL": "https://jenkins.lab.internal/",
            "DASHBOARD_REVIEW_GRAFANA_URL": "https://grafana.lab.internal/",
            "DASHBOARD_REVIEW_HOMEPAGE_URL": "https://homepage.lab.internal/",
        }, clear=True), mock.patch.object(dashboard_api, "fetch_userinfo", return_value={
            "sub": "reviewer-3", "groups": ["platform-lab-ops-readonly"],
        }), mock.patch.object(dashboard_api, "collect_snapshot", return_value=self.snapshot):
            status, _, body = call("/api/ops/overview", "Bearer %s" % token(claims))

        self.assertEqual(status, "200 OK")
        self.assertEqual(json.loads(body)["reviewer_links"], [
            {"id": "homepage", "label": "Homepage", "href": "https://homepage.lab.internal/"},
        ])

    def test_private_overview_rejects_the_retired_reviewer_homepage_host(self):
        claims = {
            "iss": "https://keycloak.lab.internal/realms/homelab",
            "azp": "platform-lab",
            "sub": "reviewer-homepage-1",
            "exp": 4102444800,
        }
        with mock.patch.dict(os.environ, {
            "OIDC_USERINFO_URL": "https://keycloak.lab.internal/realms/homelab/protocol/openid-connect/userinfo",
            "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab",
            "OIDC_CLIENT_ID": "platform-lab",
            "OIDC_REQUIRED_GROUP": "platform-lab-ops-readonly",
            "DASHBOARD_REVIEW_HOMEPAGE_URL": "https://reviewer-homepage.taila775f0.ts.net/",
        }, clear=True), mock.patch.object(dashboard_api, "fetch_userinfo", return_value={
            "sub": "reviewer-homepage-1", "groups": ["platform-lab-ops-readonly"],
        }), mock.patch.object(dashboard_api, "collect_snapshot", return_value=self.snapshot):
            status, _, body = call("/api/ops/overview", "Bearer %s" % token(claims))

        self.assertEqual(status, "200 OK")
        self.assertEqual(json.loads(body)["reviewer_links"], [])

    def test_private_overview_rejects_same_domain_links_for_the_wrong_service(self):
        claims = {
            "iss": "https://keycloak.lab.internal/realms/homelab",
            "azp": "platform-lab",
            "sub": "reviewer-4",
            "exp": 4102444800,
        }
        with mock.patch.dict(os.environ, {
            "OIDC_USERINFO_URL": "https://keycloak.lab.internal/realms/homelab/protocol/openid-connect/userinfo",
            "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab",
            "OIDC_CLIENT_ID": "platform-lab",
            "OIDC_REQUIRED_GROUP": "platform-lab-ops-readonly",
            "DASHBOARD_REVIEW_ARGOCD_URL": "https://other-service.lab.internal/",
            "DASHBOARD_REVIEW_JENKINS_URL": "https://jenkins.lab.internal/",
            "DASHBOARD_REVIEW_GRAFANA_URL": "https://grafana.lab.internal/",
            "DASHBOARD_REVIEW_HOMEPAGE_URL": "https://other-service.lab.internal/",
        }, clear=True), mock.patch.object(dashboard_api, "fetch_userinfo", return_value={
            "sub": "reviewer-4", "groups": ["platform-lab-ops-readonly", "argocd-readonly"],
        }), mock.patch.object(dashboard_api, "collect_snapshot", return_value=self.snapshot):
            status, _, body = call("/api/ops/overview", "Bearer %s" % token(claims))

        self.assertEqual(status, "200 OK")
        self.assertEqual(json.loads(body)["reviewer_links"], [])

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

    def test_userinfo_requires_https_and_returns_claims_from_keycloak(self):
        with self.assertRaises(dashboard_api.IdentityUnavailable):
            dashboard_api.fetch_userinfo("bearer", "http://keycloak.lab.internal/userinfo")
        with self.assertRaises(dashboard_api.IdentityUnavailable):
            dashboard_api.fetch_userinfo("bearer", "https://user:pass@keycloak.lab.internal/userinfo")

        payload = json.dumps({"sub": "user-1", "groups": ["platform-lab-ops-readonly"]}).encode()
        with mock.patch.dict(os.environ, {"OIDC_CA_FILE": "/etc/ssl/certs/test-ca.crt"}), \
             mock.patch.object(dashboard_api.ssl, "create_default_context", return_value="ssl-context"), \
             mock.patch.object(dashboard_api, "build_opener") as build_opener:
            build_opener.return_value.open.return_value = FakeResponse(payload)
            result = dashboard_api.fetch_userinfo("opaque-access-token", "https://keycloak.lab.internal/userinfo")

        self.assertEqual(result, {"sub": "user-1", "groups": ["platform-lab-ops-readonly"]})
        request = build_opener.return_value.open.call_args.args[0]
        self.assertEqual(request.get_header("Authorization"), "Bearer opaque-access-token")
        self.assertEqual(build_opener.return_value.open.call_args.kwargs["timeout"], 3)

    def test_userinfo_maps_identity_failures_without_returning_response_bodies(self):
        with mock.patch.object(dashboard_api.ssl, "create_default_context", return_value="ssl-context"), \
             mock.patch.object(dashboard_api, "build_opener") as build_opener:
            build_opener.return_value.open.side_effect = HTTPError("https://keycloak", 401, "denied", {}, io.BytesIO())
            with self.assertRaises(dashboard_api.Unauthorized):
                dashboard_api.fetch_userinfo("opaque", "https://keycloak.lab.internal/userinfo")

            build_opener.return_value.open.side_effect = HTTPError("https://keycloak", 500, "broken", {}, io.BytesIO())
            with self.assertRaises(dashboard_api.IdentityUnavailable):
                dashboard_api.fetch_userinfo("opaque", "https://keycloak.lab.internal/userinfo")

            build_opener.return_value.open.side_effect = URLError("offline")
            with self.assertRaises(dashboard_api.IdentityUnavailable):
                dashboard_api.fetch_userinfo("opaque", "https://keycloak.lab.internal/userinfo")

            build_opener.return_value.open.side_effect = None
            build_opener.return_value.open.return_value = FakeResponse(b"not-json")
            with self.assertRaises(dashboard_api.IdentityUnavailable):
                dashboard_api.fetch_userinfo("opaque", "https://keycloak.lab.internal/userinfo")

            build_opener.return_value.open.return_value = FakeResponse(b"[]")
            with self.assertRaises(dashboard_api.IdentityUnavailable):
                dashboard_api.fetch_userinfo("opaque", "https://keycloak.lab.internal/userinfo")

    def test_private_api_rejects_bad_tokens_and_missing_identity_configuration(self):
        with mock.patch.object(dashboard_api, "fetch_userinfo") as fetch_userinfo:
            status, _, _ = call("/api/ops/overview", "Bearer short")
            self.assertEqual(status, "401 Unauthorized")
            fetch_userinfo.assert_not_called()

        claims = {"iss": "wrong", "azp": "platform-lab", "sub": "user-1", "exp": 4102444800}
        with mock.patch.dict(os.environ, {
            "OIDC_USERINFO_URL": "https://keycloak.lab.internal/userinfo",
            "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab",
            "OIDC_CLIENT_ID": "platform-lab",
        }), mock.patch.object(dashboard_api, "fetch_userinfo", return_value={"sub": "different-user", "groups": []}):
            status, _, _ = call("/api/ops/overview", "Bearer %s" % token(claims))
        self.assertEqual(status, "401 Unauthorized")

        with mock.patch.dict(os.environ, {}, clear=True), \
             mock.patch.object(dashboard_api, "collect_snapshot") as collect:
            status, _, _ = call("/api/ops/overview", "Bearer %s" % token(claims))
        self.assertEqual(status, "503 Service Unavailable")
        collect.assert_not_called()

    def test_private_overview_handles_data_failure_and_head_health_routes(self):
        status, _, body = call("/healthz", method="HEAD")
        self.assertEqual(status, "200 OK")
        self.assertEqual(body, "")

        with mock.patch.dict(os.environ, {
            "OIDC_USERINFO_URL": "https://keycloak.lab.internal/userinfo",
            "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab",
            "OIDC_CLIENT_ID": "platform-lab",
        }), mock.patch.object(dashboard_api, "fetch_userinfo", return_value={
            "sub": "user-1", "groups": ["platform-lab-ops-readonly"],
        }), mock.patch.object(dashboard_api, "collect_snapshot", side_effect=dashboard_api.DataUnavailable):
            claims = {"iss": "https://keycloak.lab.internal/realms/homelab", "azp": "platform-lab",
                      "sub": "user-1", "exp": 4102444800}
            status, _, body = call("/api/ops/overview", "Bearer %s" % token(claims))
        self.assertEqual(status, "503 Service Unavailable")
        self.assertEqual(json.loads(body), {"error": "live data unavailable"})

        status, _, _ = call("/unknown")
        self.assertEqual(status, "404 Not Found")

    def test_private_overview_rejects_non_get_methods(self):
        status, headers, _ = call("/api/ops/overview", method="POST")
        self.assertEqual(status, "405 Method Not Allowed")
        self.assertEqual(headers["Allow"], "GET, HEAD")

    def test_private_overview_rate_limits_a_token_before_recollecting_cluster_data(self):
        claims = {
            "iss": "https://keycloak.lab.internal/realms/homelab",
            "azp": "platform-lab",
            "sub": "user-1",
            "exp": 4102444800,
        }
        with mock.patch.dict(os.environ, {
            "OIDC_USERINFO_URL": "https://keycloak.lab.internal/userinfo",
            "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab",
            "OIDC_CLIENT_ID": "platform-lab",
            "OIDC_RATE_LIMIT_MAX": "1",
        }), mock.patch.object(dashboard_api, "fetch_userinfo", return_value={
            "sub": "user-1", "groups": ["platform-lab-ops-readonly"],
        }), mock.patch.object(dashboard_api, "collect_snapshot", return_value=self.snapshot) as collect:
            authorization = "Bearer %s" % token(claims)
            first_status, _, _ = call("/api/ops/overview", authorization)
            second_status, second_headers, second_body = call("/api/ops/overview", authorization)

        self.assertEqual(first_status, "200 OK")
        self.assertEqual(second_status, "429 Too Many Requests")
        self.assertEqual(second_headers["Retry-After"], "60")
        self.assertEqual(json.loads(second_body), {"error": "rate limit exceeded"})
        collect.assert_called_once()


if __name__ == "__main__":
    unittest.main()
