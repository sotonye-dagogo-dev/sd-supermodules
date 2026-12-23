# CI Workflow Templates

The agent runner does not commit files under `.github/workflows/`.
These workflow files are staged here for the owner to copy into `.github/workflows/`.

```bash
cp ci/ci.yml .github/workflows/ci.yml
cp ci/release.yml .github/workflows/release.yml
npm run lint:workflows
```

`ci.yml` runs Node and Python jobs. It covers install, build, lint, tests,
contract tests, full history secret scan, actionlint, and the writing check.

`release.yml` runs Changesets in dry-run mode. Set repository variable
`PUBLISH_ENABLED=true` and add the publish secret before a real release.
