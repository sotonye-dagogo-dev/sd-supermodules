import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  FAKE_HOUSE_ADS,
  PLAYGROUND_COMMENTS,
  PLAYGROUND_FEED_POSTS,
  PLAYGROUND_PRODUCTS,
  PLAYGROUND_THEMES,
  PLAYGROUND_WALLET_USERS,
  resolvePlaygroundTheme,
} from "@sd-supermodules/playground-shared";

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(here, "..");
const repoRoot = resolve(appRoot, "../..");
const dist = join(appRoot, "dist");
const sourceAdsScript = join(repoRoot, "modules/ads/dist/cdn/sd-ads-cdn.js");

if (!existsSync(sourceAdsScript)) {
  throw new Error("Build @sd-supermodules/ads before the CDN playground.");
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

cpSync(join(appRoot, "public"), dist, { recursive: true });
cpSync(join(appRoot, "src"), dist, { recursive: true });
cpSync(join(repoRoot, "apps/playground-shared/public/images"), join(dist, "images"), {
  recursive: true,
});
cpSync(join(repoRoot, "modules/ads/styles/ads.css"), join(dist, "ads.css"));
cpSync(sourceAdsScript, join(dist, "sd-ads-cdn.js"));
cpSync(join(appRoot, "src/blog.html"), join(dist, "index.html"));

const themeBlocks = [];
for (const theme of PLAYGROUND_THEMES) {
  for (const mode of ["light", "dark"]) {
    const resolved = resolvePlaygroundTheme(theme, mode);
    const lines = Object.entries(resolved.tokens)
      .map(([name, value]) => `  ${name}: ${value};`)
      .join("\n");
    themeBlocks.push(
      `:root[data-playground-theme="${theme.id}"][data-theme="${mode}"] {\n${lines}\n}`,
    );
  }
}
const themeCss = `${themeBlocks.join("\n\n")}\n\n@media (prefers-reduced-motion: reduce) {\n  :root {\n    --motion-duration-fast: 0ms;\n    --motion-duration-normal: 0ms;\n    --motion-duration-slow: 0ms;\n    --motion-duration-slower: 0ms;\n  }\n}\n`;
writeFileSync(join(dist, "playground-tokens.css"), themeCss);

const fakeData = {
  houseAds: FAKE_HOUSE_ADS,
  feedPosts: PLAYGROUND_FEED_POSTS,
  comments: PLAYGROUND_COMMENTS,
  products: PLAYGROUND_PRODUCTS,
  walletUsers: PLAYGROUND_WALLET_USERS,
  themes: PLAYGROUND_THEMES.map((theme) => ({
    id: theme.id,
    name: theme.name,
    description: theme.description,
  })),
};
writeFileSync(
  join(dist, "fake-data.js"),
  `window.PLAYGROUND_DATA = ${JSON.stringify(fakeData)};\n`,
);

const copied = readFileSync(join(dist, "sd-ads-cdn.js"), "utf8");
if (!copied.includes("/api/ads/fill")) {
  throw new Error("Copied CDN script does not contain the neutral fill endpoint.");
}
console.log("Built playground-cdn in", dist);
