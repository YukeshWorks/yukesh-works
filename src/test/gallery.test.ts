import { webcrypto } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanToken, fileName, findOwner, forgetConnection, loadConnection, readIndex, saveConnection } from "@/lib/gallery";
import { POST } from "../../api/telegram-file.js";

const TOKEN = `123456:${"A".repeat(35)}`;
const base = { file_id: "f", name: "a", caption: "", size: 10, created: 1_700_000_000, thumb: "t", mime: "", dur: 0 };
const list = (...items: object[]) => readIndex(JSON.stringify({ storage_bot: 1, items }));

describe("gallery list", () => {
  it("sorts items the way the phone app does, newest first, without the bin", () => {
    const r = list(
      { ...base, unique_id: "1", kind: "photo", caption: "#Goa_trip sunset", fav: true },
      { ...base, unique_id: "2", kind: "document", name: "clip.MP4", created: 1_800_000_000 },
      { ...base, unique_id: "3", kind: "document", name: "x.pdf", mime: "application/pdf", created: 1 },
      { ...base, unique_id: "4", kind: "photo", bin: 5 },
    );
    expect(r.map(i => [i.id, i.type])).toEqual([["2", "video"], ["1", "photo"], ["3", "file"]]);
    expect(r[1]).toMatchObject({ fav: true, albums: ["goa_trip"] });
    expect(r[1].search).toContain("goa trip");
  });
  it("knows split files from ones Telegram won't give back", () => {
    const [a, b] = list({ ...base, unique_id: "1", kind: "document", size: 3e7, parts: ["p1", "p2"], created: 2 }, { ...base, unique_id: "2", kind: "video", size: 3e7, created: 1 });
    expect([a.parts, a.tooBig, b.tooBig]).toEqual([["p1", "p2"], false, true]);
  });
  it("refuses other files and names saves sensibly", () => {
    expect(() => readIndex('{"items":[]}')).toThrow();
    const [a] = list({ ...base, unique_id: "1", kind: "photo", name: "beach/day" });
    expect(fileName(a)).toBe("beach_day.jpg");
  });
});

describe("connecting", () => {
  beforeAll(() => { if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, "crypto", { value: webcrypto }); });
  it("finds a token in pasted text and only accepts the one-time code from a private chat", () => {
    expect(cleanToken(` Use this token: ${TOKEN}\n`)).toBe(TOKEN);
    expect(cleanToken("hello")).toBeNull();
    const m = (id: number, t: string, type = "private") => ({ message: { text: t, chat: { type }, from: { id } } });
    expect(findOwner([m(1, "/start"), m(2, "/start other"), m(3, "/start abc", "group"), m(4, "/start abc")], "abc")).toBe(4);
  });
  it("stores the token encrypted", async () => {
    const key = Buffer.alloc(32, 7).toString("base64");
    await saveConnection(key, { token: TOKEN, owner: 5, bot: "b" });
    expect(localStorage.getItem("vault-gallery")).not.toContain("AAAA");
    expect(await loadConnection(key)).toEqual({ token: TOKEN, owner: 5, bot: "b" });
    expect(await loadConnection(Buffer.alloc(32, 8).toString("base64"))).toBeNull();
    forgetConnection();
    expect(await loadConnection(key)).toBeNull();
  });
});

describe("file relay", () => {
  afterEach(() => vi.unstubAllGlobals());
  const ask = (body: unknown, origin = "https://yukeshworks.github.io") =>
    POST({ url: "https://site.test/api/telegram-file", headers: new Map([["origin", origin], ["host", "site.test"]]), text: async () => JSON.stringify(body) });
  it("passes on Telegram files only, for this site only", async () => {
    const get = vi.fn(async (_url: string) => new Response("data"));
    vi.stubGlobal("fetch", get);
    const ok = await ask({ token: TOKEN, path: "documents/file_1.json" });
    expect([ok.status, await ok.text(), ok.headers.get("access-control-allow-origin")]).toEqual([200, "data", "https://yukeshworks.github.io"]);
    expect(get.mock.calls[0][0]).toBe(`https://api.telegram.org/file/bot${TOKEN}/documents/file_1.json`);
    for (const path of ["../x", "a/../../b", "//evil.com/x", "a/b?c", "a", 5]) expect((await ask({ token: TOKEN, path })).status).toBe(400);
    expect((await ask({ token: "x", path: "a/b" })).status).toBe(400);
    expect((await ask({ token: TOKEN, path: "a/b" }, "https://evil.com")).status).toBe(403);
    expect(get).toHaveBeenCalledTimes(1);
  });
});
