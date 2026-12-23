from sd_data_kit import build_bar_chart_spec, generate_commentary, profile_records


def sample_rows():
    return [
        {"region": "Lagos", "amount": 100, "note": None},
        {"region": "Abuja", "amount": 250, "note": "paid"},
        {"region": "Lagos", "amount": 150, "note": "paid"},
    ]


def test_profile_records_computes_column_stats():
    profile = profile_records(sample_rows())
    assert profile.row_count == 3
    by_name = {column.name: column for column in profile.columns}
    assert by_name["region"].distinct == 2
    assert by_name["amount"].numeric is True
    assert by_name["amount"].minimum == 100
    assert by_name["amount"].maximum == 250
    assert by_name["amount"].mean == 500 / 3
    assert by_name["note"].missing == 1


def test_profile_records_handles_empty_input():
    profile = profile_records([])
    assert profile.row_count == 0
    assert profile.columns == ()


def test_commentary_is_deterministic_for_same_input():
    profile = profile_records(sample_rows())
    first = generate_commentary(profile)
    second = generate_commentary(profile_records(sample_rows()))
    assert first == second
    assert first == [
        "Dataset has 3 rows and 3 columns.",
        "Column region has 2 distinct values and no missing values.",
        "Column amount has 3 distinct values and no missing values.",
        "Column amount mean is 166.67 with min 100 and max 250.",
        "Column note has 1 distinct values and 1 missing values.",
    ]


def test_bar_chart_spec_shape_and_validation():
    spec = build_bar_chart_spec("Revenue", ["Lagos", "Abuja"], [250, 250])
    assert spec["type"] == "bar"
    assert spec["data"][0] == {"label": "Lagos", "value": 250}
    assert spec["accessible"] is True

    try:
        build_bar_chart_spec("Bad", ["Lagos"], [])
    except ValueError as error:
        assert "same length" in str(error)
    else:
        raise AssertionError("expected ValueError")
