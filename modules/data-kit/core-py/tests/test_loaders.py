import io
import json
from pathlib import Path

import pytest

from sd_data_kit import (
    DataLoadError,
    LoadLimits,
    detect_delimiter,
    detect_encoding,
    detect_format,
    export_excel,
    iter_records,
    load_records,
)


def test_csv_path_stream_and_encoding(tmp_path: Path):
    path = tmp_path / "semi.csv"
    path.write_bytes("region;amount\r\nLagos;100\r\nAbuja;250\r\n".encode("cp1252"))
    rows = load_records(path)
    assert rows == [
        {"region": "Lagos", "amount": 100},
        {"region": "Abuja", "amount": 250},
    ]
    stream = io.BytesIO(b"a|b\n1|2\n")
    assert load_records(stream, format="csv") == [{"a": 1, "b": 2}]
    text = io.StringIO("a\tb\n1\t2\n")
    assert load_records(text, format="csv") == [{"a": 1, "b": 2}]
    bom = tmp_path / "bom.csv"
    bom.write_bytes(b"\xef\xbb\xbfname,value\none,1\n")
    assert load_records(bom) == [{"name": "one", "value": 1}]
    latin = tmp_path / "latin.csv"
    latin.write_bytes("name,value\ncaf\xe9,1\n".encode("latin-1"))
    assert load_records(latin) == [{"name": "caf\u00e9", "value": 1}]


def test_csv_type_inference_and_value_preservation():
    rows = load_records(
        io.BytesIO(
            b"code,amount,ratio,flag,blank,date\n"
            b"001,10,2.5,true,,2026-01-02\n"
            b"002,-4,1e3,false,x,2026-01-03\n"
        ),
        format="csv",
    )
    assert rows == [
        {
            "code": "001",
            "amount": 10,
            "ratio": 2.5,
            "flag": True,
            "blank": None,
            "date": "2026-01-02",
        },
        {
            "code": "002",
            "amount": -4,
            "ratio": 1000.0,
            "flag": False,
            "blank": "x",
            "date": "2026-01-03",
        },
    ]


def test_csv_delimiter_encoding_and_header_detection():
    assert detect_delimiter("a;b;c\n1;2;3\n") == ";"
    assert detect_delimiter("one column\nvalue\n") == ","
    assert detect_encoding(b"\xef\xbb\xbfhello") == "utf-8-sig"
    assert detect_encoding(b"\xff\xfeh\x00i\x00") == "utf-16"
    assert detect_encoding(b"plain") == "utf-8"
    rows = load_records(io.BytesIO(b"1,2\n3,4\n"), format="csv", header=False)
    assert rows == [
        {"column_1": 1, "column_2": 2},
        {"column_1": 3, "column_2": 4},
    ]


def test_csv_bad_input_and_limits(tmp_path: Path):
    with pytest.raises(DataLoadError) as missing:
        load_records(tmp_path / "missing.csv")
    assert missing.value.code == "file_not_found"
    bad = tmp_path / "bad.csv"
    bad.write_text("a,b\n1,2,3\n", encoding="utf-8")
    with pytest.raises(DataLoadError) as extra:
        load_records(bad)
    assert extra.value.code == "parse_error"
    with pytest.raises(DataLoadError) as encoding_error:
        load_records(io.BytesIO(b"a,b\n\xff,2\n"), format="csv", encoding="utf-8")
    assert encoding_error.value.code == "encoding_error"
    with pytest.raises(DataLoadError) as size_error:
        load_records(bad, limits=LoadLimits(max_bytes=4))
    assert size_error.value.code == "size_limit_exceeded"
    with pytest.raises(DataLoadError) as parse_error:
        load_records(bad, limits=LoadLimits(max_rows=0))
    assert parse_error.value.code == "parse_error"


def test_csv_row_limit_and_column_limit():
    data = b"a,b\n1,2\n3,4\n"
    with pytest.raises(DataLoadError) as row_error:
        load_records(io.BytesIO(data), format="csv", limits=LoadLimits(max_rows=1))
    assert row_error.value.code == "row_limit_exceeded"
    with pytest.raises(DataLoadError) as column_error:
        load_records(io.BytesIO(data), format="csv", limits=LoadLimits(max_columns=1))
    assert column_error.value.code == "column_limit_exceeded"


def test_stream_loader_is_lazy_and_enforces_size():
    stream = io.BytesIO(b"a,b\n1,2\n3,4,5\n")
    iterator = iter_records(stream, format="csv")
    assert next(iterator) == {"a": 1, "b": 2}
    with pytest.raises(DataLoadError) as error:
        next(iterator)
    assert error.value.code == "parse_error"

    with pytest.raises(DataLoadError) as size_error:
        load_records(
            io.BytesIO(b"a,b\n" + b"1,2\n" * 20), format="csv", limits=LoadLimits(max_bytes=10)
        )
    assert size_error.value.code == "size_limit_exceeded"


def test_json_and_jsonl_sources(tmp_path: Path):
    array_path = tmp_path / "data.json"
    array_path.write_text(json.dumps([{"a": 1}, {"a": 2}]), encoding="utf-8")
    assert load_records(array_path) == [{"a": 1}, {"a": 2}]
    records_path = tmp_path / "records.json"
    records_path.write_text(json.dumps({"records": [{"b": 3}]}), encoding="utf-8")
    assert load_records(records_path) == [{"b": 3}]
    lines_path = tmp_path / "lines.jsonl"
    lines_path.write_text('{"a": 1}\n\n{"a": 2}\n', encoding="utf-8")
    assert load_records(lines_path) == [{"a": 1}, {"a": 2}]
    stream = io.BytesIO(b'{"x": 1}\n{"x": 2}\n')
    assert load_records(stream, format="jsonl") == [{"x": 1}, {"x": 2}]


def test_json_errors_and_limits():
    with pytest.raises(DataLoadError) as parse_error:
        load_records(io.BytesIO(b"{bad"), format="json")
    assert parse_error.value.code == "parse_error"
    with pytest.raises(DataLoadError) as shape_error:
        load_records(io.BytesIO(b"[1, 2]"), format="json")
    assert shape_error.value.code == "parse_error"
    with pytest.raises(DataLoadError) as line_error:
        load_records(io.BytesIO(b'{"a": 1}\n{bad}\n'), format="jsonl")
    assert line_error.value.code == "parse_error"
    with pytest.raises(DataLoadError) as row_error:
        load_records(
            io.BytesIO(b'{"a": 1}\n{"a": 2}\n'), format="jsonl", limits=LoadLimits(max_rows=1)
        )
    assert row_error.value.code == "row_limit_exceeded"
    with pytest.raises(DataLoadError) as size_error:
        load_records(
            io.BytesIO(b'[{"a": 1}, {"a": 2}]'), format="json", limits=LoadLimits(max_bytes=5)
        )
    assert size_error.value.code == "size_limit_exceeded"


def test_excel_roundtrip_and_errors(tmp_path: Path):
    rows = [
        {"name": "A & B", "amount": 10, "flag": True},
        {"name": "C", "amount": 2.5, "flag": None},
    ]
    path = tmp_path / "data.xlsx"
    export_excel(rows, path)
    assert load_records(path) == rows
    assert load_records(io.BytesIO(path.read_bytes()), format="xlsx") == rows
    with pytest.raises(DataLoadError) as sheet_error:
        load_records(path, sheet="Missing")
    assert sheet_error.value.code == "invalid_excel"
    bad = tmp_path / "bad.xlsx"
    bad.write_bytes(b"not a zip")
    with pytest.raises(DataLoadError) as bad_error:
        load_records(bad)
    assert bad_error.value.code == "invalid_excel"
    with pytest.raises(DataLoadError) as size_error:
        load_records(path, limits=LoadLimits(max_bytes=10))
    assert size_error.value.code == "size_limit_exceeded"


def test_parquet_requires_optional_engine_or_reads_with_polars(tmp_path: Path):
    import importlib.util

    path = tmp_path / "data.parquet"
    if importlib.util.find_spec("polars") is None:
        path.write_bytes(b"PAR1")
        with pytest.raises(DataLoadError) as error:
            load_records(path)
        assert error.value.code == "missing_engine"
        return
    import polars as pl

    pl.DataFrame({"a": [1, 2], "b": ["x", "y"]}).write_parquet(path)
    assert load_records(path) == [{"a": 1, "b": "x"}, {"a": 2, "b": "y"}]
    with pytest.raises(DataLoadError) as row_error:
        load_records(path, limits=LoadLimits(max_rows=1))
    assert row_error.value.code == "row_limit_exceeded"


def test_format_detection_and_bad_source():
    assert detect_format("data.csv") == "csv"
    assert detect_format("data.ndjson") == "jsonl"
    assert detect_format("data.xls") == "xlsx"
    assert detect_format(io.BytesIO(), "CSV") == "csv"
    with pytest.raises(DataLoadError) as format_error:
        detect_format("data.txt")
    assert format_error.value.code == "unsupported_format"
    with pytest.raises(DataLoadError) as explicit_error:
        detect_format("data.csv", "xml")
    assert explicit_error.value.code == "unsupported_format"
    with pytest.raises(DataLoadError) as stream_error:
        detect_format(io.BytesIO())
    assert stream_error.value.code == "unsupported_format"
    with pytest.raises(DataLoadError) as source_error:
        load_records(123, format="csv")  # type: ignore[arg-type]
    assert source_error.value.code == "bad_source"
