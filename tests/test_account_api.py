import io
import json
from wsgiref.util import setup_testing_defaults

from app import account_api, service
from tests.library_fakes import LibraryCase, as_json

VISITOR_AUTH = {"Authorization": "Bearer visitor"}
OTHER_AUTH = {"Authorization": "Bearer visitor2"}
EDITOR_AUTH = {"Authorization": "Bearer editor"}
DATA = {"notes": [{"id": "n1", "title": "Pods", "body": "Restart policy", "updated": 1000}],
        "deleted": {"n0": 900}, "progress": {"kubernetes": {"updated": 1100, "revise": True}}}


def call(method, headers=None, body=None, path="/api/account/data", length=None):
    """One request to the library service; the body is JSON (a dict) or raw bytes."""
    raw = body if isinstance(body, bytes) else (json.dumps(body).encode() if body is not None else b"")
    environ = {"REQUEST_METHOD": method, "PATH_INFO": path, "QUERY_STRING": "", "wsgi.input": io.BytesIO(raw)}
    if raw or length is not None:
        environ["CONTENT_LENGTH"] = str(len(raw) if length is None else length)
    for name, value in (headers or {}).items():
        environ["HTTP_" + name.upper().replace("-", "_")] = value
    setup_testing_defaults(environ)
    environ["wsgi.input"] = io.BytesIO(raw)
    captured = {}

    def start_response(status, response_headers):
        captured["status"], captured["headers"] = status, dict(response_headers)

    chunks = service.app(environ, start_response)
    return captured["status"], captured["headers"], b"".join(chunks)


def put(version, data=DATA, headers=VISITOR_AUTH, **kwargs):
    return as_json(call("PUT", {**headers, "If-Match": str(version)}, {"data": data}, **kwargs))


def get(headers=VISITOR_AUTH):
    return as_json(call("GET", headers))


class AccountApiTest(LibraryCase):
    def test_a_person_who_has_only_signed_in_can_use_it_and_starts_with_nothing_saved(self):
        status, headers, body = get()
        self.assertEqual((status, body), ("200 OK", {"version": 0, "data": None}))
        self.assertEqual(headers["Cache-Control"], "no-store")
        self.assertIn(("any_user", True), [pair for call_ in self.authorize.call_args_list for pair in call_.kwargs.items()])

    def test_an_editor_is_an_account_like_any_other(self):
        self.assertEqual(get(EDITOR_AUTH)[0], "200 OK")

    def test_it_needs_a_valid_sign_in(self):
        for headers, status in (({}, "401 Unauthorized"), ({"Authorization": "Bearer bad"}, "401 Unauthorized"),
                                ({"Authorization": "Bearer busy"}, "429 Too Many Requests"),
                                ({"Authorization": "Bearer down"}, "503 Service Unavailable")):
            for method in ("GET", "DELETE"):
                self.assertEqual(call(method, headers)[0], status, (method, headers))
            self.assertEqual(call("PUT", {**headers, "If-Match": "0"}, {"data": DATA})[0], status, headers)
        self.assertEqual(self.store.objects, {})

    def test_what_is_saved_comes_back_and_the_version_moves_on(self):
        self.assertEqual(put(0)[:3:2], ("200 OK", {"version": 1}))
        self.assertEqual(get()[2], {"version": 1, "data": DATA})
        self.assertEqual(put(1, {"notes": [], "deleted": {}, "progress": {}})[2], {"version": 2})
        self.assertEqual(get()[2]["data"], {"notes": [], "deleted": {}, "progress": {}})

    def test_a_change_made_elsewhere_is_never_overwritten_unseen(self):
        put(0)
        status, _, body = put(0, {"notes": [], "deleted": {}, "progress": {}})
        self.assertEqual((status, body["version"]), ("412 Precondition Failed", 1))
        self.assertEqual(get()[2]["data"], DATA)
        self.assertEqual(put(5)[0], "412 Precondition Failed")

    def test_a_write_says_which_version_it_is_replacing(self):
        for headers in ({}, {"If-Match": "soon"}, {"If-Match": "-1"}, {"If-Match": "1" * 12}):
            status, _, body = as_json(call("PUT", {**VISITOR_AUTH, **headers}, {"data": DATA}))
            self.assertEqual(status, "428 Precondition Required", headers)
        self.assertEqual(self.store.objects, {})

    def test_the_version_may_come_quoted_as_an_etag_is(self):
        self.assertEqual(as_json(call("PUT", {**VISITOR_AUTH, "If-Match": '"0"'}, {"data": DATA}))[0], "200 OK")

    def test_each_account_sees_only_its_own_data(self):
        put(0)
        self.assertEqual(get(OTHER_AUTH)[2], {"version": 0, "data": None})
        put(0, {"notes": [], "deleted": {}, "progress": {}}, headers=OTHER_AUTH)
        self.assertEqual(get()[2]["data"], DATA)
        keys = sorted(self.store.objects)
        self.assertEqual(len(keys), 2)
        self.assertTrue(all(key.startswith("accounts/") and key.endswith(".json") for key in keys))

    def test_the_bucket_holds_no_account_name_in_a_key_or_a_file(self):
        put(0)
        (key, stored), = self.store.objects.items()
        self.assertNotIn("visitor-1", key + stored.decode())

    def test_account_files_cannot_be_reached_through_the_library(self):
        put(0)
        (key,) = self.store.objects
        for path in ("/api/library/files/" + key, "/api/library/files/" + key.removeprefix("accounts/").removesuffix(".json")):
            self.assertEqual(call("GET", EDITOR_AUTH, path=path)[0], "404 Not Found", path)

    def test_only_a_well_formed_body_is_kept(self):
        many = [{} for _ in range(2001)]
        bad = [b"not json", b"[]", b"{}", json.dumps({"data": {}}).encode(), json.dumps({"data": []}).encode(),
               json.dumps({"data": DATA, "extra": 1}).encode(), json.dumps({"data": {**DATA, "other": 1}}).encode(),
               json.dumps({"data": {"notes": {}}}).encode(), json.dumps({"data": {"notes": ["text"]}}).encode(),
               json.dumps({"data": {"notes": many}}).encode(), json.dumps({"data": {"deleted": {"a": "later"}}}).encode(),
               json.dumps({"data": {"deleted": {"a": True}}}).encode(), json.dumps({"data": {"progress": {"p": 1}}}).encode(),
               json.dumps({"data": {"progress": {"p" * 101: {}}}}).encode()]
        for raw in bad:
            status, _, body = as_json(call("PUT", {**VISITOR_AUTH, "If-Match": "0"}, raw))
            self.assertEqual(status, "400 Bad Request", raw[:60])
        self.assertEqual(self.store.objects, {})

    def test_saved_data_has_a_size_limit_and_needs_a_length(self):
        status, _, _ = call("PUT", {**VISITOR_AUTH, "If-Match": "0"}, b"{}", length=account_api.MAX_BYTES + 1)
        self.assertEqual(status, "413 Payload Too Large")
        self.assertEqual(call("PUT", {**VISITOR_AUTH, "If-Match": "0"})[0], "411 Length Required")
        self.assertEqual(call("PUT", {**VISITOR_AUTH, "If-Match": "0"}, b'{"data":', length=50)[0], "400 Bad Request")

    def test_it_can_be_deleted_for_good(self):
        put(0)
        self.assertEqual(as_json(call("DELETE", VISITOR_AUTH))[:3:2], ("200 OK", {"deleted": True}))
        self.assertEqual(self.store.objects, {})
        self.assertEqual(get()[2], {"version": 0, "data": None})
        self.assertEqual(as_json(call("DELETE", VISITOR_AUTH))[0], "200 OK")

    def test_a_deleted_account_can_start_again(self):
        put(0)
        call("DELETE", VISITOR_AUTH)
        self.assertEqual(put(0)[2], {"version": 1})

    def test_storage_trouble_is_an_error_not_an_empty_account(self):
        put(0)
        self.store.down = True
        for method in ("GET", "DELETE"):
            self.assertEqual(call(method, VISITOR_AUTH)[0], "503 Service Unavailable", method)
        self.assertEqual(put(1)[0], "503 Service Unavailable")
        self.store.down = False
        self.assertEqual(get()[2]["version"], 1)

    def test_a_write_that_fails_leaves_what_was_saved(self):
        put(0)
        self.store.fail_put = {"accounts/"}
        self.assertEqual(put(1, {"notes": [], "deleted": {}, "progress": {}})[0], "503 Service Unavailable")
        self.store.fail_put = set()
        self.assertEqual(get()[2]["data"], DATA)

    def test_a_file_that_cannot_be_read_is_never_replaced(self):
        put(0)
        (key,) = self.store.objects
        self.store.objects[key] = b"{not json"
        self.assertEqual(get()[0], "503 Service Unavailable")
        self.assertEqual(put(0)[0], "503 Service Unavailable")
        self.assertEqual(self.store.objects[key], b"{not json")

    def test_nothing_about_a_person_or_what_they_saved_is_logged(self):
        put(0)
        get()
        call("DELETE", VISITOR_AUTH)
        logged = json.dumps([(c.args, c.kwargs) for c in self.log.call_args_list])
        self.assertIn("account.put", logged)
        for secret in ("visitor-1", "Restart policy", "Pods", "Bearer"):
            self.assertNotIn(secret, logged)

    def test_only_the_documented_calls_exist(self):
        self.assertEqual(call("POST", VISITOR_AUTH, {"data": DATA})[0], "405 Method Not Allowed")
        self.assertEqual(call("GET", VISITOR_AUTH, path="/api/account/other")[0], "404 Not Found")
        self.assertEqual(call("GET", VISITOR_AUTH, path="/api/account/data/")[0], "404 Not Found")

    def test_the_library_calls_still_reach_the_library(self):
        self.seed()
        status, _, body = call("GET", {}, path="/api/library/shelf")
        # The library itself answers, and it wants a sign-in for everything it serves.
        self.assertEqual(status[:3], "401")
        self.assertEqual(json.loads(body), {"error": "authentication required"})
        self.assertEqual(call("GET", {}, path="/healthz")[0], "200 OK")
