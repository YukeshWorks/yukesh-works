import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appFile, DOWNLOADS, movedDownload } from "@/lib/downloads";

const local = (url: string) => url.replace("https://github.com/YukeshWorks/yukesh-works/raw/main/", "");

describe("app downloads", () => {
  it("has every file behind a button, small enough for GitHub", () => {
    for (const f of Object.values(DOWNLOADS)) expect(statSync(local(appFile(f))).size).toBeLessThan(100 * 1024 * 1024);
  });
  it("sends old links to the file's new place", () => {
    const old = {
      "/yukesh-works/downloads/BL1NK.apk": "BL1NK-Island-1.23.apk",
      "/yukesh-works/nova/NOVA-1.0.apk": "NOVA-2.2.apk", "/yukesh-works/nova/NOVA-2.2.apk": "NOVA-2.2.apk",
      "/yukesh-works/docuflow/DocuFlow-1.2.0.apk": "DocuFlow-1.3.0.apk", "/yukesh-works/my-gallery/MyGallery-2.1.apk": "MyGallery-2.4.apk",
      "/yukesh-works/downloads/mycloudpc/MyCloudPC-2.0.apk": "MyCloudPC-2.0.apk", "/downloads/pulsedeck/PulseDeck-Android-2.3.apk": "PulseDeck-Android-2.8.apk",
    };
    for (const [from, to] of Object.entries(old)) { expect(movedDownload(from)).toBe(appFile(to)); expect(existsSync(local(appFile(to)))).toBe(true); }
  });
  it("leaves every other address alone", () => {
    for (const p of ["/", "/apps", "/yukesh-works/", "/nova/", "/NOVA-9.apk", "/downloads/pulsedeck/PulseDeck-AOD-1.4.apk", "/constructor"]) expect(movedDownload(p)).toBeNull();
  });
  it("only redirects on Vercel to files that exist", () => {
    const { redirects } = JSON.parse(readFileSync("vercel.json", "utf8")) as { redirects: { destination: string }[] };
    const files = redirects.map(r => r.destination).filter(d => d.includes("/app-files/"));
    expect(files.length).toBeGreaterThan(8);
    for (const d of files) expect(existsSync(local(d))).toBe(true);
  });
});
