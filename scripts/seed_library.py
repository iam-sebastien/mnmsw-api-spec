#!/usr/bin/env python3
"""Put the books the site lists today (web/src/content/bookshelf.ts) into the library's bucket, once.

Each book keeps the id it has now, so /books/<id> links keep working, and is stored as the library stores a book added from the site:
the file at files/<id>.<ext> and an entry in shelf.json. Books are PRIVATE unless named with --public: they are other people's work, and
making one public is the owner's decision, book by book (the Books page can change it afterwards).

A book whose file is not in app/static/assets, or whose id is already in the library, is skipped and said so; nothing is overwritten.

    kubectl -n storage-system port-forward svc/seaweedfs-s3 8333:8333        # in another terminal: the bucket is not reachable otherwise
    BOOKS_S3_ENDPOINT=http://127.0.0.1:8333 BOOKS_S3_BUCKET=books BOOKS_S3_ACCESS_KEY=... BOOKS_S3_SECRET_KEY=... \\
        python3 scripts/seed_library.py --dry-run
    ... python3 scripts/seed_library.py [--public id,id]

It reads the catalogue from web/src/content/bookshelf.ts and the files from app/static/assets (the two places the site keeps them); --catalogue
and --assets say where else to look.

The keys are the books-api identity's (scripts/seal-s3-secrets.sh makes it); they are read from the environment and never printed.
"""
import argparse
import hashlib
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.library_shelf import ID_RE, TYPES  # noqa: E402
from app.s3 import S3Client, S3Error  # noqa: E402

CATALOGUE = ROOT / "web" / "src" / "content" / "bookshelf.ts"
ASSETS = ROOT / "app" / "static"
_SHELF = re.compile(r'\n  \{\n    name: ("(?:[^"\\]|\\.)*"),\n    blurb: ("(?:[^"\\]|\\.)*"),\n    books: \[(.*?)\n    \],\n  \},', re.S)
_BOOK = re.compile(
    r'id: "([a-z0-9-]+)",\n\s+title: ("(?:[^"\\]|\\.)*"),\n\s+kind: "(?:pdf|image)",(?:\n\s+author: ("(?:[^"\\]|\\.)*"),)?'
    r'\n\s+file: "(/assets/[^"]+)",\n\s+pages: (\d+),\n\s+bytes: ([\d_]+),')


def parse_catalogue(text):
    """The shelves of bookshelf.ts as [{name, blurb, books: [{id, title, author?, file, pages, bytes}]}]; refuses a file it only half reads."""
    shelves = []
    for name, blurb, body in _SHELF.findall(text):
        books = []
        for book_id, title, author, file, pages, size in _BOOK.findall(body):
            book = {"id": book_id, "title": json.loads(title), "file": file, "pages": int(pages), "bytes": int(size.replace("_", ""))}
            if author:
                book["author"] = json.loads(author)
            books.append(book)
        shelves.append({"name": json.loads(name), "blurb": json.loads(blurb), "books": books})
    if sum(len(shelf["books"]) for shelf in shelves) != text.count('\n        id: "'):
        raise SystemExit("bookshelf.ts has a book this script cannot read; nothing was uploaded")
    return shelves


def seed(shelves, s3, public=(), assets=ASSETS, dry_run=False, say=print):
    """Upload what is missing; returns (added, skipped)."""
    raw = s3.get_bytes("shelf.json")
    data = json.loads(raw) if raw else {"version": 1, "shelves": []}
    have = {book["id"] for shelf in data["shelves"] for book in shelf["books"]}
    added, skipped = [], []
    for shelf in shelves:
        for book in shelf["books"]:
            path = assets / book["file"].removeprefix("/")
            ext = "jpg" if path.suffix.lower() in (".jpg", ".jpeg") else path.suffix.lower().lstrip(".")
            if book["id"] in have:
                skipped.append((book["id"], "already in the library"))
            elif not path.is_file() or ext not in TYPES or not ID_RE.fullmatch(book["id"]):
                skipped.append((book["id"], "its file is not here"))
            elif path.stat().st_size != book["bytes"]:
                skipped.append((book["id"], "its file is not the size the catalogue says"))
            else:
                added.append((shelf, book, path, ext))
    for book_id, why in skipped:
        say(f"skip  {book_id}: {why}")
    for shelf, book, path, ext in added:
        visibility = "public" if book["id"] in public else "private"
        say(f"{'would add' if dry_run else 'add'}  {book['id']} ({visibility}, {book['bytes']:,} bytes) on {shelf['name']}")
        if dry_run:
            continue
        digest = hashlib.sha256()
        with path.open("rb") as handle:
            for chunk in iter(lambda: handle.read(1 << 20), b""):
                digest.update(chunk)
        with path.open("rb") as handle:
            s3.put(f"files/{book['id']}.{ext}", handle, book["bytes"], digest.hexdigest(), TYPES[ext])
        entry = {"id": book["id"], "title": book["title"], "ext": ext, "pages": book["pages"], "bytes": book["bytes"], "sha256": digest.hexdigest(),
                 "visibility": visibility, "added": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}
        if book.get("author"):
            entry["author"] = book["author"]
        target = next((item for item in data["shelves"] if item["name"] == shelf["name"]), None)
        if target is None:
            target = {"name": shelf["name"], "blurb": shelf["blurb"], "books": []}
            data["shelves"].append(target)
        target["books"].append(entry)
        # The entry is saved after each file, so a run that stops halfway leaves a library that is whole as far as it got.
        s3.put_bytes("shelf.json", (json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n").encode("utf-8"), "application/json")
    return [book["id"] for _, book, _, _ in added], skipped


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--public", default="", help="comma-separated ids to make public (every other book is private)")
    parser.add_argument("--dry-run", action="store_true", help="say what would be added and change nothing")
    parser.add_argument("--catalogue", type=Path, default=CATALOGUE, help="the bookshelf.ts to read (default: the site's)")
    parser.add_argument("--assets", type=Path, default=ASSETS, help="the folder the catalogue's /assets/... paths are under (default: app/static)")
    args = parser.parse_args(argv)
    public = {item for item in args.public.split(",") if item}
    shelves = parse_catalogue(args.catalogue.read_text(encoding="utf-8"))
    unknown = public - {book["id"] for shelf in shelves for book in shelf["books"]}
    if unknown:
        raise SystemExit(f"--public names books the catalogue does not have: {', '.join(sorted(unknown))}")
    try:
        s3 = S3Client(*(os.environ.get(name, "") for name in ("BOOKS_S3_ENDPOINT", "BOOKS_S3_BUCKET", "BOOKS_S3_ACCESS_KEY", "BOOKS_S3_SECRET_KEY")))
        added, skipped = seed(shelves, s3, public, assets=args.assets, dry_run=args.dry_run)
    except ValueError as error:
        raise SystemExit(f"the bucket is not configured: {error}")
    except S3Error as error:
        raise SystemExit(f"the bucket answered with an error (status {error.status}); stopped")
    print(f"{'would add' if args.dry_run else 'added'} {len(added)}, skipped {len(skipped)}")


if __name__ == "__main__":
    main()
