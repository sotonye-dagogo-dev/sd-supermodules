import json
from pathlib import Path

import pytest

from sd_data_kit import build_commentary, load_records, profile_records, suggest_charts

SAMPLES = Path(__file__).resolve().parents[2] / "samples"
SAMPLE_FILES = (
    ("sales.csv", "sales.expected.json"),
    ("support-tickets.json", "support-tickets.expected.json"),
    ("sensor-readings.jsonl", "sensor-readings.expected.json"),
)


@pytest.mark.parametrize(("sample_name", "expected_name"), SAMPLE_FILES)
def test_sample_dataset_matches_expected_output(sample_name: str, expected_name: str) -> None:
    rows = load_records(SAMPLES / sample_name)
    profile = profile_records(rows)
    commentary = build_commentary(profile, rows)
    charts = suggest_charts(profile, rows)
    actual = {
        "source": sample_name,
        "row_count": len(rows),
        "profile": profile.to_dict(),
        "commentary": commentary.to_dict(),
        "charts": charts,
    }
    expected = json.loads((SAMPLES / "expected" / expected_name).read_text(encoding="utf-8"))
    assert actual == expected
    assert expected["row_count"] > 0
    assert expected["commentary"]["insight_count"] > 0
    assert expected["charts"]
