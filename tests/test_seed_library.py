"""scripts/seed_library.py: the site's catalogue into the bucket, private unless told otherwise, and never over what is already there."""
import hashlib
import json
import sys
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import seed_library  # noqa: E402
from app.s3 import S3Client  # noqa: E402
from tests.test_s3 import ACCESS, SECRET, FakeStore  # noqa: E402

PDF = b"%PDF-1.4\n" + b"x" * 500
CATALOGUE = '''export const BOOK_SHELVES: BookShelf[] = [
  {
    name: "Kubernetes",
    blurb: "Notes, \\"quoted\\" and plain.",
    books: [
      {
        id: "first-notes",
        title: "First Notes: A \\"Guide\\"",
        kind: "pdf",
        author: "An Author",
        file: "/assets/book-first-notes.pdf",
        pages: 3,
        bytes: 509,
      },
      {
        id: "no-author",
        title: "No Author",
        kind: "image",
        file: "/assets/book-no-author.jpg",
        pages: 1,
        bytes: 1_000,
      },
    ],
  },
  {
    name: "Linux",
    blurb: "",
    books: [
      {
        id: "missing-file",
        title: "Missing File",
        kind: "pdf",
        file: "/assets/book-missing-file.pdf",
        pages: 2,
        bytes: 2_000,
      },
    ],
  },
];
'''


class SeedTests(unittest.TestCase):
    def setUp(self):
        FakeStore.objects, FakeStore.seen = {}, []
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), FakeStore)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.shutdown)
        self.addCleanup(self.server.server_close)
        self.s3 = S3Client(f"http://127.0.0.1:{self.server.server_port}", "books", ACCESS, SECRET)
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        assets = Path(self.tmp.name) / "assets"
        assets.mkdir()
        (assets / "book-first-notes.pdf").write_bytes(PDF)
        (assets / "book-no-author.jpg").write_bytes(b"\xff\xd8\xff" + b"y" * 997)
        self.assets = Path(self.tmp.name)
        self.shelves = seed_library.parse_catalogue(CATALOGUE)
        self.said = []

    def run_seed(self, **kwargs):
        return seed_library.seed(self.shelves, self.s3, assets=self.assets, say=self.said.append, **kwargs)

    def manifest(self):
        return json.loads(self.s3.get_bytes("shelf.json"))

    def test_the_catalogue_is_read_with_its_shelves_authors_and_escaped_quotes(self):
        self.assertEqual([shelf["name"] for shelf in self.shelves], ["Kubernetes", "Linux"])
        self.assertEqual(self.shelves[0]["blurb"], 'Notes, "quoted" and plain.')
        first, second = self.shelves[0]["books"]
        self.assertEqual((first["title"], first["author"], first["bytes"]), ('First Notes: A "Guide"', "An Author", 509))
        self.assertNotIn("author", second)
        self.assertEqual(second["bytes"], 1000)

    def test_it_refuses_a_catalogue_it_only_half_reads(self):
        broken = CATALOGUE.replace('        pages: 3,\n', '        pages: "three",\n')
        with self.assertRaises(SystemExit):
            seed_library.parse_catalogue(broken)

    def test_the_real_catalogue_is_read_whole_when_it_is_here(self):
        path = ROOT / "web" / "src" / "content" / "bookshelf.ts"
        if not path.is_file():
            self.skipTest("the catalogue is on another branch")
        shelves = seed_library.parse_catalogue(path.read_text(encoding="utf-8"))
        self.assertGreater(sum(len(shelf["books"]) for shelf in shelves), 4)

    def test_every_book_is_private_unless_named_and_its_file_and_entry_are_stored_as_the_library_stores_them(self):
        added, skipped = self.run_seed(public={"no-author"})
        self.assertEqual(added, ["first-notes", "no-author"])
        self.assertEqual(skipped, [("missing-file", "its file is not here")])
        data = self.manifest()
        self.assertEqual(data["version"], 1)
        kubernetes = data["shelves"][0]
        self.assertEqual((kubernetes["name"], kubernetes["blurb"]), ("Kubernetes", 'Notes, "quoted" and plain.'))
        first, second = kubernetes["books"]
        self.assertEqual((first["id"], first["ext"], first["visibility"], first["author"]), ("first-notes", "pdf", "private", "An Author"))
        self.assertEqual((second["id"], second["ext"], second["visibility"]), ("no-author", "jpg", "public"))
        self.assertNotIn("author", second)
        self.assertEqual(first["sha256"], hashlib.sha256(PDF).hexdigest())
        self.assertEqual(FakeStore.objects["/books/files/first-notes.pdf"], PDF)
        self.assertIn(("PUT", "/books/files/first-notes.pdf", "application/pdf"), FakeStore.seen)
        self.assertNotIn("/books/files/missing-file.pdf", FakeStore.objects)
        # What it wrote is a manifest the API accepts.
        from app import library_shelf
        self.assertTrue(library_shelf.valid_manifest(data))

    def test_a_second_run_changes_nothing_and_a_book_already_in_the_library_is_never_overwritten(self):
        self.run_seed()
        before = self.manifest()
        FakeStore.seen.clear()
        added, skipped = self.run_seed(public={"first-notes"})
        self.assertEqual(added, [])
        self.assertIn(("first-notes", "already in the library"), skipped)
        self.assertEqual(self.manifest(), before)
        self.assertEqual(before["shelves"][0]["books"][0]["visibility"], "private")
        self.assertEqual(FakeStore.seen, [])

    def test_it_keeps_the_books_and_shelves_the_editor_already_made(self):
        self.s3.put_bytes("shelf.json", json.dumps({"version": 1, "shelves": [{"name": "Kubernetes", "blurb": "Mine.", "books": [
            {"id": "mine", "title": "Mine", "ext": "pdf", "pages": 1, "bytes": 5, "sha256": "0" * 64, "visibility": "public", "added": "2027-01-01T00:00:00Z"}]}]}).encode())
        self.run_seed()
        kubernetes = self.manifest()["shelves"][0]
        self.assertEqual(kubernetes["blurb"], "Mine.")
        self.assertEqual([book["id"] for book in kubernetes["books"]], ["mine", "first-notes", "no-author"])

    def test_a_dry_run_changes_nothing_and_a_file_of_the_wrong_size_is_left_out(self):
        added, _ = self.run_seed(dry_run=True)
        self.assertEqual(added, ["first-notes", "no-author"])
        self.assertIsNone(self.s3.get_bytes("shelf.json"))
        self.assertEqual([path for path in FakeStore.objects if "files/" in path], [])
        (self.assets / "assets" / "book-first-notes.pdf").write_bytes(PDF + b"more")
        added, skipped = self.run_seed()
        self.assertEqual(added, ["no-author"])
        self.assertIn(("first-notes", "its file is not the size the catalogue says"), skipped)


if __name__ == "__main__":
    unittest.main()
