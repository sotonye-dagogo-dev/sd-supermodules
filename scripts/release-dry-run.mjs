import { execFileSync } from "node:child_process";

function run(command, args) {
  console.log(`$ ${command} ${args.join(" ")}`);
  execFileSync(command, args, { stdio: "inherit" });
}

run("npx", ["changeset", "status"]);
run("npm", ["pack", "--dry-run", "--workspaces"]);
console.log("Release dry run completed. No package was published.");
