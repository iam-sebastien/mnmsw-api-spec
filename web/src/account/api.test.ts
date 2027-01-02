import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountError, deleteAccount, getAccount, putAccount } from "./api";
import { emptyData } from "./data";

const reply = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
afterEach(() => vi.unstubAllGlobals());

function stub(fn: (url: string, init: RequestInit) => Promise<Response>) {
  const mock = vi.fn(fn);
  vi.stubGlobal("fetch", mock);
  return mock;
}

describe("the account service's calls", () => {
  it("reads what is saved with the person's own token, never cached", async () => {
    const fetcher = stub(() => reply(200, { version: 3, data: { notes: [{ id: "a", title: "T", body: "B", updated: 1 }], deleted: {}, progress: {} } }));
    const remote = await getAccount("tok");
    expect(remote.version).toBe(3);
    expect(remote.data!.notes[0]!.id).toBe("a");
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe("/api/account/data");
    expect(init.cache).toBe("no-store");
    expect(init.headers).toMatchObject({ Authorization: "Bearer tok" });
  });

  it("reads nothing saved as no data", async () => {
    stub(() => reply(200, { version: 0, data: null }));
    expect(await getAccount("tok")).toEqual({ version: 0, data: null });
  });

  it("does not trust an answer it cannot read", async () => {
    for (const body of [{}, { version: -1, data: null }, { version: 1.5, data: null }, { version: "1", data: null }]) {
      stub(() => reply(200, body));
      await expect(getAccount("tok")).rejects.toMatchObject({ status: 502 });
    }
  });

  it("saves with the version it read and says what the new version is", async () => {
    const fetcher = stub(() => reply(200, { version: 4 }));
    expect(await putAccount("tok", 3, emptyData())).toBe(4);
    const [, init] = fetcher.mock.calls[0]!;
    expect(init.method).toBe("PUT");
    expect(init.headers).toMatchObject({ "If-Match": "3", "Content-Type": "application/json", Authorization: "Bearer tok" });
    expect(JSON.parse(init.body as string)).toEqual({ data: emptyData() });
  });

  it("reports a refused save with the service's words and, for a 412, the version that is there now", async () => {
    stub(() => reply(412, { error: "the saved data changed since you read it", version: 7 }));
    await expect(putAccount("tok", 3, emptyData())).rejects.toMatchObject({ status: 412, version: 7, message: "the saved data changed since you read it" });
    stub(() => Promise.resolve(new Response("<html>", { status: 502 })));
    await expect(getAccount("tok")).rejects.toMatchObject({ status: 502, message: "The account service answered 502." });
  });

  it("says status 0 when there is no answer at all", async () => {
    stub(() => Promise.reject(new TypeError("network")));
    for (const call of [() => getAccount("t"), () => putAccount("t", 0, emptyData()), () => deleteAccount("t")]) {
      await expect(call()).rejects.toBeInstanceOf(AccountError);
      await expect(call()).rejects.toMatchObject({ status: 0 });
    }
  });

  it("deletes with a DELETE and reports a refusal", async () => {
    const fetcher = stub(() => reply(200, { deleted: true }));
    await deleteAccount("tok");
    expect(fetcher.mock.calls[0]![1].method).toBe("DELETE");
    stub(() => reply(401, { error: "authentication required" }));
    await expect(deleteAccount("tok")).rejects.toMatchObject({ status: 401 });
  });
});
