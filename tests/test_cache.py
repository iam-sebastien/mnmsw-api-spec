"""What a browser may keep of each kind of response, and that it is only ever told to keep a file for good when the file's name
carries the build's hash. Needs the built bundle, like the tests of the page shell."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock
from wsgiref.util import setup_testing_defaults

from app import main

IMMUTABLE = "public, max-age=31536000, immutable"


def temporary_assets(testcase):
    """A static folder of its own with a book, a picture and a mark in it, for the length of one test. The real books are other
    authors' work and are not in git, so a fresh checkout has none of them and these tests must not need them."""
    folder = tempfile.TemporaryDirectory()
    testcase.addCleanup(folder.cleanup)
    assets = Path(folder.name) / "assets"
    assets.mkdir()
    (assets / "book-test.pdf").write_bytes(b"%PDF-1.4\n" + bytes(range(256)) * 8)
    (assets / "book-test.jpg").write_bytes(b"\xff\xd8\xff" + bytes(2000))
    (assets / "mark.svg").write_text("<svg xmlns='http://www.w3.org/2000/svg'/>")
    patcher = mock.patch.object(main, "_STATIC_DIR", Path(folder.name))
    patcher.start()
    testcase.addCleanup(patcher.stop)


def request(path, headers=None, method="GET", accept="text/html"):
    """One request through the WSGI app: (status, headers as a dict, body bytes). `headers` are HTTP_* environ entries."""
    environ = {"REQUEST_METHOD": method, "PATH_INFO": path, "QUERY_STRING": ""}
    if accept:
        environ["HTTP_ACCEPT"] = accept
    environ.update(headers or {})
    setup_testing_defaults(environ)
    captured = {}

    def start_response(status, response_headers):
        captured["status"] = status
        captured["headers"] = dict(response_headers)

    body = b"".join(main.app(environ, start_response))
    return captured["status"], captured["headers"], body


def built_files():
    return sorted(p for p in main._UI_DIR.rglob("*") if p.is_file())


class SecurityHeadersStay:
    def assert_secure(self, headers, where):
        for name, value in main.SECURITY_HEADERS:
            self.assertEqual(headers.get(name), value, f"{name} on {where}")


class HashedFilesAreKeptForAYear(unittest.TestCase, SecurityHeadersStay):
    def test_a_bundle_file_named_by_its_hash_is_immutable_and_a_repeat_is_a_304(self):
        scripts = sorted((main._UI_DIR / "assets").glob("index-*.js"))
        self.assertTrue(scripts, "build the React bundle before running the Python suite")
        route = "/ui/assets/" + scripts[0].name
        status, headers, body = request(route, accept="*/*")
        self.assertEqual(status, "200 OK")
        self.assertEqual(headers["Cache-Control"], IMMUTABLE)
        self.assertTrue(headers["ETag"].startswith('W/"'))
        self.assert_secure(headers, route)
        status, again, empty = request(route, {"HTTP_IF_NONE_MATCH": headers["ETag"]}, accept="*/*")
        self.assertEqual((status, empty), ("304 Not Modified", b""))
        self.assertEqual(again["Cache-Control"], IMMUTABLE)
        self.assert_secure(again, route + " (304)")

    def test_every_file_of_the_build_in_assets_is_immutable_and_nothing_else_is(self):
        listed = set(json.loads((main._UI_DIR / "hashed-assets.json").read_text()))
        files = built_files()
        self.assertTrue(files)
        for path in files:
            relative = path.relative_to(main._UI_DIR).as_posix()
            status, headers, _ = request("/ui/" + relative, accept="*/*")
            if status != "200 OK":  # a file type the server does not serve is a 404 and is kept by nobody
                self.assertEqual(headers["Cache-Control"], "no-store", relative)
                continue
            if relative in listed:
                self.assertEqual(headers["Cache-Control"], IMMUTABLE, relative)
            else:
                self.assertNotIn("immutable", headers["Cache-Control"], relative)
                self.assertEqual(headers["Cache-Control"], "no-cache", relative)

    def test_the_list_is_the_build_s_own_assets_and_each_name_ends_in_its_hash(self):
        listed = json.loads((main._UI_DIR / "hashed-assets.json").read_text())
        on_disk = sorted("assets/" + p.name for p in (main._UI_DIR / "assets").iterdir())
        self.assertEqual(sorted(listed), on_disk)
        for name in listed:
            self.assertTrue(main._HASHED_NAME.fullmatch(name.split("/", 1)[1]), name)


class OnlyAFileThatCarriesTheHashIsImmutable(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.ui = Path(self.tmp.name) / "ui"
        (self.ui / "assets" / "nested").mkdir(parents=True)
        for name in ("assets/app-AbCd1234.js", "assets/logo.svg", "assets/my-logofile.svg", "assets/other-ZyXw9876.js",
                     "assets/nested/deep-AbCd1234.js", "favicon.svg", "top-AbCd1234.js"):
            (self.ui / name).write_text("x" * 20)
        patcher = mock.patch.object(main, "_UI_DIR", self.ui)
        patcher.start()
        self.addCleanup(patcher.stop)

    def write_list(self, names):
        (self.ui / "hashed-assets.json").write_text(json.dumps(names))

    def cache_of(self, relative):
        status, headers, _ = request("/ui/" + relative, accept="*/*")
        self.assertEqual(status, "200 OK", relative)
        return headers["Cache-Control"]

    def test_a_file_the_build_lists_with_a_hash_in_its_name_is_immutable(self):
        self.write_list(["assets/app-AbCd1234.js"])
        self.assertEqual(self.cache_of("assets/app-AbCd1234.js"), IMMUTABLE)

    def test_a_name_that_looks_hashed_but_is_not_on_the_list_is_not(self):
        self.write_list(["assets/app-AbCd1234.js"])
        self.assertEqual(self.cache_of("assets/other-ZyXw9876.js"), "no-cache")

    def test_an_unhashed_name_is_never_immutable_even_if_it_is_on_the_list(self):
        self.write_list(["assets/logo.svg", "assets/my-logofile.svg", "favicon.svg"])
        for relative in ("assets/logo.svg", "favicon.svg"):
            self.assertEqual(self.cache_of(relative), "no-cache", relative)
        # eight letters after a dash, yet no hash: the list does not have it, and with it on the list the name would still pass, which is why the list is the build's and never hand-written
        self.write_list([])
        self.assertEqual(self.cache_of("assets/my-logofile.svg"), "no-cache")

    def test_only_a_file_directly_in_assets_counts(self):
        self.write_list(["assets/nested/deep-AbCd1234.js", "top-AbCd1234.js"])
        self.assertEqual(self.cache_of("assets/nested/deep-AbCd1234.js"), "no-cache")
        self.assertEqual(self.cache_of("top-AbCd1234.js"), "no-cache")

    def test_with_no_list_nothing_is_immutable(self):
        self.assertFalse((self.ui / "hashed-assets.json").exists())
        self.assertEqual(self.cache_of("assets/app-AbCd1234.js"), "no-cache")
        (self.ui / "hashed-assets.json").write_text("not json")
        self.assertEqual(self.cache_of("assets/app-AbCd1234.js"), "no-cache")

    def test_a_changed_file_is_a_new_validator_so_an_old_304_is_not_given(self):
        self.write_list([])
        status, headers, _ = request("/ui/favicon.svg", accept="*/*")
        (self.ui / "favicon.svg").write_text("y" * 30)
        status, _, body = request("/ui/favicon.svg", {"HTTP_IF_NONE_MATCH": headers["ETag"]}, accept="*/*")
        self.assertEqual(status, "200 OK")
        self.assertTrue(body)


class PagesAreCheckedEachTime(unittest.TestCase, SecurityHeadersStay):
    def test_a_page_is_no_cache_with_an_etag_and_a_repeat_visit_is_a_304(self):
        for route, accept in (("/about", "text/html"), ("/hiring", "text/html"), ("/study/linux", "text/html"), ("/", "text/html")):
            status, headers, body = request(route, accept=accept)
            self.assertEqual(status, "200 OK", route)
            self.assertEqual(headers["Cache-Control"], "no-cache", route)
            self.assertTrue(body, route)
            self.assert_secure(headers, route)
            status, again, empty = request(route, {"HTTP_IF_NONE_MATCH": headers["ETag"]}, accept=accept)
            self.assertEqual((status, empty), ("304 Not Modified", b""), route)
            self.assertEqual(again["ETag"], headers["ETag"], route)
            self.assertEqual(again["Cache-Control"], "no-cache", route)
            self.assert_secure(again, route + " (304)")

    def test_a_stale_validator_gets_the_page_again_and_a_star_or_a_list_is_understood(self):
        _, headers, _ = request("/about")
        self.assertEqual(request("/about", {"HTTP_IF_NONE_MATCH": 'W/"0000"'})[0], "200 OK")
        self.assertEqual(request("/about", {"HTTP_IF_NONE_MATCH": "*"})[0], "304 Not Modified")
        listed = 'W/"0000", ' + headers["ETag"]
        self.assertEqual(request("/about", {"HTTP_IF_NONE_MATCH": listed})[0], "304 Not Modified")
        self.assertEqual(request("/about", {"HTTP_IF_NONE_MATCH": headers["ETag"].removeprefix("W/")})[0], "304 Not Modified")

    def test_the_validator_follows_what_is_sent_so_two_routes_do_not_share_one(self):
        etags = {route: request(route)[1]["ETag"] for route in ("/about", "/skills", "/study/linux")}
        self.assertEqual(len(set(etags.values())), len(etags))
        # a request for one page with the validator of another gets the page, not a 304
        self.assertEqual(request("/skills", {"HTTP_IF_NONE_MATCH": etags["/about"]})[0], "200 OK")

    def test_a_head_request_gets_the_same_headers_and_no_body(self):
        _, headers, _ = request("/about")
        status, head, body = request("/about", method="HEAD")
        self.assertEqual((status, body), ("200 OK", b""))
        self.assertEqual((head["Cache-Control"], head["ETag"]), ("no-cache", headers["ETag"]))


class OtherFilesAreCheckedEachTime(unittest.TestCase, SecurityHeadersStay):
    def test_the_favicon_and_the_tables_of_the_build_are_no_cache_never_immutable(self):
        for route in ("/ui/favicon.svg", "/ui/route-meta.json", "/ui/hashed-assets.json"):
            status, headers, _ = request(route, accept="*/*")
            self.assertEqual(status, "200 OK", route)
            self.assertEqual(headers["Cache-Control"], "no-cache", route)
            self.assertTrue(headers["ETag"], route)
            self.assertEqual(request(route, {"HTTP_IF_NONE_MATCH": headers["ETag"]}, accept="*/*")[0], "304 Not Modified", route)

    def test_a_book_or_a_picture_is_no_cache_with_an_etag_and_unchanged_costs_a_304(self):
        temporary_assets(self)
        for name in ("book-test.jpg", "book-test.pdf", "mark.svg"):
            route = "/assets/" + name
            status, headers, _ = request(route, accept="*/*")
            self.assertEqual(status, "200 OK", route)
            self.assertEqual(headers["Cache-Control"], "no-cache", route)
            self.assert_secure({k: v for k, v in headers.items()}, route) if not name.endswith(".pdf") else None
            status, again, empty = request(route, {"HTTP_IF_NONE_MATCH": headers["ETag"]}, accept="*/*")
            self.assertEqual((status, empty), ("304 Not Modified", b""), route)
            self.assertEqual(again["Cache-Control"], "no-cache", route)

    def test_a_piece_of_a_book_carries_the_same_rule_and_validator(self):
        temporary_assets(self)
        pdf = "book-test.pdf"
        _, whole, _ = request("/assets/" + pdf, accept="*/*", method="HEAD")
        status, headers, body = request("/assets/" + pdf, {"HTTP_RANGE": "bytes=0-99"}, accept="*/*")
        self.assertEqual(status, "206 Partial Content")
        self.assertEqual(len(body), 100)
        self.assertEqual((headers["Cache-Control"], headers["ETag"]), ("no-cache", whole["ETag"]))

    def test_a_compressed_and_a_plain_copy_of_a_text_file_share_one_validator_and_both_vary(self):
        route = "/ui/route-meta.json"
        plain = request(route, accept="*/*")[1]
        packed = request(route, {"HTTP_ACCEPT_ENCODING": "gzip"}, accept="*/*")[1]
        self.assertEqual(plain["ETag"], packed["ETag"])
        self.assertEqual(packed["Vary"], "Accept-Encoding")
        _, again, _ = request(route, {"HTTP_IF_NONE_MATCH": plain["ETag"], "HTTP_ACCEPT_ENCODING": "gzip"}, accept="*/*")
        self.assertEqual(again["Vary"], "Accept-Encoding")


class TrailingSlash(unittest.TestCase, SecurityHeadersStay):
    def test_a_known_page_with_a_slash_moves_to_the_page_by_a_relative_permanent_redirect(self):
        for route in ("/about", "/hiring", "/study/linux", "/study/linux/book", "/books/complete-notes", "/skills"):
            for slashed in (route + "/", route + "//"):
                status, headers, body = request(slashed, accept="text/html")
                self.assertEqual(status, "301 Moved Permanently", slashed)
                self.assertEqual(headers["Location"], route, slashed)
                self.assertEqual(json.loads(body), {"moved": route})
                self.assertEqual(headers["Cache-Control"], "no-cache")
                self.assert_secure(headers, slashed)
                # The place it moves to is the page itself.
                self.assertEqual(request(headers["Location"], accept="text/html")[0], "200 OK")

    def test_the_location_is_a_path_alone_never_an_address_and_a_reader_s_query_is_kept(self):
        status, headers, _ = request("/study/linux/book/", accept="text/html")
        self.assertEqual(headers["Location"], "/study/linux/book")
        environ_query = {"QUERY_STRING": "q=1&page=2"}
        _, headers, _ = request("/study/linux/book/", environ_query, accept="text/html")
        self.assertEqual(headers["Location"], "/study/linux/book?q=1&page=2")
        for route in main._SPA_ROUTES:
            _, headers, _ = request(route + "/", accept="text/html")
            location = headers["Location"]
            self.assertTrue(location.startswith("/") and not location.startswith("//"), location)
            self.assertNotRegex(location, r"[:\\\r\n]|^//|://", location)
            self.assertIn(location, main._PAGE_ROUTES)

    def test_a_query_that_could_end_the_header_line_is_dropped_not_sent(self):
        for query in ("x=1\r\nSet-Cookie: a=b", "x=<script>", "x= y", "x=\u00e9"):
            status, headers, _ = request("/about/", {"QUERY_STRING": query}, accept="text/html")
            self.assertEqual(status, "301 Moved Permanently")
            self.assertEqual(headers["Location"], "/about")
            self.assertNotIn("Set-Cookie", headers)

    def test_a_head_request_gets_the_redirect_without_a_body(self):
        status, headers, body = request("/about/", method="HEAD", accept="text/html")
        self.assertEqual((status, headers["Location"], body), ("301 Moved Permanently", "/about", b""))

    def test_nothing_else_with_a_slash_is_redirected(self):
        for path in ("/nothing-here/", "/study/not-a-book/", "/books/not-a-book/", "/walkthrough/", "/healthz/", "/metrics/",
                     "/api/greet/", "/api/version/", "/api/config/", "/ui/", "/assets/", "//", "//about/", "/about/x/",
                     "//evil.example/", "/about//evil.example"):
            status, headers, _ = request(path, accept="text/html")
            self.assertIn(status, ("404 Not Found",), path)
            self.assertNotIn("Location", headers, path)
            self.assertEqual(headers["Cache-Control"], "no-store", path)

    def test_the_root_is_not_redirected_and_a_post_is_still_refused(self):
        self.assertEqual(request("/", accept="text/html")[0], "200 OK")
        self.assertEqual(request("/about/", method="POST", accept="text/html")[0], "405 Method Not Allowed")


class AnswersAreNeverKept(unittest.TestCase, SecurityHeadersStay):
    def test_the_api_the_probes_the_metrics_and_every_error_say_no_store(self):
        cases = [request("/api/greet", accept=""), request("/api/version", accept=""), request("/api/config", accept=""),
                 request("/api/public/status", accept=""), request("/healthz", accept=""), request("/metrics", accept=""),
                 request("/", accept="application/json"), request("/nope", accept=""), request("/nothing-here/", accept=""),
                 request("/walkthrough", accept=""), request("/api/greet", method="POST", accept=""),
                 request("/ui/../../app/main.py", accept=""), request("/assets/nope.pdf", accept="")]
        for status, headers, _ in cases:
            self.assertEqual(headers["Cache-Control"], "no-store", status)
            self.assertNotIn("ETag", headers)
            self.assert_secure(headers, status)

    def test_an_unsatisfiable_range_says_no_store_too(self):
        temporary_assets(self)
        pdf = "book-test.pdf"
        status, headers, _ = request("/assets/" + pdf, {"HTTP_RANGE": "bytes=999999999999-"}, accept="*/*")
        self.assertEqual(status, "416 Range Not Satisfiable")
        self.assertEqual(headers["Cache-Control"], "no-store")


if __name__ == "__main__":
    unittest.main()
