import gzip
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock
from wsgiref.util import setup_testing_defaults

from app import service, study_api
from tests.library_fakes import EDITOR_AUTH, VISITOR_AUTH, LibraryCase

GIT_ROWS = [["What is git rebase?", "advanced", ["Acme"], 0], ["What is a commit?", "beginner", [], 0]]
GIT_ANSWERS = [{"html": "<p>Replays commits.</p>", "mmd": "graph TD; A-->B"}, {"html": "<p>A snapshot.</p>"}]
LINUX_ROWS = [["What is a process?", "beginner", [], 0]]
LINUX_ANSWERS = [{"html": "<p>A running program.</p>"}]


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


class StudyApiTest(LibraryCase):
    def setUp(self):
        super().setUp()
        study_api.reset_state()
        self.addCleanup(study_api.reset_state)
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        for kind, data in (("books", {"git": GIT_ROWS, "linux": LINUX_ROWS}), ("answers", {"git": GIT_ANSWERS, "linux": LINUX_ANSWERS})):
            (self.root / kind).mkdir()
            for slug, value in data.items():
                (self.root / kind / f"{slug}.json").write_text(json.dumps(value) + "\n")
        patch = mock.patch.dict("os.environ", {"STUDY_DATA_DIR": folder.name})
        patch.start()
        self.addCleanup(patch.stop)

    def test_a_signed_in_visitor_reads_a_books_rows_and_answers(self):
        status, headers, body = call("GET", "/api/study/books/git", VISITOR_AUTH)
        self.assertEqual((status, json.loads(body)), ("200 OK", GIT_ROWS))
        self.assertEqual(headers["Content-Type"], "application/json; charset=utf-8")
        status, _, body = call("GET", "/api/study/answers/git", VISITOR_AUTH)
        self.assertEqual((status, json.loads(body)), ("200 OK", GIT_ANSWERS))
        self.assertIn(("any_user", True), [pair for call_ in self.authorize.call_args_list for pair in call_.kwargs.items()])

    def test_an_editor_is_a_visitor_like_any_other(self):
        self.assertEqual(call("GET", "/api/study/books/linux", EDITOR_AUTH)[0], "200 OK")

    def test_every_books_rows_come_in_one_answer(self):
        status, _, body = call("GET", "/api/study/books", VISITOR_AUTH)
        self.assertEqual((status, json.loads(body)), ("200 OK", {"git": GIT_ROWS, "linux": LINUX_ROWS}))

    def test_nothing_is_answered_without_a_valid_sign_in_not_even_whether_a_book_exists(self):
        paths = ("/api/study/books", "/api/study/books/git", "/api/study/answers/git", "/api/study/books/nothing", "/api/study/answers/..%2f..",
                 "/api/study/other", "/api/study")
        for headers, status in (({}, "401 Unauthorized"), ({"Authorization": "Bearer bad"}, "401 Unauthorized"),
                                ({"Authorization": "Bearer busy"}, "429 Too Many Requests"), ({"Authorization": "Bearer down"}, "503 Service Unavailable")):
            for path in paths:
                for method in ("GET", "HEAD"):
                    result = call(method, path, headers)
                    self.assertEqual(result[0], status, (method, path, headers))
                    self.assertNotIn(b"rebase", result[2])
                    self.assertNotIn(b"Replays", result[2])

    def test_a_name_that_is_not_a_book_is_not_found_and_is_never_made_into_a_path(self):
        for path in ("/api/study/books/nothing", "/api/study/answers/nothing", "/api/study/books/..", "/api/study/books/../answers/git",
                     "/api/study/books/git/extra", "/api/study/books/Git", "/api/study/books/git.json", "/api/study/books/%2e%2e%2fanswers%2fgit",
                     "/api/study/books/" + "a" * 60, "/api/study/nothing/git", "/api/study/books/-git"):
            status, _, body = call("GET", path, VISITOR_AUTH)
            self.assertEqual(status, "404 Not Found", path)
            self.assertNotIn(b"Replays", body)

    def test_only_reading_is_allowed(self):
        for method in ("POST", "PUT", "PATCH", "DELETE"):
            status, headers, _ = call(method, "/api/study/books/git", VISITOR_AUTH)
            self.assertEqual(status, "405 Method Not Allowed", method)
            self.assertEqual(headers["Allow"], "GET, HEAD")

    def test_head_answers_the_headers_and_no_body(self):
        status, headers, body = call("HEAD", "/api/study/answers/git", VISITOR_AUTH)
        self.assertEqual((status, body), ("200 OK", b""))
        self.assertGreater(int(headers["Content-Length"]), 10)

    def test_it_is_kept_by_the_browser_only_for_that_person_and_is_checked_again_each_time(self):
        _, headers, _ = call("GET", "/api/study/answers/git", VISITOR_AUTH)
        self.assertEqual(headers["Cache-Control"], "private, no-cache")
        self.assertEqual(headers["Vary"], "Authorization, Accept-Encoding")
        self.assertEqual(headers["X-Content-Type-Options"], "nosniff")
        status, again, body = call("GET", "/api/study/answers/git", {**VISITOR_AUTH, "If-None-Match": headers["ETag"]})
        self.assertEqual((status, body, again["ETag"]), ("304 Not Modified", b"", headers["ETag"]))
        # A stale tag sends the data again, and a 304 is never a way to learn anything without a sign-in.
        self.assertEqual(call("GET", "/api/study/answers/git", {**VISITOR_AUTH, "If-None-Match": '"old"'})[0], "200 OK")
        self.assertEqual(call("GET", "/api/study/answers/git", {"If-None-Match": headers["ETag"]})[0], "401 Unauthorized")

    def test_it_is_sent_compressed_to_a_browser_that_accepts_that(self):
        _, headers, body = call("GET", "/api/study/answers/git", {**VISITOR_AUTH, "Accept-Encoding": "gzip, br"})
        self.assertEqual(headers["Content-Encoding"], "gzip")
        self.assertEqual(json.loads(gzip.decompress(body)), GIT_ANSWERS)
        self.assertEqual(int(headers["Content-Length"]), len(body))
        _, plain, raw = call("GET", "/api/study/answers/git", VISITOR_AUTH)
        self.assertNotIn("Content-Encoding", plain)
        self.assertEqual(json.loads(raw), GIT_ANSWERS)

    def test_a_missing_data_folder_is_a_failure_of_the_service_not_a_page_of_nothing(self):
        with mock.patch.dict("os.environ", {"STUDY_DATA_DIR": str(self.root / "nowhere")}):
            study_api.reset_state()
            self.assertEqual(call("GET", "/api/study/books", VISITOR_AUTH)[0], "503 Service Unavailable")
            self.assertEqual(call("GET", "/api/study/books/git", VISITOR_AUTH)[0], "404 Not Found")

    def test_a_file_that_cannot_be_read_is_unavailable(self):
        with mock.patch.object(Path, "read_bytes", side_effect=OSError("disk")):
            self.assertEqual(call("GET", "/api/study/books/git", VISITOR_AUTH)[0], "503 Service Unavailable")

    def test_the_library_calls_are_not_taken_over(self):
        self.seed()
        self.assertEqual(call("GET", "/api/library/shelf", VISITOR_AUTH)[0], "200 OK")
        self.assertEqual(call("GET", "/api/library/shelf")[0], "401 Unauthorized")


if __name__ == "__main__":
    unittest.main()
