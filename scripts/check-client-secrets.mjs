import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const identifierPattern =
  /\b(api[_-]?key|secret[_-]?key|private[_-]?key|webhook[_-]?secret|client[_-]?secret|access[_-]?token)\b/gi;
const formatPattern = /\b(sk_(?:live|test)_[A-Za-z0-9]{4,}|whsec_[A-Za-z0-9]{4,})\b/g;

const files = [];
const walk = (directory) => {
  for (const entry of readdirSync(directory)) {
    if (["node_modules", "dist", ".git", ".turbo", "coverage", "_central"].includes(entry)) {
      continue;
    }
    const full = join(directory, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walk(full);
    } else if (/(^|\/)(client\/.*|.*\.client)\.[cm]?[jt]sx?$/.test(relative(root, full))) {
      files.push(full);
    }
  }
};
walk(root);

const findings = [];
for (const file of files) {
  const source = readFileSync(file, "utf8");
  const lines = source.split("\n");
  lines.forEach((line, index) => {
    identifierPattern.lastIndex = 0;
    formatPattern.lastIndex = 0;
    if (identifierPattern.test(line) || formatPattern.test(line)) {
      findings.push(`${relative(root, file)}:${index + 1}: secret name or value in client code`);
    }
  });
}

if (findings.length > 0) {
  console.error(findings.join("\n"));
  process.exit(1);
}
console.log(`Client secret check passed for ${files.length} files.`);
