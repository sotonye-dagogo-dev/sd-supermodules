# Data Analysis Kit PRD

Status: draft
Version: 0.1.0
Last updated: 2026-12-26

## 1. Purpose

The data kit loads, profiles, cleans, charts, and reports on data. It works on its own with any dataset. It also works inside host projects through a Python core, CLI, HTTP API, TypeScript client, Angular component, and web component.

## 2. Users and host projects

- Analysts who need fast profiles and reports with no AI dependency.
- Host projects that need reporting dashboards or module data views.
- Host projects in scope: Along, Crellab, myharvesthub, and Transact Store.
- First users: internal reports and host dashboards after v1.

## 3. Goals and non-goals

Goals:

- Load data from files, databases, REST APIs, and module events.
- Profile columns, detect missing values, and summarize distributions.
- Clean, transform, join, and aggregate data with configurable steps.
- Produce UI-agnostic chart specs.
- Produce deterministic rule-based commentary.
- Export CSV, Excel, and PDF.
- Provide a Python core, CLI, HTTP API, TypeScript client, Angular component, and web component.
- Keep AI and RAG optional. The kit never depends on AI or RAG.

Non-goals:

- A full cloud data warehouse manager.
- Owned storage or a database.
- Write access to host data by default.
- AI-only analysis in the standalone tier.

### Two tiers

- **Standalone tier:** any dataset from any source. Profile, clean, chart, rule-based commentary, and export. No AI and no host project required.
- **Enhanced tier (v3):** optional AI provider, question answering, and optional RAG. AI adds to the analysis. AI never replaces the rule-based facts.

### Version plan

| Version | Scope                                                                                                                                                                |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1      | Standalone tier with load, profile, clean, chart, deterministic rule-based commentary, export, Python core, CLI, HTTP API, TypeScript client, and row-level scoping. |
| v2      | Module event sources from ads and payments, scheduled reports, embeddable dashboard, Angular component, and web component.                                           |
| v3      | Enhanced tier with provider interface, question answering, and optional RAG. AI-written queries show the generated query.                                            |

## 4. Capabilities

| capability                          | version | priority | notes                                                                                               |
| ----------------------------------- | ------- | -------- | --------------------------------------------------------------------------------------------------- |
| Load files                          | v1      | High     | CSV, Excel, JSON, Parquet.                                                                          |
| Load databases and REST APIs        | v1      | High     | File loaders built. Database and REST adapters are not built in v1; the core makes no network call. |
| Dataset profiling                   | v1      | High     | Types, missing values, distinct counts, ranges, means.                                              |
| Clean, transform, join, aggregate   | v1      | High     | Pipeline steps from config.                                                                         |
| Chart specifications                | v1      | High     | UI-agnostic specs for host renderers.                                                               |
| Deterministic rule-based commentary | v1      | High     | Same input gives the same text.                                                                     |
| Export CSV, Excel, PDF              | v1      | Medium   | Report output from any UI.                                                                          |
| Python core                         | v1      | High     | Deterministic core with no AI dependency.                                                           |
| CLI                                 | v1      | High     | Local runs on files and database links.                                                             |
| HTTP API                            | v1      | High     | Headless API for other stacks.                                                                      |
| TypeScript client                   | v1      | High     | Package `@sd-supermodules/data-kit-client`.                                                         |
| Row-level scoping                   | v1      | High     | Tenant scoping in API and server code.                                                              |
| Module event sources                | v2      | Medium   | Read ads and payments events.                                                                       |
| Scheduled reports                   | v2      | Medium   | Host or runner starts the job.                                                                      |
| Embeddable dashboard                | v2      | Medium   | Uses shared design tokens.                                                                          |
| Angular component                   | v2      | Medium   | Dashboard and chart renderer.                                                                       |
| Web component                       | v2      | Medium   | Host-agnostic embed.                                                                                |
| AI provider interface               | v3      | Medium   | Uses shared provider interface.                                                                     |
| Question answering                  | v3      | Medium   | Answers from computed facts.                                                                        |
| Optional RAG                        | v3      | Low      | Enhancer behind the same interface.                                                                 |
| Generated query display             | v3      | High     | Show any AI-written query before or with its result.                                                |

## 5. Architecture

### Python core

- Engine boundary: `modules/data-kit/core-py/src/sd_data_kit/engine.py` `create_engine`. Status: `verified-in-code`.
- Loaders: `modules/data-kit/core-py/src/sd_data_kit/loaders.py` `load_records` and `iter_records`. Status: `verified-in-code`.
- Profiler: `modules/data-kit/core-py/src/sd_data_kit/profile.py` `profile_records`. Status: `verified-in-code`.
- Pipeline: `modules/data-kit/core-py/src/sd_data_kit/pipeline.py` `run_pipeline`. Status: `verified-in-code`.
- Chart specs: `modules/data-kit/core-py/src/sd_data_kit/charts.py` `build_bar_chart_spec` and `suggest_charts`. Status: `verified-in-code`.
- Commentary: `modules/data-kit/core-py/src/sd_data_kit/commentary.py` `build_commentary` and `generate_commentary`. Status: `verified-in-code`.
- Exports: `modules/data-kit/core-py/src/sd_data_kit/export.py`. Status: `verified-in-code`.
- CLI: `modules/data-kit/core-py/src/sd_data_kit/cli.py`. Status: `verified-in-code`.
- HTTP API: `modules/data-kit/core-py/src/sd_data_kit/api.py`. Status: `verified-in-code`.
- TypeScript client: `modules/data-kit/src/generated.ts` generated from `modules/data-kit/openapi.json`, exported by `modules/data-kit/src/index.ts` with `createDataKitClient` and `createDataKitApiClient`. Status: `verified-in-code`.
- The standalone core has no AI dependency and makes no network call. Status: `verified-in-code` in `modules/data-kit/core-py/tests/test_no_network_ai.py`.
- JSON Schemas live in `modules/data-kit/schemas/`. Status: `verified-in-code`.

### Engine choice

Use Polars for in-memory work. Use DuckDB for SQL and large files. Use pandas only as an export path for compatibility. Keep the engine behind an internal boundary so the host does not import an engine directly. The pure Python engine is the fallback when optional packages are absent. Optional engines load lazily and fail with `engine_unavailable` when missing.

### Design decisions

- **Chart spec format:** v1 uses `sd-chart-spec/1`, an own JSON format. Reason: it is small, UI-agnostic, easy to validate, needs no chart library dependency, and maps to inline SVG for HTML reports. The shape has `format`, `type`, `title`, `data`, `encoding`, `accessible`, and `text_summary`. Status: `verified-in-code`.
- **HTTP API:** v1 uses the standard-library `http.server` with `ThreadingHTTPServer`. This is equal to FastAPI for the v1 route set. Reason: no runtime dependency, no ASGI server, and one framework-neutral handler for hosts. OpenAPI is generated from the route table and checked in at `modules/data-kit/openapi.json`. Status: `verified-in-code`.
- **PDF export:** marked v1.1. Reason: v1 has no small runtime dependency that writes PDF without a browser or system tool. The HTML report has print CSS and host tokens so a host or browser can print it to PDF. Status: `verified-in-code` for the HTML report and `PDF_STATUS = "v1.1"`.
- **TypeScript client:** generated from OpenAPI by `modules/data-kit/scripts/generate-client.mjs`. Tests use a local mock HTTP server. Status: `verified-in-code`.
- **Row scope:** the API takes a host hook. The hook sees lower-case headers and a row copy. It can filter rows or deny with `RowScopeDenied`. Status: `verified-in-code`.
- **Storage:** the API keeps no data on disk. The memory store is off by default and bounded when enabled. Status: `verified-in-code`.
- **Commentary:** deterministic rules and JSON data templates. No cause claims. No AI, RAG, or network call. Status: `verified-in-code`.

### Docs

- `modules/data-kit/README.md`: package overview and tiers.
- `modules/data-kit/core-py/README.md`: Python core layout and checks.
- `modules/data-kit/docs/quick-start.md`: CLI, API, and TypeScript quick start.
- `modules/data-kit/docs/config-reference.md`: CLI, loader, API, pipeline, commentary, and engine config.
- `modules/data-kit/docs/api-reference.md`: Python core and HTTP API reference.
- `modules/data-kit/docs/chart-spec.md`: chart spec reference.
- `modules/data-kit/docs/sample-datasets.md`: sample datasets and expected output.

### Engine benchmark

The benchmark script is in `modules/data-kit/benchmarks/engine_benchmark.py`. Status: `verified-in-code`.

Run date: 2026-12-27, after the engine boundary work. Environment: cloud Linux runner, Python 3.14.4, duckdb 2.0.1, Polars 2.2.0, pandas 3.1.2. Dataset columns: id, region, category, amount, quantity. Sizes: small 5,000 rows, medium 250,000 rows, large 1,000,000 rows. Common operation: filter `amount > 100`, group by region, count rows, sum amount. Memory is the RSS increase after load in MB. Total time includes process start.

| Size   |    Rows | Engine | Load ms | Query ms | Total ms | Memory MB |
| ------ | ------: | ------ | ------: | -------: | -------: | --------: |
| small  |    5000 | duckdb |   34.06 |     4.19 |    95.27 |     43.98 |
| small  |    5000 | polars |    4.80 |     2.23 |   106.17 |     26.76 |
| small  |    5000 | pandas |    2.18 |     4.97 |   250.13 |      2.29 |
| medium |  250000 | duckdb |  105.95 |     8.10 |   173.02 |     62.15 |
| medium |  250000 | polars |   19.88 |     8.67 |   128.08 |     47.44 |
| medium |  250000 | pandas |   37.70 |    33.06 |   284.59 |     21.70 |
| large  | 1000000 | duckdb |  161.99 |    15.53 |   238.67 |    118.36 |
| large  | 1000000 | polars |   60.28 |    20.70 |   180.35 |    111.36 |
| large  | 1000000 | pandas |  127.09 |   104.05 |   443.39 |     52.87 |

Result notes:

- Polars had the lowest total time for medium and large files in this run.
- DuckDB had the lowest large-file query time.
- pandas was slowest on query for medium and large files.
- Small-file totals include process start, so they are not a pure load measure.
- The result is one run on synthetic data. Rerun on target hosts before a major version change.

### Delivery list

- Python core.
- CLI.
- HTTP API.
- TypeScript client.
- Angular component.
- Web component.

All delivery targets use the same core facts and chart specs. The module owns no database. The host supplies data sources and storage.

## 6. Config

- Shared config comes from `@sd-supermodules/shared`.
- The shared schema and loader are in `modules/shared/src/config/schema.ts` and `modules/shared/src/config/loader.ts`. Status: `verified-in-code`.
- Defaults work with no config file.
- Host config sets data source types, cleaning rules, report schedules, locale, currency, and token overrides.
- Source credentials live in server config only. Client code gets public settings through `publicConfig`.
- Example:

```ts
import { loadConfig } from "@sd-supermodules/shared";

const config = loadConfig({
  currency: "NGN",
  locale: "en-NG",
  pagination: { defaultPageSize: 25 },
});
```

- v1 uses explicit source definitions in code or config. The enhanced tier adds an AI provider entry in server config. No AI provider is required.

## 7. Theming and UI

- UI uses CSS variables from `@sd-supermodules/shared`.
- The Angular component and web component read the same tokens.
- Hosts override token values through config. Class names do not change.
- Chart specs include title, labels, values, and an accessible flag. Status: `verified-in-code` in `modules/data-kit/core-py/src/sd_data_kit/charts.py`.
- Charts must have text summaries for screen readers.
- Reports use host tokens for color and spacing.

## 8. Stack support

| stack             | adapter           | status         | owner of tests       |
| ----------------- | ----------------- | -------------- | -------------------- |
| Python core       | python-core       | built for v1   | sd-supermodules team |
| CLI               | python-cli        | built for v1   | sd-supermodules team |
| HTTP API          | http-api          | built for v1   | sd-supermodules team |
| TypeScript client | ts-client         | built for v1   | sd-supermodules team |
| Angular component | angular-component | planned for v2 | sd-supermodules team |
| Web component     | web-component     | planned for v2 | sd-supermodules team |

## 9. Data and events

Events emitted:

- None required in v1.
- v2 may emit report-ready events through the shared event contract. Status: `verified-in-code` for the contract in `modules/shared/src/events/events.ts`.

Events consumed:

- v2 reads ads events and payments events in read-only mode.
- Host event history supplies the data. The kit does not own the event store.

Data the host must store:

- Source connection settings outside secrets.
- Saved pipelines and report definitions.
- Report outputs if the host wants history.
- Tenant scoping rules.

The kit keeps no database. Host storage stays under host control.

## 10. Security and compliance

- Read-only access to host data by default.
- Row-level scoping so one tenant never sees another tenant's data.
- Optional bearer token on the HTTP API from `SD_DATA_KIT_TOKEN` or `ApiConfig.auth_token`, compared in constant time. A non-loopback bind without a token refuses to start unless the operator passes `--insecure`. Status: `verified-in-code`.
- No CORS headers by default. Hosts list allowed browser origins in `ApiConfig.allowed_origins` or repeat `--cors-origin`. Status: `verified-in-code`.
- No secrets in client bundles. Use the shared server config object.
- Send statistics to AI providers when possible. Avoid raw rows.
- Show the generated query for any AI-written query. Status: planned for v3.
- The feature off switch must work with no AI provider or RAG dependency.
- Mask or drop personal data before export when policy requires it.
- Legal points to check: data protection rules such as NDPR and GDPR, source terms, retention, and cross-border transfer.
- Consent is required before reading data from a host event stream when the host policy requires it.

## 11. Quality bar

- pytest suite for the Python core. Status: `verified-in-code`.
- Ruff lint and format checks. Status: `verified-in-code`.
- Coverage of 80 percent or more for core Python modules. Status: `verified-in-code` with 90 percent line coverage on 2026-12-27.
- Deterministic commentary test: same input gives the same text. Status: `verified-in-code` in `modules/data-kit/core-py/tests/test_core.py` and `test_commentary.py`.
- Chart spec tests for shape, labels, and validation. Status: `verified-in-code`.
- Pipeline tests for missing values, type changes, join cardinality, and dry run. Status: `verified-in-code`.
- Engine benchmark script runs on small, medium, and large data. Status: `verified-in-code`.
- No-network and no-AI proof test. Status: `verified-in-code` in `modules/data-kit/core-py/tests/test_no_network_ai.py`.
- Three sample datasets match expected output. Status: `verified-in-code` in `modules/data-kit/core-py/tests/test_samples.py`.
- Generated TypeScript client tests use a mock HTTP server. Status: `verified-in-code`.
- Accessibility: charts have text summaries and keyboard access in UI components. HTML charts use `role="img"` and a `<title>`. Status: `verified-in-code`.
- Performance target: a profile or group-by query on 1,000,000 sample rows should finish under 5 seconds on the CI runner. The recorded run met this target for all three engines. Status: `verified-in-code`.

## 12. Docs

- `modules/data-kit/README.md`: package overview and tiers.
- `modules/data-kit/core-py/README.md`: Python core checks and scope.
- `docs/adoption.md`: host install and config.
- `modules/data-kit/docs/quick-start.md`: CLI, API, and TypeScript quick start.
- `modules/data-kit/docs/config-reference.md`: config and pipeline reference.
- `modules/data-kit/docs/api-reference.md`: Python core and HTTP API reference.
- `modules/data-kit/docs/chart-spec.md`: chart spec reference.
- `modules/data-kit/docs/sample-datasets.md`: three samples and expected output.
- Dashboard embedding example for Angular and web component: planned for v2.
- Benchmark script and result table in this PRD.
- PRD at `modules/data-kit/PRD.md`.

## 13. Milestones

| Milestone | scope                                                                                       | exit check                                                                                                            |
| --------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| M1        | Standalone Python core: load, profile, clean, chart specs, deterministic commentary, export | pytest, Ruff, and deterministic commentary tests pass. Benchmark result is recorded.                                  |
| M2        | CLI, HTTP API, TypeScript client, row-level scoping                                         | CLI and API integration tests pass. Client contract tests pass.                                                       |
| M3        | v2 event sources, scheduled reports, dashboard, Angular component, web component            | Event read tests pass. Components render chart specs with tokens.                                                     |
| M4        | v3 enhanced tier: AI provider, question answering, optional RAG, generated query display    | Provider contract tests pass. AI-off mode passes all standalone tests. Generated query appears with AI query results. |

## 14. Reference code

- Repo `sotonye-dagogo-dev/along-app`: `prisma/schema.prisma` `AnalyticsEvent` line 439. Status: `verified-in-code`. Event record for product analytics.
- Repo `sotonye-dagogo-dev/crelab`: `app/api/admin/analytics/route.ts` `GET` line 13. Status: `verified-in-code`. Admin platform analytics overview.
- Repo `sotonye-dagogo-dev/harvesthub-reboot`: `app/api/telemetry/off-platform-contact/route.ts` `POST` line 7. Status: `verified-in-code`. Lightweight telemetry marker with no full analytics sink yet.
- Repo `sotonye-dagogo-dev/along-app`: `prisma/schema.prisma` `AnalyticsEvent` line 439 is a record model, not a full reporting kit. Status: `verified-in-code`.
- Transact Store: the reboot is planned and analysis is skipped. No old repository analysis is needed. Treat the reboot as a greenfield consumer of all modules. Status: `owner-confirmed` for the reboot plan.
- The data kit has no production use claim. Status: `unverified`.

## 15. Adoption plan

1. Start with standalone runs on sample data to prove the deterministic core.
2. Use Along analytics records as a test source for v2 events. Status of the source model: `verified-in-code`.
3. Use Crellab admin analytics as a report pattern reference. Status of the route: `verified-in-code`.
4. Use myharvesthub order and telemetry data for read-only report tests when the host agrees.
5. Add the Transact Store reboot after its stack review. It is a greenfield consumer of all modules.
6. Each host supplies read-only data sources and token overrides. The kit owns no database.

## 16. Risks and open questions

- The module default theme is a fallback. Hosts keep their own design system. See `modules/shared/docs/default-theme.md` and resolved item 4.
- Package names and scope are owner-confirmed: keep `@sd-supermodules` and `sd-data-kit`, dry-run publish only. See resolved item 8.
- The Transact Store reboot is greenfield and analysis is skipped. See resolved item 6.
- Copyright holder in `LICENSE` is owner-confirmed as `Sotonye Dagogo`, year 2026. See resolved item 7.
- Large exports can use much memory. CSV export streams rows. Excel and HTML reports hold rows in memory. Hosts should cap report size or move large exports to v1.1.
- AI answers can be wrong. The v3 provider must show facts and generated queries. AI never replaces rule-based output.
- Raw row sharing with AI providers raises privacy risk. Default to summary statistics.
- Engine benchmarks vary by host hardware. Rerun the benchmark on target machines before changing the default engine.
- Data source terms may forbid automated extraction. The owner must review source licenses and terms.

## 17. Change log

| Date       | Change                            | Reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-21 | Initial draft                     | Created from concept patch.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-12-23 | Draft 0.1.0 rewrite               | Added two tiers, version plan, deterministic tests, engine benchmark results, delivery list, generated query rule, and evidence labels.                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-12-26 | Directive 0.7 and 0.8 docs update | Marked Transact Store reboot as greenfield with skipped analysis. Updated adoption order and open question references.                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-12-27 | Directive C data-kit v1 build     | Added engine boundary, loaders, profiler, pipeline, chart specs, commentary, exports, CLI, HTTP API, generated TypeScript client, docs, sample datasets, and full QA results. Reran engine benchmark. Recorded chart format, API choice, and PDF v1.1 reasons.                                                                                                                                                                                                                                                                               |
| 2026-12-30 | H6 HTTP API guard                 | Added an optional bearer token from `SD_DATA_KIT_TOKEN` or `ApiConfig.auth_token` with a constant-time compare. A non-loopback bind with no token now refuses to start unless `--insecure` is passed. Added an `allowed_origins` CORS option with no CORS headers by default. Added API and CLI tests, security warning docs, and config reference updates. Approved the package manifest change that includes the generator scripts and `openapi.json` in `files`. Updated the security section to note auth, bind checks, and CORS policy. |
| 2026-12-30 | H7 housekeeping                   | Applied the owner-confirmed MIT LICENSE holder `Sotonye Dagogo` for 2026, kept the npm scope `@sd-supermodules` and Python package `sd-data-kit` with dry-run publishing only, recorded the `harvesthub-reboot` repo and `myharvesthub.com` website names, and closed the owner questions that are now resolved.                                                                                                                                                                                                                             |
