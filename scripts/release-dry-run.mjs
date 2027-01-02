import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

function run(command, args) {
  console.log(`$ ${command} ${args.join(" ")}`);
  execFileSync(command, args, { stdio: "inherit" });
}

function listWorkspacePackageNames() {
  const names = [];
  for (const folder of ["modules", "apps"]) {
    if (!existsSync(folder)) continue;
    for (const entry of readdirSync(folder)) {
      const manifestPath = join(folder, entry, "package.json");
      if (!existsSync(manifestPath)) continue;
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      if (typeof manifest.name === "string" && manifest.private !== true) {
        names.push(manifest.name);
      }
    }
  }
  return names.sort();
}

run("npx", ["changeset", "status"]);
for (const name of listWorkspacePackageNames()) {
  run("npm", ["pack", "--dry-run", `--workspace=${name}`]);
}
console.log("Release dry run completed. Private workspaces are skipped. No package was published.");
