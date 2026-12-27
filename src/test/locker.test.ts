import { createCipheriv, pbkdf2Sync, randomBytes, webcrypto } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { cleanCode, openLocker } from "@/lib/locker";
import sealed from "@/assets/locker.json";

const make = (code: string) => {
  const salt = randomBytes(16), iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", pbkdf2Sync(code, salt, 1000, 32, "sha256"), iv);
  const data = Buffer.concat([c.update(JSON.stringify([{ title: "A", note: "b" }])), c.final(), c.getAuthTag()]);
  return { v: 1, iterations: 1000, salt: salt.toString("base64"), iv: iv.toString("base64"), data: data.toString("base64") };
};

describe("locker", () => {
  beforeAll(() => { if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, "crypto", { value: webcrypto }); });

  it("opens with the right code, however it is typed", async () => {
    const box = make("abcd2345efgh");
    expect(await openLocker(" .ABCD-2345 efgh. ", box)).toEqual([{ title: "A", note: "b" }]);
    expect(cleanCode(" ABCD-2345 efgh ")).toBe("abcd2345efgh");
  });
  it("stays shut for a wrong code or altered data", async () => {
    const box = make("abcd2345efgh");
    expect(await openLocker("abcd2345efgi", box)).toBeNull();
    const data = Buffer.from(box.data, "base64"); data[0] ^= 1;
    expect(await openLocker("abcd2345efgh", { ...box, data: data.toString("base64") })).toBeNull();
  });
  it("ships a strongly sealed locker that the old code cannot open", async () => {
    expect(sealed.iterations).toBeGreaterThanOrEqual(600_000);
    expect(JSON.stringify(sealed)).not.toMatch(/drive|http|title/i);
    expect(await openLocker("0001", sealed)).toBeNull();
  });
});
