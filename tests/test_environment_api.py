import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock
from wsgiref.util import setup_testing_defaults

from app import environment_api, service
from tests.library_fakes import EDITOR_AUTH, VISITOR_AUTH, LibraryCase

SERVICES = [{"id": "argocd", "href": "https://argocd.example.invalid/"}, {"id": "jenkins", "href": "https://jenkins.example.invalid/"}]


def call(method, path, headers=None):
    environ = {"REQUEST_METHOD": method, "PATH_INFO": path, "QUERY_STRING": "", "wsgi.input": io.BytesIO(b"")}
    for name, value in (headers or {}).items():
        environ["HTTP_" + name.upper().replace("-", "_")] = value
    setup_testing_defaults(environ)
    captured = {}

    def start_response(status, response_headers):
        captured["status"], captured["headers"] = status, dict(response_headers)

    body = b"".join(service.app(environ, start_response))
    return captured["status"], captured["headers"], body


class EnvironmentApiTest(LibraryCase):
    def setUp(self):
        super().setUp()
        environment_api.reset_state()
        self.addCleanup(environment_api.reset_state)
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.file = Path(folder.name) / "services.json"
        self.write(SERVICES)
        patch = mock.patch.dict("os.environ", {"ENVIRONMENT_DATA_DIR": folder.name})
        patch.start()
        self.addCleanup(patch.stop)

    def write(self, value):
        self.file.write_text(value if isinstance(value, str) else json.dumps(value) + "\n")
        environment_api.reset_state()

    def test_a_signed_in_visitor_reads_the_services(self):
        status, headers, body = call("GET", "/api/environment/services", VISITOR_AUTH)
        self.assertEqual((status, json.loads(body)), ("200 OK", SERVICES))
        self.assertEqual(headers["Content-Type"], "application/json; charset=utf-8")
        self.assertIn(("any_user", True), [pair for call_ in self.authorize.call_args_list for pair in call_.kwargs.items()])

    def test_an_editor_is_a_visitor_like_any_other_and_a_trailing_slash_is_the_same_address(self):
        self.assertEqual(call("GET", "/api/environment/services", EDITOR_AUTH)[0], "200 OK")
        self.assertEqual(call("GET", "/api/environment/services/", VISITOR_AUTH)[0], "200 OK")

    def test_nothing_is_answered_without_a_valid_sign_in_not_even_whether_the_path_exists(self):
        for headers, status in (({}, "401 Unauthorized"), ({"Authorization": "Bearer bad"}, "401 Unauthorized"),
                                ({"Authorization": "Bearer busy"}, "429 Too Many Requests"), ({"Authorization": "Bearer down"}, "503 Service Unavailable")):
            for path in ("/api/environment/services", "/api/environment/nothing", "/api/environment", "/api/environment/services/extra"):
                for method in ("GET", "HEAD"):
                    result = call(method, path, headers)
                    self.assertEqual(result[0], status, (method, path, headers))
                    self.assertNotIn(b"example.invalid", result[2])

    def test_any_other_path_is_not_found(self):
        for path in ("/api/environment", "/api/environment/nothing", "/api/environment/services/extra", "/api/environment/..", "/api/environment/Services",
                     "/api/environment/services.json"):
            self.assertEqual(call("GET", path, VISITOR_AUTH)[0], "404 Not Found", path)

    def test_only_reading_is_allowed(self):
        for method in ("POST", "PUT", "PATCH", "DELETE"):
            status, headers, _ = call(method, "/api/environment/services", VISITOR_AUTH)
            self.assertEqual(status, "405 Method Not Allowed", method)
            self.assertEqual(headers["Allow"], "GET, HEAD")

    def test_head_answers_the_headers_and_no_body(self):
        status, headers, body = call("HEAD", "/api/environment/services", VISITOR_AUTH)
        self.assertEqual((status, body), ("200 OK", b""))
        self.assertGreater(int(headers["Content-Length"]), 10)

    def test_it_is_kept_by_the_browser_only_for_that_person_and_is_checked_again_each_time(self):
        _, headers, _ = call("GET", "/api/environment/services", VISITOR_AUTH)
        self.assertEqual(headers["Cache-Control"], "private, no-cache")
        self.assertEqual(headers["Vary"], "Authorization")
        self.assertEqual(headers["X-Content-Type-Options"], "nosniff")
        status, again, body = call("GET", "/api/environment/services", {**VISITOR_AUTH, "If-None-Match": headers["ETag"]})
        self.assertEqual((status, body, again["ETag"]), ("304 Not Modified", b"", headers["ETag"]))
        self.assertEqual(call("GET", "/api/environment/services", {**VISITOR_AUTH, "If-None-Match": '"old"'})[0], "200 OK")
        # A 304 is never a way to learn anything without a sign-in.
        self.assertEqual(call("GET", "/api/environment/services", {"If-None-Match": headers["ETag"]})[0], "401 Unauthorized")

    def test_a_missing_or_unreadable_file_is_a_failure_of_the_service_not_a_page_of_nothing(self):
        self.file.unlink()
        environment_api.reset_state()
        self.assertEqual(call("GET", "/api/environment/services", VISITOR_AUTH)[0], "503 Service Unavailable")

    def test_a_file_that_is_not_a_clean_list_of_https_services_is_not_served_at_all(self):
        bad = ["not json", "{}", "[]", '"text"', json.dumps([{"id": "a"}]), json.dumps([{"id": "a", "href": "https://a.example.invalid/", "x": 1}]),
               json.dumps([{"id": "A", "href": "https://a.example.invalid/"}]), json.dumps([{"id": "../a", "href": "https://a.example.invalid/"}]),
               json.dumps([{"id": "a", "href": "http://a.example.invalid/"}]), json.dumps([{"id": "a", "href": "javascript:alert(1)"}]),
               json.dumps([{"id": "a", "href": "https://user:pw@a.example.invalid/"}]), json.dumps([{"id": "a", "href": "https:///path"}]),
               json.dumps([{"id": "a", "href": 7}]), json.dumps([{"id": 1, "href": "https://a.example.invalid/"}]),
               json.dumps([{"id": "a", "href": "https://a.example.invalid/"}, {"id": "a", "href": "https://b.example.invalid/"}])]
        for text in bad:
            self.write(text)
            self.assertEqual(call("GET", "/api/environment/services", VISITOR_AUTH)[0], "503 Service Unavailable", text)

    def test_the_library_and_the_study_calls_are_not_taken_over(self):
        self.seed()
        self.assertEqual(call("GET", "/api/library/shelf", VISITOR_AUTH)[0], "200 OK")
        self.assertEqual(call("GET", "/api/library/shelf")[0], "401 Unauthorized")


if __name__ == "__main__":
    unittest.main()
