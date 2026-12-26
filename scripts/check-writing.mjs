import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const targets = [];
const addMarkdownFiles = (directory) => {
  if (!existsSync(directory)) {
    return;
  }
  for (const entry of readdirSync(directory)) {
    if (
      ["node_modules", "dist", ".turbo", "coverage", ".pytest_cache", ".ruff_cache"].includes(entry)
    ) {
      continue;
    }
    const full = join(directory, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      addMarkdownFiles(full);
    } else if (entry.endsWith(".md") && !full.endsWith("standards/writing-standard.md")) {
      targets.push(full);
    }
  }
};

addMarkdownFiles(join(root, "ai-system"));
addMarkdownFiles(join(root, "analysis"));
addMarkdownFiles(join(root, "docs"));
addMarkdownFiles(join(root, "modules"));
addMarkdownFiles(join(root, "ci"));
targets.push(join(root, "ai-context.md"));
targets.push(join(root, "README.md"));
targets.push(join(root, "SECURITY.md"));

const complexWords = [
  [/\butilize\b/gi, "use"],
  [/\bprior to\b/gi, "before"],
  [/\bcommence\b/gi, "start"],
  [/\bin order to\b/gi, "to"],
];

const findings = [];
for (const file of targets) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    if (line.includes("\u2014")) {
      findings.push(`${relative(root, file)}:${lineNumber}: em dash is not allowed`);
    }
    for (const [pattern, replacement] of complexWords) {
      if (pattern.test(line)) {
        findings.push(
          `${relative(root, file)}:${lineNumber}: use "${replacement}" instead of a complex word`,
        );
      }
      pattern.lastIndex = 0;
    }
  });
}

if (findings.length > 0) {
  console.error(findings.join("\n"));
  process.exit(1);
}
console.log(`Writing check passed for ${targets.length} files.`);
