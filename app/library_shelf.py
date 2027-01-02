"""What the books library knows about its shelf, apart from where it is kept: the shape of `shelf.json`, what a visitor is shown of it,
and the checks on what an editor sends. Nothing here touches the network."""

import re
import secrets
import unicodedata

ID_RE = re.compile(r"[a-z0-9][a-z0-9-]{0,63}")
TYPES = {"pdf": "application/pdf", "jpg": "image/jpeg", "png": "image/png", "webp": "image/webp"}
VISIBILITY = ("public", "private")


class ApiError(Exception):
    def __init__(self, status, message, headers=()):
        super().__init__(message)
        self.status = status
        self.message = message
        self.headers = list(headers)


def only(method, *allowed):
    if method not in allowed:
        raise ApiError(405, "method not allowed", [("Allow", ", ".join(allowed))])


def valid_manifest(data):
    if not isinstance(data, dict) or data.get("version") != 1 or not isinstance(data.get("shelves"), list):
        return False
    for shelf in data["shelves"]:
        if not isinstance(shelf, dict) or not isinstance(shelf.get("name"), str) or not isinstance(shelf.get("books"), list):
            return False
        for book in shelf["books"]:
            if not isinstance(book, dict) or not ID_RE.fullmatch(str(book.get("id", ""))) or book.get("ext") not in TYPES \
                    or book.get("visibility") not in VISIBILITY or not isinstance(book.get("title"), str):
                return False
    return True


def find(data, book_id):
    for shelf in data["shelves"]:
        for book in shelf["books"]:
            if book["id"] == book_id:
                return shelf, book
    return None, None


def view(book):
    view = {"id": book["id"], "title": book["title"], "kind": "pdf" if book["ext"] == "pdf" else "image",
            "file": "/api/library/files/" + book["id"], "pages": book.get("pages", 1), "bytes": book.get("bytes", 0),
            "visibility": book["visibility"], "added": book.get("added", "")}
    if book.get("author"):
        view["author"] = book["author"]
    return view


def shelves_for(data, editor):
    shelves = []
    for shelf in data["shelves"]:
        books = [view(book) for book in shelf["books"] if editor or book["visibility"] == "public"]
        if books or editor:
            shelves.append({"name": shelf["name"], "blurb": shelf.get("blurb", ""), "books": books})
    return shelves


def text(value, limit, what, required=True):
    if value is None and not required:
        return ""
    if not isinstance(value, str):
        raise ApiError(400, f"{what} must be text")
    value = " ".join(value.split())
    if any(unicodedata.category(char).startswith("C") for char in value):
        raise ApiError(400, f"{what} has characters that cannot be shown")
    if required and not value:
        raise ApiError(400, f"{what} is required")
    if len(value) > limit:
        raise ApiError(400, f"{what} is longer than {limit} characters")
    return value


def pages(value, ext):
    if ext != "pdf":
        return 1
    if value is None:
        return 1
    if isinstance(value, bool) or not isinstance(value, int) or not 1 <= value <= 20000:
        raise ApiError(400, "pages must be a whole number from 1 to 20000")
    return value


def visibility(value):
    if value not in VISIBILITY:
        raise ApiError(400, "visibility must be public or private")
    return value


def slug(title, taken):
    plain = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode("ascii").lower()
    base = re.sub(r"[^a-z0-9]+", "-", plain).strip("-")[:48].strip("-") or "book"
    book_id = base
    while book_id in taken:
        book_id = f"{base}-{secrets.token_hex(2)}"
    return book_id


def kind_of(head):
    if head.startswith(b"%PDF-"):
        return "pdf"
    if head.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "webp"
    raise ApiError(415, "only PDF, JPEG, PNG and WebP files are accepted")
