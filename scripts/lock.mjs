#!/usr/bin/env node
/*
 * Fills the locker behind the vault door.
 *   LOCKER_CODE='...' node scripts/lock.mjs items.json
 * items.json is a LockerItem[] (see src/lib/locker.ts). To lock a file, give the item
 * "path", "name" and "type"; it is encrypted into web-tools/locker/ with a key of its own.
 * Never commit items.json or the code. To change the code, run this again with a new one.
 */
import { createCipheriv, pbkdf2Sync, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";

const code = (process.env.LOCKER_CODE ?? "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
if (code.length < 16) throw new Error("LOCKER_CODE must have at least 16 letters or digits: anyone can download the locker and guess at it offline.");
const items = JSON.parse(readFileSync(process.argv[2], "utf8"));
const seal = (key, iv, data) => { const c = createCipheriv("aes-256-gcm", key, iv); return Buffer.concat([c.update(data), c.final(), c.getAuthTag()]); };

const dir = new URL("../web-tools/locker/", import.meta.url);
mkdirSync(dir, { recursive: true });
const old = readdirSync(dir);
const sealed = items.map(({ path, name, type, ...item }) => {
  if (!path) return item;
  const key = randomBytes(32), iv = randomBytes(12), id = `${randomBytes(12).toString("hex")}.bin`;
  writeFileSync(new URL(id, dir), seal(key, iv, readFileSync(path)));
  return { ...item, file: { url: `https://yukeshworks.github.io/yukesh-works/locker/${id}`, key: key.toString("base64"), iv: iv.toString("base64"), name, type } };
});
const salt = randomBytes(16), iv = randomBytes(12), iterations = 1_000_000;
const data = seal(pbkdf2Sync(code, salt, iterations, 32, "sha256"), iv, Buffer.from(JSON.stringify(sealed)));
writeFileSync(new URL("../src/assets/locker.json", import.meta.url), `${JSON.stringify({ v: 1, iterations, salt: salt.toString("base64"), iv: iv.toString("base64"), data: data.toString("base64") }, null, 2)}\n`);
const used = sealed.flatMap(i => (i.file ? [i.file.url.split("/").pop()] : []));
for (const f of old) if (!used.includes(f)) rmSync(new URL(f, dir)); // an item that already has "file" keeps it
console.log(`Locked ${sealed.length} items.`);
