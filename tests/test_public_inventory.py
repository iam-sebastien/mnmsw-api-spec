import unittest

from app.public_inventory import MAX_APPLICATIONS, public_applications


class PublicInventoryTest(unittest.TestCase):
    def test_keeps_only_the_allowed_fields_of_valid_entries_sorted_by_name(self):
        result = public_applications([
            {"name": "vault", "project": "platform", "namespace": "vault", "sync": "Synced", "health": "Healthy",
             "auto": True, "repo": "https://internal.example/repo", "dest_server": "https://kubernetes.default.svc",
             "revision": "abc123"},
            {"name": "argocd-config", "project": "platform", "namespace": "gitops-system", "sync": "OutOfSync",
             "health": "Degraded", "auto": False},
        ])

        self.assertEqual(result, [
            {"name": "argocd-config", "project": "platform", "namespace": "gitops-system", "sync": "OutOfSync",
             "health": "Degraded", "auto": False},
            {"name": "vault", "project": "platform", "namespace": "vault", "sync": "Synced", "health": "Healthy",
             "auto": True},
        ])

    def test_drops_names_that_are_not_kubernetes_names(self):
        names = ["host.example.internal", "Vault", "-lead", "trail-", "a" * 64, "", None, 7, ["vault"], "ok-name"]
        result = public_applications([{"name": name, "sync": "Synced", "health": "Healthy"} for name in names])

        self.assertEqual([entry["name"] for entry in result], ["ok-name"])

    def test_unknown_states_namespaces_and_flags_become_neutral_values(self):
        [entry] = public_applications([{
            "name": "app", "project": "Not A Name", "namespace": "ns.example.com", "sync": ["Synced"],
            "health": "<b>Healthy</b>", "auto": "true",
        }])

        self.assertEqual(entry, {"name": "app", "project": None, "namespace": None, "sync": "Unknown",
                                 "health": "Unknown", "auto": False})

    def test_rejects_non_lists_skips_non_objects_and_duplicates_and_caps_the_count(self):
        self.assertEqual(public_applications(None), [])
        self.assertEqual(public_applications({"name": "app"}), [])
        result = public_applications(["app", {"name": "app", "sync": "Synced"}, {"name": "app", "sync": "OutOfSync"}])
        self.assertEqual([(entry["name"], entry["sync"]) for entry in result], [("app", "Synced")])

        many = [{"name": "app-%d" % index} for index in range(MAX_APPLICATIONS + 50)]
        self.assertEqual(len(public_applications(many)), MAX_APPLICATIONS)


if __name__ == "__main__":
    unittest.main()
