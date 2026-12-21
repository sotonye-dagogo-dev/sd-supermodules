# Data Analysis Kit PRD
Status: reviewed
Version: 1.0.0
Last updated: 2026-12-21

## 1. Purpose
One engine to load, clean, analyze, and report on data. Works standalone and inside projects.

## 2. Users and host projects
Users needing automated data profiling and reporting. Pilot projects across all repos.

## 3. Goals and non-goals
Goals: profile datasets, generate rule-based commentary, and export reports.
Non-goals: full cloud data warehouse management.

## 4. Capabilities
| capability | version | priority | notes |
| --- | --- | --- | --- |
| Data profiling | v1 | High | Summary statistics |
| Rule-based commentary | v1 | High | Trend and outlier text |
| Chart specifications | v1 | High | UI-agnostic chart specs |
| Export to CSV/PDF | v1 | Medium | Report generation |

## 5. Architecture
Python core with DuckDB and Polars. TypeScript bindings and Angular dashboard component.

## 6. Config
Config schema for data source connections, cleaning rules, and report schedules.

## 7. Theming and UI
Embeddable dashboard component using design tokens.

## 8. Stack support
| stack | adapter | status | owner of tests |
| --- | --- | --- | --- |
| Python / CLI | python-core | building | sd-supermodules team |

## 9. Data and events
Consumes event streams from ads and payments modules. Read-only access to host data.

## 10. Security and compliance
Row-level data scoping. Read-only database access by default.

## 11. Quality bar
Python test suite with pytest. Coverage >= 80%.

## 12. Docs
API reference, CLI usage guide, and dashboard embedding example.

## 13. Milestones
Milestone 1: Standalone tier profiling and rule commentary. Milestone 2: Module event consumption and dashboard.

## 14. Reference code
Analytics and reporting notes in career progression plan. Status: tested only.

## 15. Adoption plan
Adopted across all host projects for reporting dashboards.

## 16. Risks and open questions
Linked to analysis/open-questions.md.

## 17. Change log
2026-12-21 | Initial draft | Created from concept patch.
