"""The books library API, read side: routing, who sees which shelf, and how a book's file is served. Uses the in-memory store of
tests/library_fakes.py; who is an editor is the private API's own token check, patched there."""
import json
import unittest


from .library_fakes import (EDITOR_AUTH, PDF, PNG, VISITOR_AUTH, LibraryCase, as_json, book, call, shelf_json)


class RoutingTests(LibraryCase):
    def test_health_answers_without_touching_the_store(self):
        self.store.down = True
        self.assertEqual(as_json(call("GET", "/healthz"))[0], "200 OK")

    def test_unknown_paths_and_ids_are_not_found(self):
        for path in ("/", "/api/library", "/api/library/files/", "/api/library/files/Has-Capitals", "/api/library/files/../shelf.json"):
            self.assertEqual(call("GET", path)[0][:3], "404", path)
        for path in ("/api/library/books/Has Space", "/api/library/books/", "/api/library/books/../x"):
            self.assertEqual(call("DELETE", path, EDITOR_AUTH)[0][:3], "404", path)

    def test_a_wrong_method_says_which_are_allowed(self):
        for method, path, allow in (("POST", "/api/library/shelf", "GET, HEAD"), ("GET", "/api/library/books", "POST"),
                                    ("PUT", "/api/library/files/x", "GET, HEAD"), ("GET", "/api/library/books/x", "PATCH, DELETE")):
            status, headers, _ = call(method, path)
            self.assertEqual((status[:3], headers["Allow"]), ("405", allow), (method, path))

    def test_every_answer_carries_the_security_headers(self):
        self.seed()
        for result in (call("GET", "/api/library/shelf"), call("GET", "/nope"), call("GET", "/api/library/files/open-book", VISITOR_AUTH)):
            headers = result[1]
            self.assertEqual(headers["X-Content-Type-Options"], "nosniff")
            self.assertIn("default-src 'none'", headers["Content-Security-Policy"])
            self.assertEqual(headers["Cross-Origin-Resource-Policy"], "same-origin")
            self.assertEqual(headers["X-Frame-Options"], "DENY")


class ShelfTests(LibraryCase):
    def test_someone_signed_in_sees_the_public_books_and_no_empty_shelf(self):
        self.seed()
        status, headers, body = self.shelf()
        self.assertEqual((status, body["editor"], headers["Cache-Control"]), ("200 OK", False, "no-store"))
        self.assertEqual([shelf["name"] for shelf in body["shelves"]], ["Kubernetes"])
        self.assertEqual(body["shelves"][0]["books"], [{"id": "open-book", "title": "Open book", "kind": "pdf", "file": "/api/library/files/open-book",
                                                        "pages": 3, "bytes": len(PDF), "visibility": "public",
                                                        "added": "2027-01-02T00:00:00Z", "author": "An Author"}])

    def test_an_editor_sees_every_book_and_is_told_so(self):
        self.seed()
        _, _, body = self.shelf(EDITOR_AUTH)
        self.assertTrue(body["editor"])
        self.assertEqual([(s["name"], [b["id"] for b in s["books"]]) for s in body["shelves"]],
                         [("Kubernetes", ["open-book", "closed-book"]), ("Secrets", ["hidden"])])

    def test_the_answer_never_names_the_storage_key_or_hash(self):
        self.seed()
        text = json.dumps(self.shelf(EDITOR_AUTH)[2])
        for word in ("sha256", '"ext"'):
            self.assertNotIn(word, text)
        self.assertNotRegex(text, r"files/[a-z0-9-]+\.(pdf|png)")

    def test_someone_signed_in_who_is_not_an_editor_sees_only_the_public_books(self):
        self.seed()
        _, _, body = self.shelf({"Authorization": "Bearer visitor"})
        self.assertFalse(body["editor"])
        self.assertEqual([b["id"] for s in body["shelves"] for b in s["books"]], ["open-book"])

    def test_nothing_is_read_without_a_sign_in_not_the_shelf_and_not_a_file(self):
        self.seed()
        for path in ("/api/library/shelf", "/api/library/files/open-book", "/api/library/files/closed-book", "/api/library/files/nothing"):
            for method in ("GET", "HEAD"):
                status, headers, body = call(method, path)
                self.assertEqual(status[:3], "401", (method, path))
                self.assertNotIn(b"open-book", body)
                self.assertNotIn(b"%PDF", body)
        self.assertEqual(self.store.downloads, [])

    def test_a_token_that_is_not_valid_is_401_so_the_page_can_sign_in_again(self):
        self.seed()
        self.assertEqual(call("GET", "/api/library/shelf", {"Authorization": "Bearer bad"})[0][:3], "401")

    def test_identity_trouble_is_said_plainly(self):
        self.assertEqual(call("GET", "/api/library/shelf", {"Authorization": "Bearer busy"})[0][:3], "429")
        self.assertEqual(call("GET", "/api/library/shelf", {"Authorization": "Bearer down"})[0][:3], "503")

    def test_an_editor_is_looked_up_once_for_a_burst_of_requests(self):
        self.seed()
        for _ in range(5):
            self.shelf(EDITOR_AUTH)
        self.assertEqual(self.authorize.call_count, 1)

    def test_no_shelf_file_yet_is_an_empty_shelf(self):
        self.assertEqual(self.shelf()[2], {"editor": False, "shelves": []})

    def test_a_store_that_is_down_or_a_shelf_file_that_is_damaged_is_503_and_the_damaged_one_is_left_alone(self):
        self.store.down = True
        self.assertEqual(call("GET", "/api/library/shelf", VISITOR_AUTH)[0][:3], "503")
        self.store.down = False
        self.store.objects["shelf.json"] = b"{not json"
        self.assertEqual(call("GET", "/api/library/shelf", VISITOR_AUTH)[0][:3], "503")
        self.assertEqual(self.add()[0][:3], "503")
        self.assertEqual(self.store.objects["shelf.json"], b"{not json")
        self.assertFalse([key for key in self.store.objects if key.startswith("files/")])


class FileTests(LibraryCase):
    def test_a_public_book_comes_whole_with_its_type_and_length(self):
        self.seed()
        status, headers, body = call("GET", "/api/library/files/open-book", VISITOR_AUTH)
        self.assertEqual((status, body), ("200 OK", PDF))
        self.assertEqual((headers["Content-Type"], headers["Content-Length"], headers["Accept-Ranges"]), ("application/pdf", str(len(PDF)), "bytes"))
        self.assertEqual((headers["Cache-Control"], headers["Content-Disposition"]), ("private, no-cache", 'inline; filename="open-book.pdf"'))
        self.assertTrue(all(download.closed for download in self.store.downloads))

    def test_a_file_may_load_nothing_and_is_not_sandboxed_so_a_browser_can_show_its_pdf(self):
        self.seed()
        policy = call("GET", "/api/library/files/open-book", VISITOR_AUTH)[1]["Content-Security-Policy"]
        self.assertEqual(policy, "default-src 'none'; frame-ancestors 'none'")
        self.assertIn("sandbox", call("GET", "/api/library/shelf", VISITOR_AUTH)[1]["Content-Security-Policy"])

    def test_a_piece_of_a_book_is_a_partial_answer(self):
        self.seed()
        status, headers, body = call("GET", "/api/library/files/open-book", {**VISITOR_AUTH, "Range": "bytes=10-19"})
        self.assertEqual((status, body, headers["Content-Range"]), ("206 Partial Content", PDF[10:20], f"bytes 10-19/{len(PDF)}"))

    def test_a_range_that_is_not_one_plain_range_is_ignored_and_one_past_the_end_is_416(self):
        self.seed()
        for odd in ("bytes=0-1,5-6", "items=0-5", "bytes=-", "bytes=abc"):
            self.assertEqual(call("GET", "/api/library/files/open-book", {**VISITOR_AUTH, "Range": odd})[0], "200 OK", odd)
        status, headers, body = call("GET", "/api/library/files/open-book", {**VISITOR_AUTH, "Range": "bytes=999999-"})
        self.assertEqual((status[:3], body, headers["Content-Range"]), ("416", b"", f"bytes */{len(PDF)}"))

    def test_head_sends_the_headers_and_closes_the_store_connection(self):
        self.seed()
        status, headers, body = call("HEAD", "/api/library/files/open-book", VISITOR_AUTH)
        self.assertEqual((status, body, headers["Content-Length"]), ("200 OK", b"", str(len(PDF))))
        self.assertTrue(all(download.closed for download in self.store.downloads))

    def test_a_private_book_is_404_to_everyone_but_an_editor(self):
        self.seed()
        self.assertEqual(call("GET", "/api/library/files/closed-book", VISITOR_AUTH)[0][:3], "404")
        status, headers, body = call("GET", "/api/library/files/closed-book", EDITOR_AUTH)
        self.assertEqual((status, body, headers["Cache-Control"]), ("200 OK", PDF, "private, no-store"))

    def test_an_unknown_book_and_a_file_that_is_missing_from_the_store_are_404(self):
        self.seed()
        del self.store.objects["files/open-book.pdf"]
        self.assertEqual(call("GET", "/api/library/files/open-book", VISITOR_AUTH)[0][:3], "404")
        self.assertEqual(call("GET", "/api/library/files/nothing", VISITOR_AUTH)[0][:3], "404")

    def test_a_store_that_is_down_is_503(self):
        self.seed()
        call("GET", "/api/library/shelf", VISITOR_AUTH)
        self.store.down = True
        self.assertEqual(call("GET", "/api/library/files/open-book", VISITOR_AUTH)[0][:3], "503")

    def test_a_picture_is_served_as_its_own_type(self):
        self.store.objects["shelf.json"] = shelf_json({"name": "Pics", "blurb": "", "books": [book("sheet", "Sheet", ext="png")]})
        self.store.objects["files/sheet.png"] = PNG
        self.assertEqual(call("GET", "/api/library/files/sheet", VISITOR_AUTH)[1]["Content-Type"], "image/png")


if __name__ == "__main__":
    unittest.main()
