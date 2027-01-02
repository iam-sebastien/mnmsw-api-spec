"""The study pages are browser routes of the React shell; the server lists each book's address, so the list must match the data."""
import json
import re
import unittest
from pathlib import Path

from app import main
from tests.test_app import call

ROOT = Path(__file__).resolve().parent.parent
SHELVES = json.loads((ROOT / "web" / "src" / "study" / "data" / "shelves.json").read_text())
SLUGS = [book["slug"] for shelf in SHELVES for book in shelf["books"]]
# The Books page's books (content/bookshelf.ts), by id: each is read at /books/<id>.
BOOK_IDS = re.findall(r'^\s+id: "([a-z0-9-]+)",$', (ROOT / "web" / "src" / "content" / "bookshelf.ts").read_text(), re.M)


class StudyRoutesTests(unittest.TestCase):
    def test_every_book_has_its_own_address_and_its_reader_and_the_server_has_no_other(self):
        listed = sorted(route for route in main._SPA_ROUTES if route.startswith("/study/"))
        wanted = [f"/study/{slug}" for slug in SLUGS] + [f"/study/{slug}/book" for slug in SLUGS]
        self.assertEqual(listed, sorted(wanted))

    def test_every_book_on_the_shelves_has_its_own_reader_address_and_the_server_has_no_other(self):
        self.assertGreater(len(BOOK_IDS), 4)
        self.assertEqual(len(set(BOOK_IDS)), len(BOOK_IDS))
        listed = sorted(route for route in main._SPA_ROUTES if route.startswith("/books/") and route != "/books/notebook")
        self.assertEqual(listed, sorted(f"/books/{book_id}" for book_id in BOOK_IDS))

    def test_every_book_file_that_is_in_the_assets_folder_is_at_the_size_the_list_says_and_is_served_as_the_kind_it_is(self):
        # The files are other authors' work and are not in git (.gitignore: app/static/assets/book-*; they are meant for a private
        # library on the server), so a fresh checkout has none of them. Each one that is present is checked; the list is checked always.
        text = (ROOT / "web" / "src" / "content" / "bookshelf.ts").read_text()
        listed = re.findall(r'file: "(/assets/[^"]+)",\n\s+pages: \d+,\n\s+bytes: ([\d_]+),', text)
        self.assertEqual(len(listed), len(BOOK_IDS))
        for url, size in listed:
            path = ROOT / "app" / "static" / url.removeprefix("/")
            if not path.is_file():
                continue
            self.assertEqual(path.stat().st_size, int(size.replace("_", "")), url)
            status, headers, _ = call(url, method="HEAD")
            self.assertEqual(status, "200 OK", url)
            self.assertEqual(headers["Content-Type"], "application/pdf" if url.endswith(".pdf") else "image/jpeg", url)
            self.assertEqual(headers["Content-Length"], str(path.stat().st_size), url)

    def test_the_study_pages_the_books_pages_and_the_notes_alias_use_the_react_shell(self):
        for path in ("/study", "/progress", "/books", "/books/notebook", *(f"/books/{book_id}" for book_id in BOOK_IDS), "/notes", *(f"/study/{slug}" for slug in SLUGS), *(f"/study/{slug}/book" for slug in SLUGS)):
            status, headers, body = call(path)
            self.assertEqual(status, "200 OK", path)
            self.assertIn("text/html", headers["Content-Type"], path)
            self.assertIn('<div id="root"></div>', body, path)

    def test_an_unknown_study_page_is_not_found_rather_than_an_empty_page(self):
        for path in ("/study/not-a-book", "/study/not-a-book/book", "/study/not-a-book/", "/study/linux/pages"):
            self.assertEqual(call(path)[0], "404 Not Found", path)
        # A page that exists, with a slash on the end, moves to the page (tests/test_cache.py has the rest of it).
        for path in ("/study/linux/book/", "/study/", "/books/complete-notes/"):
            self.assertEqual(call(path)[0], "301 Moved Permanently", path)

    def test_a_book_added_from_the_site_has_an_address_of_its_own_and_only_a_well_formed_one(self):
        # The library service (not this one) knows which books exist; this one serves the same shell for any address the library could have made.
        for path in ("/books/linux-handout-2", "/books/a", "/books/not-a-book", "/books/" + "a" * 64):
            status, headers, body = call(path)
            self.assertEqual(status, "200 OK", path)
            self.assertIn("text/html", headers["Content-Type"], path)
            self.assertIn('<div id="root"></div>', body, path)
        self.assertEqual(call("/books/linux-handout-2/")[0], "301 Moved Permanently")
        for path in ("/books/Not-A-Book", "/books/a_b", "/books/a.b", "/books/-x", "/books/a/b", "/books/" + "a" * 65, "/books/%2e%2e", "/books/a%20b"):
            self.assertEqual(call(path)[0], "404 Not Found", path)

    def test_the_metrics_count_every_added_book_under_one_label_and_not_one_each(self):
        main.reset_counters()
        for path in ("/books/one-made-up", "/books/another-made-up", "/books/complete-notes", "/books/Not-A-Book"):
            call(path)
        text = call("/metrics")[2]
        self.assertIn('route="/books/:book"', text)
        self.assertNotIn("one-made-up", text)
        self.assertNotIn("Not-A-Book", text)
        self.assertIn('route="/books/complete-notes"', text)

    def test_the_private_dashboard_keeps_its_address_and_the_personal_page_is_elsewhere(self):
        self.assertIn("/dashboard", main._SPA_ROUTES)
        self.assertIn("/progress", main._SPA_ROUTES)
        self.assertNotIn("/study/dashboard", main._SPA_ROUTES)


class StudyDataTests(unittest.TestCase):
    """The questions and answers are files the server sends to a signed-in visitor (app/study_api.py in the library service), not part of the page."""

    DATA = ROOT / "app" / "study_data"

    def test_the_page_carries_only_the_shelves_and_the_company_names_never_a_question_or_an_answer(self):
        carried = sorted(path.name for path in (ROOT / "web" / "src" / "study" / "data").iterdir())
        self.assertEqual(carried, ["companies.json", "shelves.json"])

    def test_nothing_in_the_page_code_reads_the_questions_from_a_file(self):
        for path in (ROOT / "web" / "src" / "study").glob("*.ts"):
            if path.name.endswith(".test.ts"):
                continue
            text = path.read_text()
            self.assertNotIn("import.meta.glob", text, path.name)
            self.assertNotIn("study_data", text.replace("app/study_data", ""), path.name)

    def test_every_book_on_the_shelves_has_its_rows_and_its_answers_in_the_same_number_and_nothing_else_is_there(self):
        for kind in ("books", "answers"):
            self.assertEqual(sorted(path.stem for path in (self.DATA / kind).glob("*.json")), sorted(SLUGS), kind)
        counts = {book["slug"]: book["count"] for shelf in SHELVES for book in shelf["books"]}
        for slug in SLUGS:
            rows = json.loads((self.DATA / "books" / f"{slug}.json").read_text())
            answers = json.loads((self.DATA / "answers" / f"{slug}.json").read_text())
            self.assertEqual(len(rows), counts[slug], slug)
            self.assertEqual(len(answers), len(rows), slug)

    def test_the_data_folder_is_not_served_as_a_static_file(self):
        status, _, body = call("/static/study_data/books/git.json")
        self.assertNotEqual(status, "200 OK")
        self.assertNotIn("git fetch", body if isinstance(body, str) else body.decode("utf-8", "replace"))
        status, _, _ = call("/study_data/books/git.json")
        self.assertNotEqual(status, "200 OK")


if __name__ == "__main__":
    unittest.main()
