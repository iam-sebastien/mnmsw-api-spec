"""The site's name lives in web/src/brand/brand.json; these tests keep every file that names it, and the served page, in step."""
import html
import json
import re
import unittest
from pathlib import Path
from unittest import mock

from app import main
from tests.test_app import call

ROOT = Path(__file__).resolve().parent.parent
BRAND = json.loads((ROOT / "web" / "src" / "brand" / "brand.json").read_text())
ASSETS = ROOT / "web" / "src" / "brand" / "assets"


# What names an address or a picture of the site. Until the owner asks for them, none of these is written anywhere in a page's head;
# the text-only social tags (og:type, og:site_name, og:title, og:description, twitter:card) are the ones that are allowed.
FORBIDDEN_HEAD_TAGS = ('rel="canonical"', "rel='canonical'", 'property="og:url"', "og:image", "og:video", "og:audio", "twitter:image",
                       "twitter:url", "twitter:site", "twitter:creator", "application/ld+json", 'rel="alternate"', "hreflang", 'rel="sitemap"')
TEXT_SOCIAL_TAGS = {"og:type", "og:site_name", "og:title", "og:description", "twitter:card"}


class BrandTests(unittest.TestCase):
    def test_every_file_that_names_the_site_uses_the_current_name(self):
        for name in BRAND["namedIn"]:
            text = (ROOT / name).read_text()
            self.assertIn(BRAND["name"], text, f"{name} does not name the site; run `npm run brand:sync` in web/")
            for former in BRAND["formerNames"]:
                # Any capitals: "PLATFORM LAB" is the retired "Platform Lab", and a file that also names the site
                # somewhere else must not hide it (PRODUCT.md once did).
                self.assertFalse(former.lower() in text.lower(), f"{name} still says {former!r}; run `npm run brand:sync` in web/")

    def test_the_name_is_split_where_the_accent_starts(self):
        self.assertTrue(0 < BRAND["accentFrom"] < len(BRAND["slug"]))
        self.assertNotIn(BRAND["name"], BRAND["formerNames"])
        self.assertNotIn(BRAND["slug"], BRAND["formerNames"])

    def test_the_name_is_bashdojo_and_is_the_same_word_as_the_slug(self):
        self.assertEqual(BRAND["name"], "bashdojo")
        self.assertEqual(BRAND["slug"], "bashdojo")
        self.assertTrue(BRAND["name"].startswith(BRAND["slug"]))
        # Identifiers keep the bare word: a dot or a capital cannot go in them, and the name is now that same word.
        for name in ("bashdojo-mark-mono.svg", "bashdojo-mark-dark.svg", "bashdojo-mark-light.svg"):
            self.assertTrue((ASSETS / name).is_file(), name)
        self.assertEqual(BRAND["mark"], "assets/bashdojo-mark-mono.svg")

    def test_no_page_names_the_sites_address_and_none_is_made_from_it(self):
        """The owner has said the site is reached at its own domain and asked the pages to call it only "bashdojo". So the domain is written
        nowhere in the site (nor, by the former-names check above, in the files that name it), and no file links to one or sets a canonical
        URL, an og:url or a host, a CORS or CSP origin or a cookie domain from it."""
        address = re.compile(r"bashdojo\.com", re.IGNORECASE)
        files = [p for p in (ROOT / "web" / "src").rglob("*") if p.is_file() and p.suffix in {".ts", ".tsx", ".css", ".json", ".html"}
                 and ".test." not in p.name and "node_modules" not in p.parts]
        files += list((ROOT / "app").glob("*.py")) + [ROOT / n for n in ("web/index.html", "Dockerfile", "openapi.yaml", "README.md", "PRODUCT.md", "DESIGN.md", "CHANGELOG.md", ".impeccable/design.json")]
        files += list(ROOT.glob("Jenkinsfile*"))
        for path in files:
            text = path.read_text(errors="ignore")
            self.assertIsNone(address.search(text), f"{path.relative_to(ROOT)} names the site's address")
        index = (ROOT / "web" / "index.html").read_text()
        for tag in FORBIDDEN_HEAD_TAGS:
            self.assertNotIn(tag, index, f"web/index.html sets {tag}, which the owner has not asked for")

    def test_the_approved_logo_files_are_all_there_and_the_mark_is_one_colour_of_ink(self):
        for name in ("bashdojo-mark-dark.svg", "bashdojo-mark-light.svg", "bashdojo-mark-mono.svg", "favicon.svg"):
            self.assertTrue((ASSETS / name).is_file(), name)
        mono = (ASSETS / "bashdojo-mark-mono.svg").read_text()
        self.assertIn("currentColor", mono)
        self.assertNotRegex(mono, r"#[0-9a-fA-F]{3,8}")
        self.assertEqual(BRAND["mark"], "assets/bashdojo-mark-mono.svg")
        self.assertEqual(BRAND["favicon"], "assets/favicon.svg")

    def test_the_built_page_is_titled_and_iconed_from_the_brand_and_serves_the_favicon(self):
        _, _, body = call("/", accept="text/html")
        self.assertNotIn("%BRAND_", body)
        self.assertIn(f"<title>{BRAND['name']} | {BRAND['tagline']}</title>", body)
        self.assertIn('rel="icon" type="image/svg+xml" href="/ui/favicon.svg"', body)
        status, headers, favicon = call("/ui/favicon.svg")
        self.assertEqual(status, "200 OK")
        self.assertIn("image/svg+xml", headers["Content-Type"])
        self.assertEqual(favicon, (ASSETS / "favicon.svg").read_text())


def served_title(path):
    """The <title> in the HTML the server sends for `path`, as the reader of the page sees it (entities undone)."""
    status, headers, body = call(path, accept="text/html")
    assert status == "200 OK", (path, status)
    found = re.findall(r"<title>([^<]*)</title>", body)
    assert len(found) == 1, (path, found)
    return html.unescape(found[0])


class PageTitleTests(unittest.TestCase):
    """Each page is sent with its own <title>, in the HTML itself: the Content-Security-Policy allows no inline script, and a link
    preview, a crawler or a reader with no script never runs the one that sets it afterwards. The table is the build's
    route-meta.json (web/src/content/routeMeta.ts), so these tests need the built bundle, as the tests of the shell do."""

    def test_every_address_the_server_gives_the_page_shell_is_titled_from_the_build_table(self):
        table = json.loads((main._UI_DIR / "route-meta.json").read_text())
        routes = set(main._SPA_ROUTES) | {"/"}
        self.assertEqual(set(table), routes, "the server's page list and the build's title table have drifted apart")
        for route in sorted(routes):
            self.assertEqual(served_title(route), table[route]["title"], route)

    def test_a_page_title_is_its_own_name_then_the_site(self):
        name = BRAND["name"]
        self.assertEqual(served_title("/"), f"{name} | {BRAND['tagline']}")
        self.assertEqual(served_title("/"), "bashdojo | A homelab run like production")
        self.assertEqual(served_title("/skills"), "Skills \u00b7 bashdojo")
        self.assertEqual(served_title("/about"), f"About \u00b7 {name}")
        self.assertEqual(served_title("/books/complete-notes"), f"Kubernetes Complete Notes \u00b7 {name}")
        self.assertEqual(served_title("/study/linux"), f"Linux questions \u00b7 {name}")
        for route in sorted(set(main._SPA_ROUTES) - {"/portfolio"}):
            self.assertTrue(served_title(route).endswith(f" \u00b7 {name}"), route)

    def test_an_ampersand_in_a_title_is_escaped_in_the_html_and_read_back_whole(self):
        _, _, body = call("/study", accept="text/html")
        self.assertIn(f"<title>Interview Q&amp;A \u00b7 {BRAND['name']}</title>", body)
        self.assertEqual(served_title("/study"), f"Interview Q&A \u00b7 {BRAND['name']}")

    def test_an_older_address_is_titled_as_the_page_that_replaced_it(self):
        for old, new in (("/portfolio", "/"), ("/ops", "/dashboard"), ("/hiring", "/environment"),
                         ("/notes", "/books")):
            self.assertEqual(served_title(old), served_title(new), old)

    def test_no_two_pages_share_a_title(self):
        older = {"/portfolio", "/ops", "/hiring", "/notes"}
        titles = [served_title(route) for route in sorted((set(main._SPA_ROUTES) | {"/"}) - older)]
        self.assertEqual(len(titles), len(set(titles)))

    def test_an_address_that_is_not_a_page_is_a_404_and_is_not_sent_the_shell(self):
        # "/walkthrough" is not served until it has screenshots (web/src/content/walkthrough.ts); the client draws "not found" there.
        for path in ("/walkthrough", "/nothing-here", "/study/not-a-book", "/books/not-a-book", "/nothing-here/"):
            status, headers, body = call(path, accept="text/html")
            self.assertEqual(status, "404 Not Found", path)
            self.assertIn("application/json", headers["Content-Type"], path)
            self.assertNotIn("<title>", body, path)

    def test_a_route_the_table_does_not_know_keeps_the_title_the_shell_was_built_with(self):
        shell = "<html><head><title>Built</title></head></html>"
        with mock.patch.object(main, "_route_meta", return_value={"/a": {"title": "A <b> & c", "description": "d"}}):
            self.assertEqual(main._with_page_meta(shell, "/missing"), shell)
            self.assertEqual(main._with_page_meta(shell, "/a"), "<html><head><title>A &lt;b&gt; &amp; c</title></head></html>")
        with mock.patch.object(main, "_UI_DIR", Path("/nonexistent-ui")):
            self.assertEqual(main._with_page_meta(shell, "/a"), shell)


def head_of(path):
    """The served HTML of a page, and the <head> of it."""
    status, _, body = call(path, accept="text/html")
    assert status == "200 OK", (path, status)
    return body, body[body.index("<head>"):body.index("</head>")]


def meta_content(head, selector):
    """The (unescaped) content of every <meta> with this name= or property=, e.g. 'name="description"'."""
    return [html.unescape(c) for c in re.findall(r'<meta %s content="([^"]*)"' % re.escape(selector), head)]


OLDER_ADDRESSES = {"/portfolio", "/ops", "/hiring", "/notes"}


class PageDescriptionTests(unittest.TestCase):
    """Each page is sent with its own description and the text-only social tags built from it, in the HTML itself (the Content-Security-Policy
    allows no script to set them). The table is the build's route-meta.json, so these tests need the built bundle."""

    def test_every_page_carries_its_own_description_from_the_build_table(self):
        table = json.loads((main._UI_DIR / "route-meta.json").read_text())
        for route in sorted(set(main._SPA_ROUTES) | {"/"}):
            _, head = head_of(route)
            self.assertEqual(meta_content(head, 'name="description"'), [table[route]["description"]], route)

    def test_descriptions_are_plain_sentences_unique_to_their_page_with_no_address_in_them(self):
        table = json.loads((main._UI_DIR / "route-meta.json").read_text())
        pages = sorted((set(main._SPA_ROUTES) | {"/"}) - OLDER_ADDRESSES)
        descriptions = [table[route]["description"] for route in pages]
        self.assertEqual(len(descriptions), len(set(descriptions)), "two pages share a description")
        for route, text in zip(pages, descriptions):
            self.assertTrue(40 <= len(text) <= 200, f"{route}: {len(text)} characters")
            self.assertNotRegex(text, r"https?:|www\.|\.(com|org|net|io)\b", route)
            self.assertNotIn("...", text, route)
        # A page's description is not its neighbour's: a book's names the book, a topic's names the topic.
        self.assertNotEqual(table["/books/complete-notes"]["description"], table["/books/docker-notes"]["description"])
        self.assertNotEqual(table["/study/linux"]["description"], table["/study/git"]["description"])

    def test_the_text_only_social_tags_repeat_the_pages_own_title_and_description(self):
        table = json.loads((main._UI_DIR / "route-meta.json").read_text())
        for route in sorted(set(main._SPA_ROUTES) | {"/"}):
            _, head = head_of(route)
            self.assertEqual(meta_content(head, 'property="og:title"'), [table[route]["title"]], route)
            self.assertEqual(meta_content(head, 'property="og:description"'), [table[route]["description"]], route)
            self.assertEqual(meta_content(head, 'property="og:type"'), ["website"], route)
            self.assertEqual(meta_content(head, 'property="og:site_name"'), [BRAND["name"]], route)
            self.assertEqual(meta_content(head, 'name="twitter:card"'), ["summary"], route)

    def test_exactly_the_text_only_tags_are_there_and_nothing_that_names_an_address_or_a_picture(self):
        for route in sorted(set(main._SPA_ROUTES) | {"/"}):
            _, head = head_of(route)
            social = set(re.findall(r'<meta (?:property|name)="((?:og|twitter|fb|article|product):[^"]*)"', head))
            self.assertEqual(social, TEXT_SOCIAL_TAGS, route)
            for tag in FORBIDDEN_HEAD_TAGS:
                self.assertNotIn(tag, head, f"{route} carries {tag}, which the owner has not asked for")
            for content in re.findall(r'<meta [^>]*content="([^"]*)"', head):
                self.assertNotRegex(html.unescape(content), r"https?:|//", f"{route}: a meta tag names an address")
            self.assertEqual(len(re.findall(r'<meta name="description"', head)), 1, route)

    def test_an_older_address_is_described_as_the_page_that_replaced_it(self):
        for old, new in (("/portfolio", "/"), ("/hiring", "/environment")):
            self.assertEqual(meta_content(head_of(old)[1], 'name="description"'), meta_content(head_of(new)[1], 'name="description"'), old)

    def test_a_description_with_quotes_and_markup_is_escaped_and_cannot_leave_its_attribute(self):
        shell = ('<head><meta name="description" content="Built" /><meta property="og:title" content="Built" />'
                 '<meta property="og:description" content="Built" /><title>Built</title></head>')
        nasty = 'He said "hi" <script>alert(1)</script> & \'more\''
        with mock.patch.object(main, "_route_meta", return_value={"/a": {"title": nasty, "description": nasty}}):
            page = main._with_page_meta(shell, "/a")
        self.assertNotIn("<script>", page)
        self.assertEqual(len(re.findall(r"<meta ", page)), 3)
        self.assertEqual(meta_content(page, 'name="description"'), [nasty])
        self.assertEqual(meta_content(page, 'property="og:description"'), [nasty])
        self.assertEqual(meta_content(page, 'property="og:title"'), [nasty])
        self.assertIn("<title>He said \"hi\" &lt;script&gt;alert(1)&lt;/script&gt; &amp; 'more'</title>", page)

    def test_a_page_the_table_does_not_know_keeps_the_descriptions_the_shell_was_built_with(self):
        shell = '<head><meta name="description" content="Built" /><meta property="og:description" content="Built" /></head>'
        with mock.patch.object(main, "_route_meta", return_value={"/a": {"title": "T", "description": "D"}}):
            self.assertEqual(main._with_page_meta(shell, "/missing"), shell)
            self.assertEqual(main._with_page_meta(shell, "/a").count('content="D"'), 2)
        # An entry with no description text changes the title alone.
        with mock.patch.object(main, "_route_meta", return_value={"/a": {"title": "T"}}):
            self.assertEqual(main._with_page_meta(shell, "/a"), shell)
        with mock.patch.object(main, "_route_meta", return_value={"/a": "not an entry"}):
            self.assertEqual(main._with_page_meta(shell, "/a"), shell)

    def test_the_home_page_and_an_unknown_path(self):
        _, head = head_of("/")
        self.assertEqual(meta_content(head, 'name="description"'), [BRAND["description"]])
        self.assertEqual(meta_content(head, 'property="og:title"'), [f"{BRAND['name']} | {BRAND['tagline']}"])
        status, _, body = call("/nothing-here", accept="text/html")
        self.assertEqual(status, "404 Not Found")
        self.assertNotIn("og:", body)


if __name__ == "__main__":
    unittest.main()
