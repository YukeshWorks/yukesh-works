// Heavy files, so only the GitHub Pages build serves these (see deploy-pages.yml).
export const WEB_TOOLS_URL = "https://yukeshworks.github.io/yukesh-works/";

// Big app files live in app-files/ and download straight from the GitHub project, because GitHub Pages
// limits a site to about 1 GB. GitHub refuses single files of 100 MB or more.
const APP_FILES = "https://github.com/YukeshWorks/yukesh-works/raw/main/app-files/";
export const DOWNLOADS = {
  bl1nk: "BL1NK-Island-1.31.apk",
  docuflow: "DocuFlow-1.3.0.apk",
  gallery: "MyGallery-2.4.apk",
  jarvisWindows: "JARVIS-Speaker-Windows-Setup.exe",
  myCloudPc: "MyCloudPC-2.2.apk",
  nova: "NOVA-2.2.apk",
  pulseAndroid: "PulseDeck-Android-2.8.apk",
  pulseExtension: "PulseDeck-Extension.zip",
  pulseSource: "PulseDeck-Source.zip",
  pulseWindows: "PulseDeck-Windows-Setup.exe",
} as const;
export const appFile = (file: string) => APP_FILES + file;
export const MY_GALLERY_APK = appFile(DOWNLOADS.gallery);

/** Links shared for older versions give the current one. */
const OLDER: [RegExp, string][] = [
  [/^BL1NK(-Island-1\.2[234])?\.apk$/, DOWNLOADS.bl1nk],
  [/^DocuFlow-1\.2\.0\.apk$/, DOWNLOADS.docuflow],
  [/^MyGallery-2\.[0-3]\.apk$/, DOWNLOADS.gallery],
  [/^NOVA-(1\.0|1\.0\.1|2\.0|2\.1)\.apk$/, DOWNLOADS.nova],
  [/^PulseDeck-Android-2\.[0-7]\.apk$/, DOWNLOADS.pulseAndroid],
];
const KEPT = ["MyCloudPC-2.0.apk", "MyCloudPC-2.1.apk"];

/** Where a file moved to, for links shared when the site itself served it. */
export const movedDownload = (path: string): string | null => {
  const name = path.split("/").pop() ?? "";
  const file = [...Object.values(DOWNLOADS), ...KEPT].find(f => f === name) ?? OLDER.find(([old]) => old.test(name))?.[1];
  return file ? appFile(file) : null;
};
