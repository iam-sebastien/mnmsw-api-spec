import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock
from urllib.error import URLError
from urllib.request import Request

from app import live_sources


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


class LiveSourceParsingTest(unittest.TestCase):
    def setUp(self):
        live_sources.reset_cache()

    def test_nodes_are_reduced_to_private_safe_fields(self):
        result = live_sources.parse_nodes({
            "items": [{
                "metadata": {
                    "name": "worker-a",
                    "labels": {"topology.kubernetes.io/zone": "private-zone"},
                },
                "status": {
                    "nodeInfo": {"kubeletVersion": "v1.34.13"},
                    "addresses": [{"type": "InternalIP", "address": "10.0.0.12"}],
                    "conditions": [{"type": "Ready", "status": "True"}],
                },
            }],
        })

        self.assertEqual(result, [{"name": "worker-a", "ready": True, "version": "v1.34.13"}])
        self.assertNotIn("10.0.0.12", repr(result))
        self.assertNotIn("private-zone", repr(result))

    def test_argo_metric_parser_excludes_repository_and_internal_destination_details(self):
        result = live_sources.parse_argocd_applications({
            "status": "success",
            "data": {"result": [{
                "metric": {
                    "name": "portfolio",
                    "namespace": "gitops-system",
                    "dest_namespace": "app-dev",
                    "sync_status": "Synced",
                    "health_status": "Healthy",
                    "project": "workloads",
                    "autosync_enabled": "true",
                    "repo": "https://internal.example/repo",
                    "dest_server": "https://kubernetes.default.svc",
                },
                "value": ["1", "1"],
            }]},
        })

        self.assertEqual(result, [{
            "name": "portfolio", "namespace": "app-dev", "health": "Healthy", "sync": "Synced",
            "project": "workloads", "auto": True, "revision": None,
        }])
        self.assertNotIn("internal.example", repr(result))
        self.assertNotIn("kubernetes.default.svc", repr(result))

    def test_unconfigured_integrations_report_unavailable_without_sample_data(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            snapshot = live_sources.collect_snapshot()

        self.assertEqual(snapshot["nodes"], [])
        self.assertEqual(snapshot["applications"], [])
        self.assertEqual(snapshot["metrics"], {})
        self.assertEqual(snapshot["sources"]["kubernetes"], "unavailable")
        self.assertEqual(snapshot["sources"]["argocd"], "unavailable")
        self.assertEqual(snapshot["sources"]["workloads"], "unavailable")
        self.assertEqual(snapshot["sources"]["prometheus"], "unavailable")
        self.assertTrue(snapshot["checked_at"])

    def test_parsers_reject_invalid_list_shapes_and_skip_malformed_items(self):
        with self.assertRaises(live_sources.DataUnavailable):
            live_sources.parse_nodes({"items": {}})
        self.assertEqual(live_sources.parse_nodes({"items": [None, {"metadata": {}}]}), [])
        self.assertEqual(live_sources.parse_nodes({"items": [{
            "metadata": {"name": "worker-b"},
            "status": {"conditions": [{"type": "Ready", "status": "False"}]},
        }]}), [{"name": "worker-b", "ready": False, "version": None}])

        with self.assertRaises(live_sources.DataUnavailable):
            live_sources.parse_argocd_applications({"status": "error", "data": {"result": []}})
        self.assertEqual(live_sources.parse_argocd_applications({
            "status": "success",
            "data": {"result": [{"metric": {"name": "bootstrap"}, "value": ["1", "1"]}]},
        }), [{"name": "bootstrap", "namespace": None, "health": None, "sync": None, "project": None, "auto": False,
               "revision": None}])

    def test_json_reader_accepts_valid_data_and_rejects_bad_or_oversized_responses(self):
        request = Request("https://cluster.example/api/v1/nodes")
        with mock.patch("app.live_sources.build_opener") as build_opener:
            build_opener.return_value.open.return_value = FakeResponse(b'{"items":[]}')
            self.assertEqual(live_sources._open_json(request), {"items": []})
            build_opener.assert_called_once()

        with mock.patch("app.live_sources._MAX_RESPONSE_BYTES", 4), \
             mock.patch("app.live_sources.build_opener") as build_opener:
            build_opener.return_value.open.return_value = FakeResponse(b"12345")
            with self.assertRaises(live_sources.DataUnavailable):
                live_sources._open_json(request)

        with mock.patch("app.live_sources.build_opener") as build_opener:
            build_opener.return_value.open.return_value = FakeResponse(b"not-json")
            with self.assertRaises(live_sources.DataUnavailable):
                live_sources._open_json(request)

        with mock.patch("app.live_sources.build_opener") as build_opener:
            build_opener.return_value.open.side_effect = URLError("offline")
            with self.assertRaises(live_sources.DataUnavailable):
                live_sources._open_json(request)

    def test_kubernetes_configuration_validates_host_port_and_token_files(self):
        with tempfile.TemporaryDirectory() as directory:
            token_file = Path(directory) / "token"
            ca_file = Path(directory) / "ca.crt"
            token_file.write_text("read-only-test-token", encoding="utf-8")
            ca_file.write_text("test-ca", encoding="utf-8")
            env = {
                "KUBERNETES_SERVICE_HOST": "127.0.0.1",
                "KUBERNETES_SERVICE_PORT_HTTPS": "6443",
                "KUBERNETES_TOKEN_FILE": str(token_file),
                "KUBERNETES_CA_FILE": str(ca_file),
            }
            with mock.patch.dict(os.environ, env, clear=True), \
                 mock.patch.object(live_sources.ssl, "create_default_context", return_value="context"):
                self.assertEqual(live_sources._kubernetes_config(), ("https://127.0.0.1:6443", "read-only-test-token", "context"))

        with mock.patch.dict(os.environ, {"KUBERNETES_SERVICE_HOST": "not-an-ip"}, clear=True):
            with self.assertRaises(live_sources.DataUnavailable):
                live_sources._kubernetes_config()
        with mock.patch.dict(os.environ, {
            "KUBERNETES_SERVICE_HOST": "127.0.0.1", "KUBERNETES_SERVICE_PORT_HTTPS": "70000",
        }, clear=True):
            with self.assertRaises(live_sources.DataUnavailable):
                live_sources._kubernetes_config()
        with mock.patch.dict(os.environ, {
            "KUBERNETES_SERVICE_HOST": "127.0.0.1", "KUBERNETES_TOKEN_FILE": "/missing/token",
        }, clear=True):
            with mock.patch.object(live_sources.ssl, "create_default_context", side_effect=OSError("missing CA")):
                with self.assertRaises(live_sources.DataUnavailable):
                    live_sources._kubernetes_config()

    def test_kubernetes_requests_use_only_fixed_paths_and_bearer_auth(self):
        with mock.patch.object(live_sources, "_kubernetes_config", return_value=("https://127.0.0.1:6443", "token", None)), \
             mock.patch.object(live_sources, "_open_json", return_value={"items": []}) as open_json:
            self.assertEqual(live_sources._kube_get("/api/v1/nodes"), {"items": []})
            request = open_json.call_args.args[0]
            self.assertEqual(request.get_header("Authorization"), "Bearer token")

        with self.assertRaises(live_sources.DataUnavailable):
            live_sources._kube_get("/api/v1/../secrets")

    def test_namespace_configuration_is_deduplicated_and_validated(self):
        with mock.patch.dict(os.environ, {"DASHBOARD_NAMESPACES": "app-dev, app-dev, gitops-system"}, clear=True):
            self.assertEqual(live_sources._namespace_list(), ["app-dev", "gitops-system"])
        for value in ("", "app-dev;secrets", "bad namespace"):
            with mock.patch.dict(os.environ, {"DASHBOARD_NAMESPACES": value}, clear=True):
                with self.assertRaises(live_sources.DataUnavailable):
                    live_sources._namespace_list()

    def test_workload_collection_uses_allowlisted_prometheus_series(self):
        deployments = [
            {"metric": {"namespace": "app-dev", "deployment": "web", "dashboard_metric": "desired"}, "value": ["1", "2"]},
            {"metric": {"namespace": "app-dev", "deployment": "web", "dashboard_metric": "ready"}, "value": ["1", "1"]},
            {"metric": {"namespace": "app-dev", "deployment": "web", "dashboard_metric": "available"}, "value": ["1", "1"]},
            {"metric": {"namespace": "app-dev", "deployment": "web", "dashboard_metric": "updated"}, "value": ["1", "2"]},
        ]
        pods = [
            {"metric": {"namespace": "app-dev", "pod": "web-abc", "dashboard_metric": "restarts"}, "value": ["1", "3"]},
            {"metric": {"namespace": "app-dev", "pod": "web-abc", "dashboard_metric": "phase", "phase": "Running"}, "value": ["1", "1"]},
        ]
        with mock.patch.object(live_sources, "_namespace_list", return_value=["app-dev"]), \
             mock.patch.object(live_sources, "_prometheus_query_vector", side_effect=[deployments, pods]):
            workloads, collected_pods, state = live_sources._collect_workloads("http://prometheus.monitoring.svc:9090")

        self.assertEqual(workloads, [{
            "name": "web", "namespace": "app-dev", "desired": 2, "ready": 1, "available": 1, "updated": 2,
        }])
        self.assertEqual(collected_pods, [{
            "name": "web-abc", "namespace": "app-dev", "phase": "Running", "restarts": 3,
        }])
        self.assertEqual(state, "degraded")

    def test_source_collectors_summarize_actual_health(self):
        nodes = [{"name": "worker-a", "ready": True, "version": "v1.34.13"}]
        with mock.patch.object(live_sources, "_kube_get", return_value={"items": []}), \
             mock.patch.object(live_sources, "parse_nodes", return_value=nodes):
            self.assertEqual(live_sources._collect_kubernetes()[1], "healthy")

        argo_metrics = [{
            "metric": {
                "name": "app", "dest_namespace": "app-dev", "health_status": "Healthy", "sync_status": "Synced",
            },
            "value": ["1", "1"],
        }]
        argo_payload = {"status": "success", "data": {"result": argo_metrics}}
        with mock.patch.object(live_sources, "_prometheus_url", return_value="http://prometheus.monitoring.svc:9090"), \
             mock.patch.object(live_sources, "_prometheus_query_response", return_value=argo_payload):
            apps, state = live_sources._collect_argocd()
        self.assertEqual(apps[0]["name"], "app")
        self.assertEqual(state, "healthy")

        bad_app = [{
            "metric": {
                "name": "app", "dest_namespace": "app-dev", "health_status": "Degraded", "sync_status": "OutOfSync",
            },
            "value": ["1", "1"],
        }]
        with mock.patch.object(live_sources, "_prometheus_url", return_value="http://prometheus.monitoring.svc:9090"), \
             mock.patch.object(live_sources, "_prometheus_query_response", return_value={
                 "status": "success", "data": {"result": bad_app},
             }):
            self.assertEqual(live_sources._collect_argocd()[1], "degraded")

    def test_prometheus_query_and_snapshot_are_source_bound(self):
        nodes = [{"name": "worker-a", "ready": True, "version": "v1.34.13"}]
        applications = [{
            "name": "app", "namespace": "app-dev", "health": "Healthy", "sync": "Synced", "revision": None,
        }]
        response = {"status": "success", "data": {"result": [{"metric": {}, "value": ["1", "0.25"]}]}}
        with mock.patch.object(live_sources, "_open_json", return_value=response) as open_json:
            self.assertEqual(live_sources._prometheus_query("http://prometheus.monitoring.svc:9090", "up"), 0.25)
            self.assertIn("query=up", open_json.call_args.args[0].full_url)
        with mock.patch.object(live_sources, "_open_json", return_value={"status": "success", "data": {"result": []}}):
            with self.assertRaises(live_sources.DataUnavailable):
                live_sources._prometheus_query("http://prometheus.monitoring.svc:9090", "up")
        with mock.patch.object(live_sources, "_open_json", return_value={
            "status": "success", "data": {"result": [{"value": ["1", "NaN"]}]},
        }):
            with self.assertRaises(live_sources.DataUnavailable):
                live_sources._prometheus_query("http://prometheus.monitoring.svc:9090", "up")
        with self.assertRaises(live_sources.DataUnavailable):
            live_sources._prometheus_query("file:///etc/passwd", "up")

        with mock.patch.dict(os.environ, {"PROMETHEUS_URL": "http://prometheus.monitoring.svc:9090"}, clear=True), \
             mock.patch.object(live_sources, "_prometheus_query", side_effect=[0.25, 4096]):
            self.assertEqual(live_sources._collect_prometheus(), {"cpu_cores": 0.25, "memory_bytes": 4096})

        with mock.patch.object(live_sources, "_collect_kubernetes", return_value=(nodes, "healthy")), \
             mock.patch.object(live_sources, "_collect_argocd", return_value=(applications, "healthy")), \
             mock.patch.object(live_sources, "_collect_workloads", return_value=([], [], "healthy")), \
             mock.patch.object(live_sources, "_collect_prometheus", return_value={"cpu_cores": 0.25}):
            snapshot = live_sources.collect_snapshot()
        self.assertEqual(snapshot["sources"], {
            "kubernetes": "healthy", "argocd": "healthy", "workloads": "healthy", "prometheus": "healthy",
        })
        self.assertEqual(snapshot["nodes"], nodes)
        self.assertEqual(snapshot["metrics"], {"cpu_cores": 0.25})

    def test_snapshot_cache_reuses_recent_reads_and_returns_independent_copies(self):
        nodes = [{"name": "worker-a", "ready": True, "version": "v1.34.13"}]
        with mock.patch.dict(os.environ, {"DASHBOARD_CACHE_SECONDS": "30"}, clear=True), \
             mock.patch.object(live_sources, "_collect_kubernetes", return_value=(nodes, "healthy")) as kube, \
             mock.patch.object(live_sources, "_collect_argocd", return_value=([], "degraded")), \
             mock.patch.object(live_sources, "_collect_workloads", return_value=([], [], "healthy")), \
             mock.patch.object(live_sources, "_collect_prometheus", return_value={"cpu_cores": 0.2}):
            first = live_sources.collect_snapshot()
            first["nodes"][0]["name"] = "mutated"
            second = live_sources.collect_snapshot()

        self.assertEqual(second["nodes"][0]["name"], "worker-a")
        self.assertEqual(kube.call_count, 1)

    def test_snapshot_cache_expires_and_refreshes(self):
        nodes = [{"name": "worker-a", "ready": True, "version": None}]
        with mock.patch.dict(os.environ, {"DASHBOARD_CACHE_SECONDS": "30"}, clear=True), \
             mock.patch("app.live_sources._monotonic", side_effect=[10, 41]), \
             mock.patch.object(live_sources, "_collect_kubernetes", return_value=(nodes, "healthy")) as kube, \
             mock.patch.object(live_sources, "_collect_argocd", return_value=([], "degraded")), \
             mock.patch.object(live_sources, "_collect_workloads", return_value=([], [], "healthy")), \
             mock.patch.object(live_sources, "_collect_prometheus", return_value={}):
            live_sources.collect_snapshot()
            live_sources.collect_snapshot()

        self.assertEqual(kube.call_count, 2)


if __name__ == "__main__":
    unittest.main()
