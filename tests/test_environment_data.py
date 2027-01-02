"""The addresses of the Explore environment services are a file the library service sends to a signed-in visitor (app/environment_api.py in
that service), not part of the page: the page code names the services and what each shows, and the file holds where each one is."""
import json
import re
import unittest
from pathlib import Path

from tests.test_app import call

ROOT = Path(__file__).resolve().parent.parent
FILE = ROOT / "app" / "environment_data" / "services.json"
ARCHITECTURE = (ROOT / "web" / "src" / "content" / "architecture.ts").read_text()
CARDS = re.search(r"export const SERVICE_CARDS = \[(.*?)\] as const;", ARCHITECTURE, re.S).group(1)
CARD_IDS = re.findall(r'\{ id: "([a-z0-9-]+)"', CARDS)


class EnvironmentDataTests(unittest.TestCase):
    def test_there_is_an_address_for_each_service_the_page_names_and_for_no_other(self):
        self.assertEqual(CARD_IDS, ["argocd", "jenkins", "grafana", "homepage"])
        services = json.loads(FILE.read_text())
        self.assertEqual([service["id"] for service in services], CARD_IDS)
        for service in services:
            self.assertEqual(set(service), {"id", "href"})
            self.assertEqual(service["href"], f"https://{service['id']}.lab.internal/")

    def test_the_page_code_carries_no_address_of_a_service(self):
        self.assertNotIn("href", CARDS)
        self.assertNotIn("lab.internal", CARDS)
        # The one place the page code may name a lab host is the sign-in issuer its own sign-in code accepts.
        named = sorted(
            path.relative_to(ROOT / "web" / "src").as_posix()
            for path in (ROOT / "web" / "src").rglob("*")
            if path.suffix in (".ts", ".tsx") and ".test." not in path.name and "lab.internal" in path.read_text()
        )
        self.assertEqual(named, ["auth/config.ts"])

    def test_the_data_folder_is_not_served_as_a_static_file(self):
        for path in ("/static/environment_data/services.json", "/environment_data/services.json", "/app/environment_data/services.json"):
            status, _, body = call(path)
            self.assertNotEqual(status, "200 OK", path)
            self.assertNotIn("argocd", body if isinstance(body, str) else body.decode("utf-8", "replace"), path)


if __name__ == "__main__":
    unittest.main()
