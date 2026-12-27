import json
from pathlib import Path

from sd_data_kit import (
    build_commentary,
    generate_commentary,
    load_schema,
    load_templates,
    profile_records,
    run_pipeline,
    validate_schema,
)


def commentary_rows():
    rows = [
        {
            "date": "2026-01-01",
            "region": "Lagos",
            "category": "food",
            "amount": 10,
            "cost": 5,
            "note": None,
            "constant": "X",
        },
        {
            "date": "2026-01-02",
            "region": "Lagos",
            "category": "food",
            "amount": 12,
            "cost": 6,
            "note": None,
            "constant": "X",
        },
        {
            "date": "2026-02-01",
            "region": "Abuja",
            "category": "rent",
            "amount": 15,
            "cost": 8,
            "note": None,
            "constant": "X",
        },
        {
            "date": "2026-02-02",
            "region": "Abuja",
            "category": "rent",
            "amount": 14,
            "cost": 7,
            "note": "paid",
            "constant": "X",
        },
        {
            "date": "2026-07-01",
            "region": "Lagos",
            "category": "transport",
            "amount": 100,
            "cost": 50,
            "note": None,
            "constant": "X",
        },
        {
            "date": "2026-07-02",
            "region": "Lagos",
            "category": "transport",
            "amount": 120,
            "cost": 60,
            "note": "paid",
            "constant": "X",
        },
        {
            "date": "2026-08-01",
            "region": "Kano",
            "category": "food",
            "amount": 110,
            "cost": 55,
            "note": None,
            "constant": "X",
        },
        {
            "date": "2026-08-02",
            "region": "Kano",
            "category": "food",
            "amount": 500,
            "cost": 250,
            "note": "due",
            "constant": "X",
        },
    ]
    rows.append(dict(rows[0]))
    return rows


def test_commentary_is_deterministic_and_matches_schema():
    rows = commentary_rows()
    first = build_commentary(profile_records(rows), rows).to_dict()
    second = build_commentary(profile_records(list(rows)), list(rows)).to_dict()
    assert first == second
    assert validate_schema(first, load_schema("commentary.schema.json")) == []
    ranks = [insight["rank"] for insight in first["insights"]]
    assert ranks == list(range(1, len(ranks) + 1))
    strengths = [insight["strength"] for insight in first["insights"]]
    assert strengths == sorted(strengths, reverse=True)


def test_commentary_snapshot_matches_file():
    rows = commentary_rows()
    report = build_commentary(profile_records(rows), rows, top_n=100).to_dict()
    snapshot_path = Path(__file__).parent / "snapshots" / "commentary_snapshot.json"
    expected = json.loads(snapshot_path.read_text(encoding="utf-8"))
    assert [item["type"] for item in report["insights"]] == expected["types"]
    assert [item["text"] for item in report["insights"]] == expected["texts"]
    assert report["insight_count"] == len(expected["types"])


def test_commentary_covers_required_insight_types():
    rows = commentary_rows()
    report = build_commentary(profile_records(rows), rows, top_n=100)
    types = {insight.type for insight in report.insights}
    assert {
        "trend",
        "seasonality",
        "outliers",
        "missing_data",
        "correlation",
        "skew",
        "top_bottom_categories",
        "concentration",
        "quality_warning",
    }.issubset(types)
    pipeline = run_pipeline(
        rows,
        {
            "steps": [
                {
                    "type": "filter",
                    "column": "amount",
                    "operator": "gt",
                    "value": 100,
                }
            ]
        },
    )
    with_pipeline = build_commentary(profile_records(rows), rows, pipeline, top_n=100)
    pipeline_insights = [
        insight for insight in with_pipeline.insights if insight.type == "pipeline_change"
    ]
    assert len(pipeline_insights) == 1
    assert "Step 1 (filter) changes rows from 9 to 3." in pipeline_insights[0].text


def test_commentary_templates_are_data_files_and_have_no_cause_claims():
    templates = load_templates()
    assert "trend" in templates
    assert "missing" in templates
    assert load_templates("fr") == templates
    rows = commentary_rows()
    report = build_commentary(profile_records(rows), rows, top_n=50)
    causal_words = ("because", "caused", "due to", "drives", "leads to", "results in")
    for insight in report.insights:
        lowered = insight.text.lower()
        assert all(word not in lowered for word in causal_words)
        assert insight.strength >= 0
        assert insight.strength <= 1
        assert insight.evidence


def test_commentary_edge_cases():
    empty_profile = profile_records([])
    empty_report = build_commentary(empty_profile)
    assert empty_report.insights == ()
    assert empty_report.to_dict()["insight_count"] == 0

    rows = [
        {"value": None, "constant": "A"},
        {"value": None, "constant": "A"},
    ]
    report = build_commentary(profile_records(rows), rows)
    types = [insight.type for insight in report.insights]
    assert "missing_data" in types
    assert "quality_warning" in types

    zeros = [
        {"date": "2026-01-01", "value": 0},
        {"date": "2026-01-02", "value": 10},
    ]
    zero_report = build_commentary(profile_records(zeros), zeros)
    trend = next(insight for insight in zero_report.insights if insight.type == "trend")
    assert trend.evidence["change_percent"] == 0.0

    limited = build_commentary(profile_records(commentary_rows()), commentary_rows(), top_n=2)
    assert len(limited.insights) == 2
    assert [insight.rank for insight in limited.insights] == [1, 2]


def test_legacy_generate_commentary_stays_stable():
    rows = [
        {"region": "Lagos", "amount": 100, "note": None},
        {"region": "Abuja", "amount": 250, "note": "paid"},
        {"region": "Lagos", "amount": 150, "note": "paid"},
    ]
    assert generate_commentary(profile_records(rows)) == [
        "Dataset has 3 rows and 3 columns.",
        "Column region has 2 distinct values and no missing values.",
        "Column amount has 3 distinct values and no missing values.",
        "Column amount mean is 166.67 with min 100 and max 250.",
        "Column note has 1 distinct values and 1 missing values.",
    ]
