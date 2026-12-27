import pytest

from sd_data_kit import (
    CHART_FORMAT,
    build_bar_chart_spec,
    build_histogram_spec,
    build_line_chart_spec,
    build_scatter_chart_spec,
    profile_records,
    suggest_charts,
    validate_chart_spec,
)


def chart_rows():
    return [
        {"date": "2026-01-01", "region": "Lagos", "category": "food", "amount": 10, "qty": 100},
        {"date": "2026-01-02", "region": "Abuja", "category": "rent", "amount": 20, "qty": 200},
        {"date": "2026-01-03", "region": "Lagos", "category": "food", "amount": 30, "qty": 300},
        {"date": "2026-01-04", "region": "Kano", "category": "transport", "amount": 40, "qty": 400},
    ]


def test_chart_builders_and_validation():
    bar = build_bar_chart_spec("Revenue", ["Lagos", "Abuja"], [250, 100])
    assert bar["format"] == CHART_FORMAT
    assert bar["type"] == "bar"
    assert bar["encoding"] == {"x": "label", "y": "value"}
    assert bar["accessible"] is True
    assert "Highest is Lagos at 250" in bar["text_summary"]
    assert validate_chart_spec(bar) == []

    line = build_line_chart_spec("Trend", ["a", "b"], [1, 2])
    assert line["type"] == "line"
    assert validate_chart_spec(line) == []
    histogram = build_histogram_spec("Distribution", ["0-1"], [3])
    assert histogram["type"] == "histogram"
    assert validate_chart_spec(histogram) == []
    scatter = build_scatter_chart_spec("Correlation", "amount", "qty", [(1.0, 2.0), (2.0, 4.0)])
    assert scatter["type"] == "scatter"
    assert scatter["data"][0] == {"x": 1.0, "y": 2.0}
    assert validate_chart_spec(scatter) == []

    with pytest.raises(ValueError, match="same length"):
        build_bar_chart_spec("Bad", ["a"], [])
    with pytest.raises(ValueError, match="at least one"):
        build_bar_chart_spec("Bad", [], [])
    with pytest.raises(ValueError, match="same length"):
        build_line_chart_spec("Bad", ["a"], [1, 2])
    with pytest.raises(ValueError, match="at least one"):
        build_scatter_chart_spec("Bad", "x", "y", [])


def test_validate_chart_spec_reports_all_required_facts():
    errors = validate_chart_spec({"type": "pie"})
    assert any("format" in error for error in errors)
    assert any("type" in error for error in errors)
    assert any("title" in error for error in errors)
    assert any("data" in error for error in errors)
    assert any("accessible" in error for error in errors)
    assert any("text_summary" in error for error in errors)
    bad_points = validate_chart_spec(
        {
            "format": CHART_FORMAT,
            "type": "bar",
            "title": "T",
            "data": [{"label": "a"}],
            "accessible": True,
            "text_summary": "A summary for the chart.",
        }
    )
    assert any("needs label and value" in error for error in bad_points)
    bad_scatter = validate_chart_spec(
        {
            "format": CHART_FORMAT,
            "type": "scatter",
            "title": "T",
            "data": [{"x": 1}],
            "accessible": True,
            "text_summary": "A summary for the chart.",
        }
    )
    assert any("needs x and y" in error for error in bad_scatter)


def test_suggest_charts_covers_all_four_families():
    rows = chart_rows()
    profile = profile_records(rows)
    charts = suggest_charts(profile, rows)
    types = [spec["type"] for spec in charts]
    assert types.count("histogram") == 2
    assert "bar" in types
    assert types.count("line") == 2
    assert types.count("scatter") == 1
    for spec in charts:
        assert validate_chart_spec(spec) == []
    bar_titles = [spec["title"] for spec in charts if spec["type"] == "bar"]
    assert set(bar_titles) == {"Count by region", "Count by category"}
    line_titles = [spec["title"] for spec in charts if spec["type"] == "line"]
    assert set(line_titles) == {"amount over date", "qty over date"}


def test_suggest_charts_handles_constant_numeric_and_missing_categories():
    rows = [
        {"group": "A", "value": 5, "none": None},
        {"group": None, "value": 5, "none": None},
        {"group": "B", "value": 5, "none": None},
    ]
    profile = profile_records(rows)
    charts = suggest_charts(profile, rows)
    histograms = [spec for spec in charts if spec["type"] == "histogram"]
    assert histograms == [
        {
            "format": CHART_FORMAT,
            "type": "histogram",
            "title": "Distribution of value",
            "data": [{"label": "5", "value": 3}],
            "encoding": {"x": "label", "y": "value"},
            "accessible": True,
            "text_summary": (
                "Distribution of value: histogram chart with 1 point. Highest is 5 at 3.0."
            ),
        }
    ]
    bars = [spec for spec in charts if spec["type"] == "bar"]
    assert len(bars) == 1
    assert {point["label"] for point in bars[0]["data"]} == {"A", "B"}


def test_suggest_charts_without_rows_uses_only_profile_counts():
    rows = chart_rows()
    profile = profile_records(rows)
    charts = suggest_charts(profile)
    assert all(spec["type"] == "bar" for spec in charts)
    assert all(spec["data"] for spec in charts)
    for spec in charts:
        assert validate_chart_spec(spec) == []
