#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createAdCdnScript } from "../dist/cdn.js";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const outputPath = resolve(scriptDir, "../dist/cdn/sd-ads-cdn.js");
const script = createAdCdnScript({
  fillEndpoint: "/api/ads/fill",
  eventsEndpoint: "/api/ads/events",
});
const header = "/* Generated ads CDN script. Neutral same-origin endpoints. */\n";
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${header}${script}\n`, "utf8");
console.log(`Wrote ${outputPath}`);
