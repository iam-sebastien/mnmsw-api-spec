import gzip
import json
import os
import re
import tempfile
import unittest
from pathlib import Path
from unittest import mock
from wsgiref.util import setup_testing_defaults

from app import main

BRAND = json.loads((Path(__file__).resolve().parent.parent / "web" / "src" / "brand" / "brand.json").read_text())


def call(path="/", query="", method="GET", accept=""):
    """Run one request through the WSGI app; return (status, headers dict, body text)."""
    environ = {"REQUEST_METHOD": method, "PATH_INFO": path, "QUERY_STRING": query}
    if accept:
        environ["HTTP_ACCEPT"] = accept
    setup_testing_defaults(environ)
    captured = {}

    def start_response(status, headers):
        captured["status"] = status
        captured["headers"] = dict(headers)

    body = b"".join(main.app(environ, start_response)).decode("utf-8")
    return captured["status"], captured["headers"], body


def call_bytes(path, method="GET", byte_range="", accept_encoding=""):
    """Like `call`, but keeps the body as bytes, for the video assets, and can send a Range or Accept-Encoding header."""
    environ = {"REQUEST_METHOD": method, "PATH_INFO": path, "QUERY_STRING": ""}
    if byte_range:
        environ["HTTP_RANGE"] = byte_range
    if accept_encoding:
        environ["HTTP_ACCEPT_ENCODING"] = accept_encoding
    setup_testing_defaults(environ)
    captured = {}

    def start_response(status, headers):
        captured["status"] = status
        captured["headers"] = dict(headers)

    body = b"".join(main.app(environ, start_response))
    return captured["status"], captured["headers"], body


class FakeResponse:
    def __init__(self, payload, status=200):
        self.payload = payload
        self.status = status

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def read(self, _limit=-1):
        return self.payload


class AppTest(unittest.TestCase):
    def setUp(self):
        main.reset_counters()

    def test_root_reports_service_and_version(self):
        with mock.patch.dict(os.environ, {"APP_VERSION": "1.2.3"}):
            status, _, body = call("/")
        self.assertEqual(status, "200 OK")
        self.assertEqual(json.loads(body), {"service": "mnmsw-api-spec", "version": "1.2.3"})

    def test_browser_root_serves_the_portfolio(self):
        status, headers, body = call("/", accept="text/html,application/xhtml+xml")
        self.assertEqual(status, "200 OK")
        self.assertIn("text/html", headers["Content-Type"])
        self.assertIn("<div id=\"root\"></div>", body)
        self.assertIn(f"<title>{BRAND['name']} | {BRAND['tagline']}</title>", body)
        self.assertIn('href="/ui/favicon.svg"', body)

    def test_version_api_keeps_the_machine_contract(self):
        with mock.patch.dict(os.environ, {"APP_VERSION": "1.2.3"}):
            status, _, body = call("/api/version")
        self.assertEqual(status, "200 OK")
        self.assertEqual(json.loads(body), {"service": "mnmsw-api-spec", "version": "1.2.3"})

    def test_portfolio_asset_is_available(self):
        status, headers, body = call("/assets/ci-to-cd-boundary.svg")
        self.assertEqual(status, "200 OK")
        self.assertIn("image/svg+xml", headers["Content-Type"])
        self.assertIn("<svg", body)

    def test_detailed_cluster_architecture_image_is_not_publicly_served(self):
        environ = {
            "REQUEST_METHOD": "GET",
            "PATH_INFO": "/assets/cluster-architecture.png",
            "QUERY_STRING": "",
        }
        setup_testing_defaults(environ)
        captured = {}

        def start_response(status, headers):
            captured["status"] = status
            captured["headers"] = dict(headers)

        body = b"".join(main.app(environ, start_response))
        self.assertEqual(captured["status"], "404 Not Found")
        self.assertEqual(json.loads(body.decode("utf-8")), {"error": "not found"})

    def test_brand_icon_asset_is_available(self):
        status, headers, body = call("/assets/platform-mark.svg")
        self.assertEqual(status, "200 OK")
        self.assertIn("image/svg+xml", headers["Content-Type"])
        self.assertIn("<svg", body)

    def test_hero_clip_is_served_as_video_in_both_codecs(self):
        for name, content_type in (("eagle-flight.mp4", "video/mp4"), ("eagle-flight.webm", "video/webm")):
            status, headers, body = call_bytes("/assets/" + name)
            self.assertEqual(status, "200 OK", name)
            self.assertEqual(headers["Content-Type"], content_type)
            self.assertEqual(headers["Accept-Ranges"], "bytes")
            self.assertEqual(int(headers["Content-Length"]), len(body))
            self.assertEqual(body, (Path(main.__file__).parent / "static" / "assets" / name).read_bytes())

    def test_asset_byte_ranges_answer_partial_content(self):
        path = "/assets/eagle-flight.mp4"
        whole = call_bytes(path)[2]
        size = len(whole)
        cases = {
            "bytes=0-99": (0, 99),
            "bytes=100-": (100, size - 1),
            "bytes=-10": (size - 10, size - 1),
            f"bytes={size - 5}-{size + 500}": (size - 5, size - 1),
        }
        for header, (first, last) in cases.items():
            status, headers, body = call_bytes(path, byte_range=header)
            self.assertEqual(status, "206 Partial Content", header)
            self.assertEqual(headers["Content-Range"], f"bytes {first}-{last}/{size}", header)
            self.assertEqual(int(headers["Content-Length"]), last - first + 1, header)
            self.assertEqual(body, whole[first:last + 1], header)

    def test_asset_range_beyond_the_file_is_not_satisfiable(self):
        path = "/assets/eagle-flight.webm"
        size = len(call_bytes(path)[2])
        for header in (f"bytes={size}-", "bytes=-0", "bytes=99999999999-"):
            status, headers, body = call_bytes(path, byte_range=header)
            self.assertEqual(status, "416 Range Not Satisfiable", header)
            self.assertEqual(headers["Content-Range"], f"bytes */{size}", header)
            self.assertEqual(body, b"", header)

    def test_asset_range_that_is_not_a_single_valid_range_serves_the_whole_file(self):
        path = "/assets/eagle-flight.mp4"
        whole = call_bytes(path)[2]
        for header in ("bytes=0-1,5-6", "bytes=5-1", "items=0-9", "bytes=-", "garbage"):
            status, _, body = call_bytes(path, byte_range=header)
            self.assertEqual(status, "200 OK", header)
            self.assertEqual(body, whole, header)

    def test_asset_head_with_a_range_sends_headers_only(self):
        status, headers, body = call_bytes("/assets/eagle-flight.mp4", method="HEAD", byte_range="bytes=0-9")
        self.assertEqual(status, "206 Partial Content")
        self.assertEqual(headers["Content-Length"], "10")
        self.assertEqual(body, b"")

    def test_a_pdf_is_served_as_a_pdf_and_a_range_of_it_is_read_from_the_file(self):
        with tempfile.TemporaryDirectory() as folder:
            (Path(folder) / "assets").mkdir()
            book = bytes(range(256)) * 40
            (Path(folder) / "assets" / "book-test.pdf").write_bytes(book)
            with mock.patch.object(main, "_STATIC_DIR", Path(folder)):
                status, headers, body = call_bytes("/assets/book-test.pdf")
                self.assertEqual((status, headers["Content-Type"], body), ("200 OK", "application/pdf", book))
                self.assertEqual(headers["Accept-Ranges"], "bytes")
                self.assertNotIn("Content-Encoding", headers)
                # Chrome draws a blank page for a PDF sent with require-corp; every other protection stays.
                self.assertNotIn("Cross-Origin-Embedder-Policy", headers)
                for name in ("Content-Security-Policy", "X-Content-Type-Options", "X-Frame-Options", "Cross-Origin-Resource-Policy"):
                    self.assertIn(name, headers, name)

                status, headers, body = call_bytes("/assets/book-test.pdf", byte_range="bytes=300-399")
                self.assertEqual(status, "206 Partial Content")
                self.assertEqual(headers["Content-Range"], f"bytes 300-399/{len(book)}")
                self.assertEqual(body, book[300:400])

                status, _, body = call_bytes("/assets/book-test.pdf", byte_range="bytes=-16")
                self.assertEqual((status, body), ("206 Partial Content", book[-16:]))

                status, headers, body = call_bytes("/assets/book-test.pdf", byte_range=f"bytes={len(book)}-")
                self.assertEqual((status, body), ("416 Range Not Satisfiable", b""))
                self.assertEqual(headers["Content-Range"], f"bytes */{len(book)}")

    def test_a_jpeg_cheatsheet_is_served_as_an_image(self):
        with tempfile.TemporaryDirectory() as folder:
            (Path(folder) / "assets").mkdir()
            (Path(folder) / "assets" / "book-test.jpg").write_bytes(b"\xff\xd8\xff" + bytes(2000))
            with mock.patch.object(main, "_STATIC_DIR", Path(folder)):
                status, headers, body = call_bytes("/assets/book-test.jpg")
                self.assertEqual((status, headers["Content-Type"], len(body)), ("200 OK", "image/jpeg", 2003))
                self.assertEqual(headers["Cross-Origin-Embedder-Policy"], "require-corp")

    def test_content_security_policy_allows_same_origin_media_only(self):
        for path in ("/assets/eagle-flight.mp4", "/about"):
            policy = call_bytes(path)[1]["Content-Security-Policy"]
            self.assertIn("media-src 'self';", policy, path)
            self.assertTrue(policy.startswith("default-src 'none';"), path)

    def test_removed_pages_are_not_served(self):
        for path in ("/explore", "/decisions", "/journal", "/resume"):
            self.assertEqual(call(path)[0], "404 Not Found", path)

    def test_legacy_static_html_files_are_not_public_routes(self):
        for path in ("/index.html", "/projects.html", "/architecture.html"):
            self.assertEqual(call(path)[0], "404 Not Found", path)

    def test_public_and_private_routes_use_the_react_application_shell(self):
        for path in ("/portfolio", "/environment", "/skills", "/about", "/hiring",
                     "/interview", "/dashboard", "/ops"):
            status, headers, body = call(path)
            self.assertEqual(status, "200 OK", path)
            self.assertIn("text/html", headers["Content-Type"], path)
            self.assertIn('<div id="root"></div>', body, path)

    def test_the_pages_that_were_deleted_are_a_404_and_are_not_sent_the_shell(self):
        for path in ("/live", "/kubernetes", "/ci-cd", "/devsecops", "/observability", "/search", "/learn/kubernetes-services",
                     "/kubernetes/restore-drill", "/security", "/work/platform", "/work/delivery", "/work/observability",
                     "/ci-cd/run", "/devsecops/admission", "/kubernetes/inventory", "/interview-qa",
                     "/architecture", "/flow", "/work", "/projects", "/docs"):
            status, headers, body = call(path, accept="text/html")
            self.assertEqual(status, "404 Not Found", path)
            self.assertNotIn('<div id="root"></div>', body, path)

    def test_public_web_process_does_not_mount_private_operations_api(self):
        status, _, body = call("/api/ops/overview")
        self.assertEqual(status, "404 Not Found")
        self.assertEqual(json.loads(body), {"error": "not found"})

    def test_public_live_status_is_sanitized_from_the_internal_read_only_api(self):
        source_payload = json.dumps({
            "status": "healthy",
            "checked_at": "2026-12-19T12:00:00Z",
            "nodes": [{"name": "internal-node"}],
            "metrics": {"cpu_cores": 99},
            "applications": [
                {"name": "vault", "project": "platform", "namespace": "vault", "sync": "Synced", "health": "Healthy",
                 "auto": True, "repo": "https://internal.example/repo"},
                {"name": "host.example.internal", "sync": "Synced", "health": "Healthy"},
            ],
        }).encode()
        with mock.patch.dict(os.environ, {
            "DASHBOARD_API_PUBLIC_URL": "http://platform-lab-api.app-dev.svc:8081/api/public/status",
        }), mock.patch("app.main.build_opener") as build_opener:
            build_opener.return_value.open.return_value = FakeResponse(source_payload)
            status, _, body = call("/api/public/status")

        self.assertEqual(status, "200 OK")
        self.assertEqual(json.loads(body), {
            "status": "healthy",
            "checked_at": "2026-12-19T12:00:00Z",
            "applications": [{"name": "vault", "project": "platform", "namespace": "vault", "sync": "Synced",
                              "health": "Healthy", "auto": True}],
        })
        self.assertNotIn("internal", body)
        build_opener.return_value.open.assert_called_once()

    def test_public_live_status_rejects_malformed_freshness_and_external_upstreams(self):
        invalid_time = json.dumps({"status": "healthy", "checked_at": "not-a-dateZ"}).encode()
        with mock.patch.dict(os.environ, {
            "DASHBOARD_API_PUBLIC_URL": "http://platform-lab-api.app-dev.svc:8081/api/public/status",
        }), mock.patch("app.main.build_opener") as build_opener:
            build_opener.return_value.open.return_value = FakeResponse(invalid_time)
            status, _, body = call("/api/public/status")
        self.assertEqual(status, "200 OK")
        self.assertEqual(json.loads(body), {"status": "unavailable", "checked_at": None})

        with mock.patch.dict(os.environ, {
            "DASHBOARD_API_PUBLIC_URL": "http://untrusted.example/api/public/status",
        }), mock.patch("app.main.build_opener") as build_opener:
            _, _, body = call("/api/public/status")
        self.assertEqual(json.loads(body), {"status": "unavailable", "checked_at": None})
        build_opener.assert_not_called()

    def test_built_frontend_assets_are_served_and_traversal_is_rejected(self):
        asset_root = Path(main._UI_DIR) / "assets"
        scripts = sorted(asset_root.glob("index-*.js"))
        self.assertTrue(scripts, "build the React bundle before running the Python suite")
        route = "/ui/" + scripts[0].relative_to(main._UI_DIR).as_posix()
        status, headers, body = call(route)
        self.assertEqual(status, "200 OK")
        self.assertTrue(headers["Content-Type"].startswith("text/javascript"))
        self.assertTrue(body)

        status, _, body = call("/ui/../../app/main.py")
        self.assertEqual(status, "404 Not Found")
        self.assertEqual(json.loads(body), {"error": "not found"})

    def test_text_assets_are_sent_compressed_when_the_client_allows_it(self):
        scripts = sorted((Path(main._UI_DIR) / "assets").glob("index-*.js"))
        self.assertTrue(scripts, "build the React bundle before running the Python suite")
        route = "/ui/assets/" + scripts[0].name
        original = scripts[0].read_bytes()

        status, headers, body = call_bytes(route, accept_encoding="gzip, deflate, br")
        self.assertEqual(status, "200 OK")
        self.assertEqual(headers["Content-Encoding"], "gzip")
        self.assertEqual(headers["Vary"], "Accept-Encoding")
        self.assertEqual(headers["Content-Length"], str(len(body)))
        self.assertLess(len(body), len(original) // 2)
        self.assertEqual(gzip.decompress(body), original)
        self.assertEqual(headers["Cache-Control"], "public, max-age=31536000, immutable")  # a file named by its hash; compression does not change what the browser may keep
        self.assertTrue(headers["Content-Type"].startswith("text/javascript"))

        again = call_bytes(route, accept_encoding="gzip")[2]
        self.assertEqual(again, body)  # the same bytes every time, so a cache or a hash can rely on them

    def test_text_assets_are_sent_as_they_are_when_the_client_does_not_allow_gzip(self):
        scripts = sorted((Path(main._UI_DIR) / "assets").glob("index-*.js"))
        route = "/ui/assets/" + scripts[0].name
        for accept in ("", "identity", "gzip;q=0", "br, deflate"):
            with self.subTest(accept=accept):
                _, headers, body = call_bytes(route, accept_encoding=accept)
                self.assertNotIn("Content-Encoding", headers)
                self.assertEqual(headers["Vary"], "Accept-Encoding")
                self.assertEqual(body, scripts[0].read_bytes())

    def test_files_that_are_already_compressed_are_never_compressed_again(self):
        fonts = sorted((Path(main._UI_DIR) / "assets").glob("*.woff2"))
        self.assertTrue(fonts, "the build includes the body font")
        _, headers, body = call_bytes("/ui/assets/" + fonts[0].name, accept_encoding="gzip")
        self.assertNotIn("Content-Encoding", headers)
        self.assertNotIn("Vary", headers)
        self.assertEqual(body, fonts[0].read_bytes())

    def test_a_head_request_describes_the_compressed_body_and_sends_none(self):
        scripts = sorted((Path(main._UI_DIR) / "assets").glob("index-*.js"))
        route = "/ui/assets/" + scripts[0].name
        _, get_headers, get_body = call_bytes(route, accept_encoding="gzip")
        _, head_headers, head_body = call_bytes(route, method="HEAD", accept_encoding="gzip")
        self.assertEqual(head_body, b"")
        self.assertEqual(head_headers["Content-Length"], get_headers["Content-Length"])
        self.assertEqual(head_headers["Content-Encoding"], "gzip")

    def test_small_files_and_byte_ranges_are_left_alone(self):
        with tempfile.TemporaryDirectory() as folder:
            assets = Path(folder) / "assets"
            assets.mkdir()
            (assets / "big.svg").write_text("<svg>" + "<path d='M0 0L9 9'/>" * 200 + "</svg>", encoding="utf-8")
            (assets / "tiny.svg").write_text("<svg/>", encoding="utf-8")
            with mock.patch.object(main, "_STATIC_DIR", Path(folder)):
                _, headers, body = call_bytes("/assets/big.svg", accept_encoding="gzip")
                self.assertEqual(headers["Content-Encoding"], "gzip")
                self.assertEqual(gzip.decompress(body), (assets / "big.svg").read_bytes())

                status, headers, body = call_bytes("/assets/big.svg", byte_range="bytes=0-9", accept_encoding="gzip")
                self.assertEqual(status, "206 Partial Content")
                self.assertNotIn("Content-Encoding", headers)
                self.assertEqual(body, (assets / "big.svg").read_bytes()[:10])

                _, headers, body = call_bytes("/assets/tiny.svg", accept_encoding="gzip")
                self.assertNotIn("Content-Encoding", headers)
                self.assertEqual(body, b"<svg/>")

    def test_accept_encoding_is_read_the_way_browsers_write_it(self):
        accepted = ["gzip", "gzip, deflate, br", "br;q=1.0, gzip;q=0.5", "GZIP", "x-gzip", "deflate, gzip;q=1"]
        refused = ["", "identity", "gzip;q=0", "gzip; q=0.0", "br, deflate", "gzip;q=nope", "gzipped"]
        for header in accepted:
            self.assertTrue(main._accepts_gzip(header), header)
        for header in refused:
            self.assertFalse(main._accepts_gzip(header), header)
        self.assertFalse(main._accepts_gzip(None))

    def test_public_frontend_bundle_names_only_the_reviewer_services_and_the_sign_in_host(self):
        # The Explore environment page opens the four reviewer services directly (content/architecture.ts, SERVICE_CARDS),
        # so those four addresses are in the public bundle on purpose; the public repositories document them already.
        # Nothing else private may be: no other lab host, no tailnet name, no numeric address.
        scripts = list(Path(main._UI_DIR).rglob("*.js"))
        self.assertTrue(scripts, "build the React bundle before running the Python suite")
        bundle = "\n".join(script.read_text(encoding="utf-8") for script in scripts)
        allowed = {
            "homepage.lab.internal", "argocd.lab.internal", "jenkins.lab.internal", "grafana.lab.internal",
            "keycloak.lab.internal",  # the one issuer the sign-in code accepts (web/src/auth/config.ts)
        }
        found = set(re.findall(r"[a-z0-9-]+(?:\.[a-z0-9-]+)*\.lab\.internal", bundle))
        self.assertEqual(found - allowed, set(), "an unexpected private host is in the public bundle")
        # The sign-in code checks a tailnet name by its suffix; no complete tailnet host name may appear.
        self.assertIsNone(re.search(r"[a-z0-9-]+\.[a-z0-9-]+\.ts\.net", bundle))
        self.assertIsNone(re.search(r"\b10\.10\.\d{1,3}\.\d{1,3}\b", bundle))
        for host in ("homepage.lab.internal", "argocd.lab.internal", "jenkins.lab.internal", "grafana.lab.internal"):
            self.assertIn(f"https://{host}/", bundle, host)

    def test_public_live_status_is_unavailable_without_an_integration(self):
        with mock.patch.dict(os.environ, {"DASHBOARD_API_PUBLIC_URL": ""}):
            status, _, body = call("/api/public/status")

        self.assertEqual(status, "200 OK")
        self.assertEqual(json.loads(body), {"status": "unavailable", "checked_at": None})

    def test_dashboard_config_exposes_only_public_oidc_settings(self):
        with mock.patch.dict(os.environ, {
            "OIDC_ISSUER": "https://keycloak.lab.internal/realms/homelab",
            "OIDC_CLIENT_ID": "platform-lab",
            "OIDC_CLIENT_SECRET": "must-not-be-exposed",
        }, clear=True):
            status, _, body = call("/api/config")

        self.assertEqual(status, "200 OK")
        self.assertEqual(json.loads(body), {
            "oidc_issuer": "https://keycloak.lab.internal/realms/homelab",
            "oidc_client_id": "platform-lab",
        })

    def test_version_defaults_to_dev(self):
        with mock.patch.dict(os.environ, clear=True):
            self.assertEqual(main.version(), "dev")

    def test_healthz(self):
        status, headers, body = call("/healthz")
        self.assertEqual(status, "200 OK")
        self.assertEqual(body, "ok\n")
        self.assertTrue(headers["Content-Type"].startswith("text/plain"))

    def test_robots_txt_lets_crawlers_read_the_public_pages_and_names_no_host_or_sitemap(self):
        status, headers, body = call("/robots.txt")
        self.assertEqual(status, "200 OK")
        self.assertTrue(headers["Content-Type"].startswith("text/plain"))
        self.assertEqual(body, "User-agent: *\nAllow: /\n")
        for forbidden in ("Sitemap", "Host", "http", "bashdojo", "dashboard", "/ops", "Disallow"):
            self.assertNotIn(forbidden, body)
        self.assertEqual(headers["Cache-Control"], "no-cache")
        self.assertEqual(headers["X-Content-Type-Options"], "nosniff")
        self.assertEqual(call("/robots.txt", method="HEAD")[2], "")
        self.assertEqual(call("/robots.txt", method="POST")[0], "405 Method Not Allowed")

    def test_greet_default_and_named(self):
        self.assertEqual(json.loads(call("/api/greet")[2]), {"message": "Hello, world!"})
        self.assertEqual(json.loads(call("/api/greet", "name=Ada+Lovelace")[2]), {"message": "Hello, Ada Lovelace!"})

    def test_greet_rejects_bad_names(self):
        for query in ("name=", "name=" + "a" * 41, "name=<script>alert(1)</script>", "name=a%0Ab", "name=abc%0A", "name=a;b"):
            status, _, body = call("/api/greet", query)
            self.assertEqual(status, "400 Bad Request", query)
            self.assertIn("error", json.loads(body))

    def test_greet_accepts_the_longest_name(self):
        self.assertEqual(call("/api/greet", "name=" + "a" * 40)[0], "200 OK")

    def test_unknown_path_is_404(self):
        status, _, body = call("/nope")
        self.assertEqual(status, "404 Not Found")
        self.assertEqual(json.loads(body), {"error": "not found"})

    def test_other_methods_are_405_with_allow(self):
        for method in ("POST", "PUT", "DELETE", "PATCH"):
            status, headers, _ = call("/", method=method)
            self.assertEqual(status, "405 Method Not Allowed", method)
            self.assertEqual(headers["Allow"], "GET, HEAD")

    def test_head_has_headers_and_no_body(self):
        status, headers, body = call("/", method="HEAD")
        self.assertEqual(status, "200 OK")
        self.assertEqual(body, "")
        self.assertGreater(int(headers["Content-Length"]), 0)
        self.assertEqual(call("/healthz", method="HEAD")[2], "")
        self.assertEqual(call("/api/greet", method="HEAD")[2], "")
        self.assertEqual(call("/api/public/status", method="HEAD")[2], "")
        self.assertEqual(call("/api/config", method="HEAD")[2], "")
        self.assertEqual(call("/metrics", method="HEAD")[2], "")

    def test_every_response_carries_the_security_headers(self):
        cases = [call("/"), call("/healthz"), call("/api/greet"), call("/api/greet", "name="),
                 call("/api/public/status"), call("/api/config"), call("/metrics"), call("/nope"),
                 call("/", method="POST")]
        for status, headers, _ in cases:
            for name, value in main.SECURITY_HEADERS:
                self.assertEqual(headers.get(name), value, "%s on %s" % (name, status))

    def test_metrics_count_requests_by_route_and_code(self):
        call("/")
        call("/")
        call("/api/greet", "name=")
        call("/random-probe-1")
        call("/random-probe-2")
        with mock.patch.dict(os.environ, {"APP_VERSION": "9.9"}):
            status, headers, body = call("/metrics")
        self.assertEqual(status, "200 OK")
        self.assertIn("version=0.0.4", headers["Content-Type"])
        self.assertIn('sample_app_requests_total{route="/",code="200"} 2', body)
        self.assertIn('sample_app_requests_total{route="/api/greet",code="400"} 1', body)
        # Unknown paths share one label, so probing cannot grow the series without limit.
        self.assertIn('sample_app_requests_total{route="other",code="404"} 2', body)
        self.assertNotIn("random-probe", body)
        self.assertIn('sample_app_info{version="9.9"} 1', body)
        self.assertTrue(body.endswith("\n"))

    def test_asset_probes_do_not_create_unbounded_metric_labels(self):
        call("/assets/probe-one.svg")
        call("/assets/probe-two.svg")
        call("/ui/probe-one.js")
        call("/ui/probe-two.js")
        _, _, body = call("/metrics")

        self.assertNotIn("probe-one", body)
        self.assertNotIn("probe-two", body)
        self.assertIn('route="assets"', body)
        self.assertIn('route="ui"', body)

    def test_metrics_escape_version_label(self):
        with mock.patch.dict(os.environ, {"APP_VERSION": 'release"\\\nnext'}):
            _, _, body = call("/metrics")

        self.assertIn('sample_app_info{version="release\\"\\\\\\nnext"} 1', body)


if __name__ == "__main__":
    unittest.main()
