"""The books library API, write side: adding, changing and deleting books, and the same requests through the real token
check. Uses the in-memory store of tests/library_fakes.py."""
import base64
import hashlib
import io
import json
import time
import unittest
from unittest import mock
from urllib.parse import quote

from app import books_api, dashboard_api, visitor_auth
from .library_fakes import (EDITOR_AUTH, PDF, PNG, FakeStore, LibraryCase, as_json, call)
from .id_token_fakes import CLIENT, ISSUER, Provider, id_token, jwk, make_key

KEY = make_key()
OTHER_KEY = make_key()


class AddTests(LibraryCase):
    def test_a_pdf_is_stored_listed_and_private_until_made_public(self):
        status, _, body = self.add({"title": "Linux Notes", "author": "Me", "shelf": "Linux", "pages": 12})
        self.assertEqual(status, "201 Created")
        self.assertEqual((body["id"], body["visibility"], body["kind"], body["pages"], body["bytes"], body["author"]),
                         ("linux-notes", "private", "pdf", 12, len(PDF), "Me"))
        self.assertEqual(self.store.objects["files/linux-notes.pdf"], PDF)
        saved = json.loads(self.store.objects["shelf.json"])["shelves"]
        self.assertEqual((saved[0]["name"], saved[0]["books"][0]["sha256"]), ("Linux", hashlib.sha256(PDF).hexdigest()))
        self.assertEqual([b["id"] for s in self.shelf()[2]["shelves"] for b in s["books"]], [])
        self.assertEqual([b["id"] for s in self.shelf(EDITOR_AUTH)[2]["shelves"] for b in s["books"]], ["linux-notes"])
        self.assertEqual(self.log.call_args.args[0], "library.add")

    def test_a_public_picture_goes_on_an_existing_shelf_with_one_page(self):
        self.seed()
        status, _, body = self.add({"title": "Cheat sheet", "shelf": "Kubernetes", "visibility": "public", "pages": 40}, PNG)
        self.assertEqual((status, body["kind"], body["pages"], body["visibility"]), ("201 Created", "image", 1, "public"))
        self.assertIn("files/cheat-sheet.png", self.store.objects)
        self.assertEqual([b["id"] for b in json.loads(self.store.objects["shelf.json"])["shelves"][0]["books"]],
                         ["open-book", "closed-book", "cheat-sheet"])

    def test_two_books_with_one_title_get_two_ids(self):
        first = self.add()[2]["id"]
        second = self.add()[2]["id"]
        self.assertEqual(first, "linux-notes")
        self.assertRegex(second, r"^linux-notes-[0-9a-f]{4}$")
        self.assertEqual(len([k for k in self.store.objects if k.startswith("files/")]), 2)

    def test_a_title_in_another_script_still_gets_a_plain_id(self):
        self.assertEqual(self.add({"title": "こんにちは", "shelf": "S"})[2]["id"], "book")
        self.assertEqual(self.add({"title": "Café Über Notes", "shelf": "S"})[2]["id"], "cafe-uber-notes")

    def test_only_an_editor_may_add(self):
        self.assertEqual(self.add(headers=None)[0][:3], "401")
        self.assertEqual(self.add(headers={"Authorization": "Bearer visitor"})[0][:3], "403")
        self.assertEqual(self.add(headers={"Authorization": "Bearer bad"})[0][:3], "401")
        self.assertEqual(self.store.objects, {})

    def test_what_is_not_a_pdf_or_a_picture_is_refused_whatever_it_is_called(self):
        status, _, body = self.add(body=b"#!/bin/sh\necho hi\n" + bytes(100))
        self.assertEqual(status[:3], "415")
        self.assertEqual(self.add(body=b"MZ" + bytes(100))[0][:3], "415")
        self.assertEqual(self.store.objects, {})

    def test_the_kind_is_read_from_the_first_bytes_even_if_they_arrive_in_pieces(self):
        class Trickle(io.BytesIO):
            def read(self, size=-1):
                return super().read(min(size, 5))
        environ = {"CONTENT_LENGTH": str(len(PDF)), "wsgi.input": Trickle(PDF)}
        spool, length, sha, ext = books_api._spool(environ)
        self.assertEqual((ext, length, sha, spool.read()), ("pdf", len(PDF), hashlib.sha256(PDF).hexdigest(), PDF))
        spool.close()

    def test_sizes_and_lengths_are_checked_before_the_body_is_read(self):
        too_big = {"REQUEST_METHOD": "POST", "PATH_INFO": "/api/library/books", "CONTENT_LENGTH": str(books_api.MAX_BYTES + 1),
                   "HTTP_AUTHORIZATION": "Bearer editor", "HTTP_X_BOOK_META": quote(json.dumps({"title": "T", "shelf": "S"})),
                   "wsgi.input": mock.Mock()}
        captured = {}
        b"".join(books_api.app(too_big, lambda status, headers: captured.update(status=status)))
        self.assertTrue(captured["status"].startswith("413"))
        too_big["wsgi.input"].read.assert_not_called()
        del too_big["CONTENT_LENGTH"]
        b"".join(books_api.app(too_big, lambda status, headers: captured.update(status=status)))
        self.assertTrue(captured["status"].startswith("411"))
        self.assertEqual(self.add(body=b"%PDF-")[0][:3], "400")

    def test_a_body_shorter_than_its_length_is_refused_and_nothing_is_kept(self):
        environ = {"REQUEST_METHOD": "POST", "PATH_INFO": "/api/library/books", "CONTENT_LENGTH": str(len(PDF) + 50),
                   "HTTP_AUTHORIZATION": "Bearer editor", "HTTP_X_BOOK_META": quote(json.dumps({"title": "T", "shelf": "S"})),
                   "wsgi.input": io.BytesIO(PDF)}
        captured = {}
        b"".join(books_api.app(environ, lambda status, headers: captured.update(status=status)))
        self.assertTrue(captured["status"].startswith("400"))
        self.assertEqual(self.store.objects, {})

    def test_the_details_are_checked(self):
        for meta in (None, {}, {"title": "", "shelf": "S"}, {"title": "T"}, {"title": "T", "shelf": ""}, {"title": 5, "shelf": "S"},
                     {"title": "x" * 121, "shelf": "S"}, {"title": "T", "shelf": "S", "author": "y" * 81},
                     {"title": "T", "shelf": "S", "visibility": "everyone"}, {"title": "T", "shelf": "S", "pages": 0},
                     {"title": "T", "shelf": "S", "pages": "3"}, {"title": "T", "shelf": "S", "pages": True},
                     {"title": "bell\x07", "shelf": "S"}, {"title": "T", "shelf": "S\u202e"}, ["a list"]):
            status = self.add(meta) if meta is not None else as_json(call("POST", "/api/library/books", EDITOR_AUTH, PDF))
            self.assertEqual(status[0][:3], "400", meta)
        self.assertEqual(as_json(call("POST", "/api/library/books", {**EDITOR_AUTH, "X-Book-Meta": "%ZZ{"}, PDF))[0][:3], "400")
        self.assertEqual(self.store.objects, {})

    def test_spaces_in_a_title_are_tidied(self):
        self.assertEqual(self.add({"title": "  Linux \n  notes  ", "shelf": "  Linux  "})[2]["title"], "Linux notes")

    def test_one_upload_at_a_time(self):
        self.assertTrue(books_api._upload_slot.acquire(blocking=False))
        try:
            status, headers, _ = self.add()
            self.assertEqual((status[:3], headers["Retry-After"]), ("429", "60"))
        finally:
            books_api._upload_slot.release()
        self.assertEqual(self.add()[0][:3], "201")

    def test_a_store_that_refuses_the_file_adds_nothing(self):
        self.store.fail_put = {"files/"}
        self.assertEqual(self.add()[0][:3], "503")
        self.assertNotIn("shelf.json", self.store.objects)
        self.store.fail_put = set()
        self.assertEqual(self.add()[0][:3], "201")

    def test_a_store_that_refuses_the_shelf_leaves_no_file_behind(self):
        self.seed()
        before = dict(self.store.objects)
        self.store.fail_put = {"shelf.json"}
        self.assertEqual(self.add()[0][:3], "503")
        self.assertEqual(self.store.objects, before)
        self.assertEqual([b["id"] for s in self.shelf(EDITOR_AUTH)[2]["shelves"] for b in s["books"]], ["open-book", "closed-book", "hidden"])


class ChangeAndDeleteTests(LibraryCase):
    def patch(self, book_id, body, headers=EDITOR_AUTH):
        return as_json(call("PATCH", f"/api/library/books/{book_id}", headers, json.dumps(body).encode()))

    def test_an_editor_can_retitle_re_author_and_open_a_book_to_everyone(self):
        self.seed()
        status, _, body = self.patch("closed-book", {"title": " New  title ", "author": "Someone", "visibility": "public"})
        self.assertEqual((status, body["title"], body["author"], body["visibility"]), ("200 OK", "New title", "Someone", "public"))
        self.assertIn("closed-book", [b["id"] for s in self.shelf()[2]["shelves"] for b in s["books"]])
        self.assertEqual(self.patch("closed-book", {"author": ""})[2].get("author"), None)

    def test_a_book_can_move_to_a_new_shelf_and_an_emptied_shelf_goes(self):
        self.seed()
        self.patch("hidden", {"shelf": "Kubernetes"})
        self.assertEqual([s["name"] for s in json.loads(self.store.objects["shelf.json"])["shelves"]], ["Kubernetes"])
        self.patch("hidden", {"shelf": "Elsewhere"})
        self.assertEqual([(s["name"], len(s["books"])) for s in json.loads(self.store.objects["shelf.json"])["shelves"]],
                         [("Kubernetes", 2), ("Elsewhere", 1)])

    def test_a_shelf_with_a_blurb_stays_when_its_last_book_leaves(self):
        self.seed()
        self.patch("open-book", {"shelf": "X"})
        self.patch("closed-book", {"shelf": "X"})
        self.assertIn("Kubernetes", [s["name"] for s in json.loads(self.store.objects["shelf.json"])["shelves"]])

    def test_a_refused_change_changes_nothing_not_even_the_part_that_was_fine(self):
        self.seed()
        before = self.store.objects["shelf.json"]
        self.assertEqual(self.patch("open-book", {"title": "Fine", "author": 7})[0][:3], "400")
        self.assertEqual(self.patch("open-book", {"title": "Fine", "visibility": "nobody"})[0][:3], "400")
        self.assertEqual(self.store.objects["shelf.json"], before)
        self.assertEqual(self.shelf()[2]["shelves"][0]["books"][0]["title"], "Open book")

    def test_only_known_fields_and_only_for_a_book_that_exists(self):
        self.seed()
        for body in ({}, {"id": "other"}, {"ext": "exe"}, {"title": "x", "bytes": 1}):
            self.assertEqual(self.patch("open-book", body)[0][:3], "400", body)
        self.assertEqual(self.patch("nothing", {"title": "x"})[0][:3], "404")
        self.assertEqual(as_json(call("PATCH", "/api/library/books/open-book", EDITOR_AUTH, b"not json"))[0][:3], "400")
        self.assertEqual(as_json(call("PATCH", "/api/library/books/open-book", EDITOR_AUTH, b"[1]"))[0][:3], "400")

    def test_only_an_editor_may_change_or_delete(self):
        self.seed()
        self.assertEqual(self.patch("open-book", {"title": "x"}, None)[0][:3], "401")
        self.assertEqual(self.patch("open-book", {"title": "x"}, {"Authorization": "Bearer visitor"})[0][:3], "403")
        self.assertEqual(call("DELETE", "/api/library/books/open-book")[0][:3], "401")
        self.assertEqual(call("DELETE", "/api/library/books/open-book", {"Authorization": "Bearer visitor"})[0][:3], "403")
        self.assertIn("files/open-book.pdf", self.store.objects)

    def test_delete_removes_the_entry_and_the_file(self):
        self.seed()
        status, _, body = as_json(call("DELETE", "/api/library/books/closed-book", EDITOR_AUTH))
        self.assertEqual((status, body), ("200 OK", {"deleted": "closed-book"}))
        self.assertNotIn("files/closed-book.pdf", self.store.objects)
        self.assertEqual([b["id"] for s in self.shelf(EDITOR_AUTH)[2]["shelves"] for b in s["books"]], ["open-book", "hidden"])
        self.assertEqual(call("DELETE", "/api/library/books/closed-book", EDITOR_AUTH)[0][:3], "404")

    def test_deleting_the_last_book_of_a_shelf_removes_an_unexplained_shelf(self):
        self.seed()
        call("DELETE", "/api/library/books/hidden", EDITOR_AUTH)
        self.assertEqual([s["name"] for s in json.loads(self.store.objects["shelf.json"])["shelves"]], ["Kubernetes"])


class RealTokenCheckTests(LibraryCase):
    """The same requests through the real token check (app/visitor_auth.py), with the sign-in provider's keys made up."""

    def setUp(self):
        super().setUp()
        mock.patch.stopall()
        self.store = FakeStore()
        self.seed()
        dashboard_api.reset_rate_limits()
        visitor_auth.reset_keys()
        books_api.reset_state()
        env = {"VISITOR_OIDC_ISSUER": ISSUER, "VISITOR_OIDC_CLIENT_ID": CLIENT, "BOOKS_EDITOR_SUBJECTS": "editor-1"}
        for patcher in (mock.patch.object(books_api, "_s3", return_value=self.store), mock.patch.object(books_api, "_log"),
                        mock.patch.object(visitor_auth, "_get_json", side_effect=Provider([jwk(KEY)])),
                        mock.patch.object(visitor_auth, "MIN_KEY_BITS", 1024), mock.patch.dict("os.environ", env)):
            patcher.start()
        self.addCleanup(mock.patch.stopall)

    @staticmethod
    def token(key=None, **claims):
        return "Bearer " + id_token(key or KEY, **claims)

    def test_a_listed_editor_is_an_editor(self):
        self.assertTrue(self.shelf({"Authorization": self.token(sub="editor-1")})[2]["editor"])
        self.assertEqual(self.add(headers={"Authorization": self.token(sub="editor-1")})[0][:3], "201")

    def test_someone_else_who_signed_in_is_not(self):
        self.assertFalse(self.shelf({"Authorization": self.token(sub="someone-else")})[2]["editor"])
        self.assertEqual(self.add(headers={"Authorization": self.token(sub="someone-else")})[0][:3], "403")

    def test_an_expired_or_foreign_token_is_refused(self):
        for claims in ({"exp": time.time() - 120}, {"iss": "https://other.example/"}, {"aud": "another-client"}, {"key": OTHER_KEY}):
            books_api.reset_state()
            self.assertEqual(call("GET", "/api/library/shelf", {"Authorization": self.token(sub="editor-1", **claims)})[0][:3], "401", claims)


if __name__ == "__main__":
    unittest.main()
