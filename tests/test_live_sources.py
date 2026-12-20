import os
import unittest
from unittest import mock

from app import live_sources


class LiveSourceParsingTest(unittest.TestCase):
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

    def test_argo_applications_exclude_repository_and_internal_destination_details(self):
        result = live_sources.parse_applications({
            "items": [{
                "metadata": {"name": "portfolio", "namespace": "gitops-system"},
                "spec": {"source": {"repoURL": "https://internal.example/repo"},
                         "destination": {"namespace": "app-dev"}},
                "status": {"health": {"status": "Healthy"},
                           "sync": {"status": "Synced", "revision": "abc123"}},
            }],
        })

        self.assertEqual(result, [{
            "name": "portfolio",
            "namespace": "app-dev",
            "health": "Healthy",
            "sync": "Synced",
            "revision": "abc123",
        }])
        self.assertNotIn("internal.example", repr(result))

    def test_unconfigured_integrations_report_unavailable_without_sample_data(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            snapshot = live_sources.collect_snapshot()

        self.assertEqual(snapshot["nodes"], [])
        self.assertEqual(snapshot["applications"], [])
        self.assertEqual(snapshot["metrics"], {})
        self.assertEqual(snapshot["sources"]["kubernetes"], "unavailable")
        self.assertEqual(snapshot["sources"]["argocd"], "unavailable")
        self.assertEqual(snapshot["sources"]["prometheus"], "unavailable")
        self.assertTrue(snapshot["checked_at"])


if __name__ == "__main__":
    unittest.main()
