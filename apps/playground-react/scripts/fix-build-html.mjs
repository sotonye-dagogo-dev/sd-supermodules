import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const file = resolve(root, "dist", "index.html");
let html = readFileSync(file, "utf8");
const stylesheetPattern = /<link rel="stylesheet"[^>]*>\s*/g;
const stylesheets = html.match(stylesheetPattern) ?? [];
if (stylesheets.length === 0) {
  throw new Error("No stylesheet link found in built index.html.");
}
for (const link of stylesheets) {
  html = html.replace(link, "");
}
const scriptMatch = /<script type="module"[^>]*><\/script>/;
if (!scriptMatch.test(html)) {
  throw new Error("No module script found in built index.html.");
}
html = html.replace(scriptMatch, `${stylesheets.join("")}${scriptMatch.exec(html)?.[0] ?? ""}`);
writeFileSync(file, html);
