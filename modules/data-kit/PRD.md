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

| capability                          | version | priority | notes                                                  |
| ----------------------------------- | ------- | -------- | ------------------------------------------------------ |
| Load files                          | v1      | High     | CSV, Excel, JSON, Parquet.                             |
| Load databases and REST APIs        | v1      | High     | Read-only adapters.                                    |
| Dataset profiling                   | v1      | High     | Types, missing values, distinct counts, ranges, means. |
| Clean, transform, join, aggregate   | v1      | High     | Pipeline steps from config.                            |
| Chart specifications                | v1      | High     | UI-agnostic specs for host renderers.                  |
| Deterministic rule-based commentary | v1      | High     | Same input gives the same text.                        |
| Export CSV, Excel, PDF              | v1      | Medium   | Report output from any UI.                             |
| Python core                         | v1      | High     | Deterministic core with no AI dependency.              |
| CLI                                 | v1      | High     | Local runs on files and database links.                |
| HTTP API                            | v1      | High     | Headless API for other stacks.                         |
| TypeScript client                   | v1      | High     | Package `@sd-supermodules/data-kit-client`.            |
| Row-level scoping                   | v1      | High     | Tenant scoping in API and server code.                 |
| Module event sources                | v2      | Medium   | Read ads and payments events.                          |
| Scheduled reports                   | v2      | Medium   | Host or runner starts the job.                         |
| Embeddable dashboard                | v2      | Medium   | Uses shared design tokens.                             |
| Angular component                   | v2      | Medium   | Dashboard and chart renderer.                          |
| Web component                       | v2      | Medium   | Host-agnostic embed.                                   |
| AI provider interface               | v3      | Medium   | Uses shared provider interface.                        |
| Question answering                  | v3      | Medium   | Answers from computed facts.                           |
| Optional RAG                        | v3      | Low      | Enhancer behind the same interface.                    |
| Generated query display             | v3      | High     | Show any AI-written query before or with its result.   |

## 5. Architecture

### Python core

- `modules/data-kit/core-py/src/sd_data_kit/profile.py` `profile_records`. Status: `verified-in-code`.
- `modules/data-kit/core-py/src/sd_data_kit/commentary.py` `generate_commentary`. Status: `verified-in-code`.
- `modules/data-kit/core-py/src/sd_data_kit/charts.py` `build_bar_chart_spec`. Status: `verified-in-code`.
- The standalone core has no AI dependency. Status: `verified-in-code`.
- The TypeScript client skeleton is in `modules/data-kit/src/index.ts` `createDataKitClient`. Status: `verified-in-code`.

### Engine choice

Use Polars for in-memory work. Use DuckDB for SQL and large files. Use pandas only as an export path for compatibility. Keep the engine behind an internal boundary so the host does not import an engine directly.

### Engine benchmark

The benchmark script is in `modules/data-kit/benchmarks/engine_benchmark.py`. Status: `verified-in-code`.

Run date: 2026-12-23. Environment: cloud Linux runner, Python 3.14.4, duckdb 2.0.1, Polars 2.2.0, pandas 3.1.2. Dataset columns: id, region, category, amount, quantity. Sizes: small 5,000 rows, medium 250,000 rows, large 1,000,000 rows. Common operation: filter `amount > 100`, group by region, count rows, sum amount. Memory is the RSS increase after load in MB. Total time includes process start.

| Size   |    Rows | Engine | Load ms | Query ms | Total ms | Memory MB |
| ------ | ------: | ------ | ------: | -------: | -------: | --------: |
| small  |    5000 | duckdb |   29.07 |     2.76 |    78.18 |     43.98 |
| small  |    5000 | polars |    4.32 |     1.54 |    85.64 |     26.75 |
| small  |    5000 | pandas |    1.73 |     3.76 |   166.37 |      2.21 |
| medium |  250000 | duckdb |   84.39 |     6.58 |   139.47 |      61.8 |
| medium |  250000 | polars |   15.57 |     7.07 |   102.71 |     47.43 |
| medium |  250000 | pandas |    31.8 |    26.61 |   219.71 |     21.67 |
| large  | 1000000 | duckdb |  136.95 |    12.58 |   203.43 |    118.31 |
| large  | 1000000 | polars |   55.72 |    21.45 |   157.36 |    111.34 |
| large  | 1000000 | pandas |  110.62 |     79.1 |   352.89 |     52.82 |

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

| stack             | adapter           | status          | owner of tests       |
| ----------------- | ----------------- | --------------- | -------------------- |
| Python core       | python-core       | building for v1 | sd-supermodules team |
| CLI               | python-cli        | planned for v1  | sd-supermodules team |
| HTTP API          | http-api          | planned for v1  | sd-supermodules team |
| TypeScript client | ts-client         | building for v1 | sd-supermodules team |
| Angular component | angular-component | planned for v2  | sd-supermodules team |
| Web component     | web-component     | planned for v2  | sd-supermodules team |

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
- No secrets in client bundles. Use the shared server config object.
- Send statistics to AI providers when possible. Avoid raw rows.
- Show the generated query for any AI-written query. Status: planned for v3.
- The feature off switch must work with no AI provider or RAG dependency.
- Mask or drop personal data before export when policy requires it.
- Legal points to check: data protection rules such as NDPR and GDPR, source terms, retention, and cross-border transfer.
- Consent is required before reading data from a host event stream when the host policy requires it.

## 11. Quality bar

- pytest suite for the Python core.
- Ruff lint and format checks.
- Coverage of 80 percent or more for core Python modules.
- Deterministic commentary test: same input gives the same text. Status: `verified-in-code` in `modules/data-kit/core-py/tests/test_core.py`.
- Chart spec tests for shape, labels, and validation.
- Pipeline tests for missing values, type changes, and join cardinality.
- Engine benchmark script runs on small, medium, and large data. Status: `verified-in-code`.
- Accessibility: charts have text summaries and keyboard access in UI components.
- Performance target: a profile or group-by query on 1,000,000 sample rows should finish under 5 seconds on the CI runner. The recorded run met this target for all three engines.

## 12. Docs

- `modules/data-kit/README.md`: package overview and tiers.
- `modules/data-kit/core-py/README.md`: Python core checks and scope.
- `docs/adoption.md`: host install and config.
- API reference for the Python core.
- CLI usage guide.
- HTTP API reference.
- Chart spec reference.
- Dashboard embedding example for Angular and web component.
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
- Package names and scope need owner approval. See `analysis/open-questions.md` item 2.
- The Transact Store reboot is greenfield and analysis is skipped. See resolved item 6.
- Copyright holder in `LICENSE` needs owner confirmation. See `analysis/open-questions.md` item 1.
- Large exports can use much memory. Stream and chunk exports before v1 release.
- AI answers can be wrong. The v3 provider must show facts and generated queries. AI never replaces rule-based output.
- Raw row sharing with AI providers raises privacy risk. Default to summary statistics.
- Engine benchmarks vary by host hardware. Rerun the benchmark on target machines before changing the default engine.
- Data source terms may forbid automated extraction. The owner must review source licenses and terms.

## 17. Change log

| Date       | Change                            | Reason                                                                                                                                  |
| ---------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-21 | Initial draft                     | Created from concept patch.                                                                                                             |
| 2026-12-23 | Draft 0.1.0 rewrite               | Added two tiers, version plan, deterministic tests, engine benchmark results, delivery list, generated query rule, and evidence labels. |
| 2026-12-26 | Directive 0.7 and 0.8 docs update | Marked Transact Store reboot as greenfield with skipped analysis. Updated adoption order and open question references.                  |
