"""Streaming loaders for CSV, Excel, JSON, and Parquet sources."""

from __future__ import annotations

import csv
import io
import json
import re
import zipfile
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path
from typing import Any, BinaryIO, TextIO
from xml.etree import ElementTree

from .errors import DataLoadError

DEFAULT_MAX_BYTES = 50 * 1024 * 1024
_SUPPORTED_FORMATS = {"csv", "xlsx", "json", "jsonl", "parquet"}
_NS = {
    "main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
}
_INT_PATTERN = re.compile(r"^-?(?:0|[1-9][0-9]*)$")
_FLOAT_PATTERN = re.compile(r"^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$")


@dataclass(frozen=True)
class LoadLimits:
    """Size and row limits for a load. A value of None or 0 disables the cap."""

    max_bytes: int = DEFAULT_MAX_BYTES
    max_rows: int | None = None
    max_columns: int | None = 10_000


class _CountingBinary:
    """Read wrapper that counts bytes and enforces a maximum."""

    def __init__(self, stream: BinaryIO, max_bytes: int) -> None:
        self._stream = stream
        self._max_bytes = max_bytes
        self._count = 0

    def read(self, size: int = -1) -> bytes:
        data = self._stream.read(size)
        self._count += len(data)
        if self._max_bytes > 0 and self._count > self._max_bytes:
            raise DataLoadError(
                f"source is larger than the {self._max_bytes} byte limit",
                code="size_limit_exceeded",
            )
        return data

    def readinto(self, buffer: Any) -> int:
        if hasattr(self._stream, "readinto"):
            count = self._stream.readinto(buffer)
            if count is None:
                return 0
        else:
            data = self._stream.read(len(buffer))
            count = len(data)
            buffer[:count] = data
        self._count += count
        if self._max_bytes > 0 and self._count > self._max_bytes:
            raise DataLoadError(
                f"source is larger than the {self._max_bytes} byte limit",
                code="size_limit_exceeded",
            )
        return count

    def readline(self, size: int = -1) -> bytes:
        data = self._stream.readline(size)
        self._count += len(data)
        if self._max_bytes > 0 and self._count > self._max_bytes:
            raise DataLoadError(
                f"source is larger than the {self._max_bytes} byte limit",
                code="size_limit_exceeded",
            )
        return data

    def readable(self) -> bool:
        return True

    def seekable(self) -> bool:
        return False

    def writable(self) -> bool:
        return False

    def flush(self) -> None:
        return None

    def close(self) -> None:
        """Do not close a caller-owned stream."""

    @property
    def closed(self) -> bool:
        return False


def detect_format(source: str | Path | Any, explicit: str | None = None) -> str:
    if explicit:
        name = explicit.lower().lstrip(".")
        if name == "xls":
            return "xlsx"
        if name not in _SUPPORTED_FORMATS:
            raise DataLoadError(f"unsupported format {explicit}", code="unsupported_format")
        return name
    if isinstance(source, (str, Path)):
        suffix = Path(source).suffix.lower().lstrip(".")
        if suffix == "ndjson":
            return "jsonl"
        if suffix == "xls":
            return "xlsx"
        if suffix in _SUPPORTED_FORMATS:
            return suffix
        raise DataLoadError(
            f"cannot infer format from {Path(source).name}", code="unsupported_format"
        )
    raise DataLoadError("format is required when the source is a stream", code="unsupported_format")


def detect_encoding(sample: bytes, explicit: str | None = None) -> str:
    """Detect common encodings from a byte sample."""
    if explicit:
        return explicit
    if sample.startswith(b"\xef\xbb\xbf"):
        return "utf-8-sig"
    if sample.startswith((b"\xff\xfe\x00\x00", b"\x00\x00\xfe\xff")):
        return "utf-32"
    if sample.startswith((b"\xff\xfe", b"\xfe\xff")):
        return "utf-16"
    for candidate in ("utf-8", "cp1252", "latin-1"):
        try:
            sample.decode(candidate)
            return candidate
        except UnicodeDecodeError:
            continue
    return "latin-1"


def detect_delimiter(text: str) -> str:
    """Pick a delimiter from the first lines of text."""
    sample = "\n".join(text.splitlines()[:20])
    if not sample.strip():
        return ","
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
        return dialect.delimiter
    except csv.Error:
        counts = {delimiter: sample.count(delimiter) for delimiter in ",;\t|"}
        winner = max(counts, key=lambda item: counts[item])
        return winner if counts[winner] > 0 else ","


def _read_sample(binary: io.BufferedReader, size: int = 4096) -> bytes:
    try:
        return binary.peek(size)[:size]
    except AttributeError:
        position = binary.tell() if hasattr(binary, "tell") else None
        data = binary.read(size)
        if position is not None and hasattr(binary, "seek"):
            binary.seek(position)
        return data


def _source_reader(
    source: str | Path | BinaryIO | TextIO,
    limits: LoadLimits,
) -> tuple[Any, bool]:
    if isinstance(source, (str, Path)):
        path = Path(source)
        if not path.exists():
            raise DataLoadError(f"file not found: {path}", code="file_not_found")
        if not path.is_file():
            raise DataLoadError(f"not a file: {path}", code="file_not_found")
        size = path.stat().st_size
        if limits.max_bytes > 0 and size > limits.max_bytes:
            raise DataLoadError(
                f"source is larger than the {limits.max_bytes} byte limit",
                code="size_limit_exceeded",
            )
        return path.open("rb"), True
    if hasattr(source, "read"):
        if isinstance(source, io.TextIOBase):
            return source, False
        counting = _CountingBinary(source, limits.max_bytes)
        return io.BufferedReader(counting), False
    raise DataLoadError("source must be a path or a stream", code="bad_source")


def _coerce_csv_value(text: str) -> Any:
    if text == "":
        return None
    if _INT_PATTERN.match(text):
        return int(text)
    if _FLOAT_PATTERN.match(text):
        return float(text)
    lowered = text.lower()
    if lowered == "true":
        return True
    if lowered == "false":
        return False
    return text


def _iter_csv(
    source: str | Path | BinaryIO | TextIO,
    *,
    encoding: str | None,
    delimiter: str | None,
    limits: LoadLimits,
    header: bool = True,
) -> Iterator[dict[str, Any]]:
    raw, close = _source_reader(source, limits)
    try:
        if isinstance(raw, io.TextIOBase):
            text_stream: Any = raw
            try:
                sample_text = raw.read(4096)
                raw.seek(0)
            except (OSError, io.UnsupportedOperation):
                sample_text = ""
        else:
            buffered = raw if hasattr(raw, "peek") else io.BufferedReader(raw)
            sample = _read_sample(buffered)
            chosen_encoding = detect_encoding(sample, encoding)
            sample_text = sample.decode(chosen_encoding, errors="replace")
            text_stream = io.TextIOWrapper(buffered, encoding=chosen_encoding, newline="")
        chosen_delimiter = delimiter or detect_delimiter(sample_text)
        reader = csv.reader(text_stream, delimiter=chosen_delimiter)
        pending: list[list[str]] = []
        try:
            first = next(reader)
        except StopIteration:
            return
        except csv.Error as exc:
            raise DataLoadError(f"CSV parse error on row 1: {exc}", code="parse_error") from exc
        except UnicodeDecodeError as exc:
            raise DataLoadError(f"CSV encoding error: {exc}", code="encoding_error") from exc
        if not header:
            fieldnames = [f"column_{index + 1}" for index in range(len(first))]
            pending.append(first)
        else:
            fieldnames = [
                name if name != "" else f"column_{index + 1}" for index, name in enumerate(first)
            ]
        if limits.max_columns and len(fieldnames) > limits.max_columns:
            raise DataLoadError(
                f"source has more than {limits.max_columns} columns",
                code="column_limit_exceeded",
            )
        row_number = 0
        try:
            while True:
                if pending:
                    row = pending.pop(0)
                else:
                    try:
                        row = next(reader)
                    except StopIteration:
                        break
                row_number += 1
                if len(row) == 1 and row[0] == "" and len(fieldnames) > 1:
                    continue
                if len(row) > len(fieldnames):
                    raise DataLoadError(
                        f"row {row_number + 1} has more fields than the header",
                        code="parse_error",
                    )
                if limits.max_rows and row_number > limits.max_rows:
                    raise DataLoadError(
                        f"source has more than {limits.max_rows} rows",
                        code="row_limit_exceeded",
                    )
                record: dict[str, Any] = {}
                for index, name in enumerate(fieldnames):
                    raw_value = row[index] if index < len(row) else None
                    record[name] = None if raw_value is None else _coerce_csv_value(raw_value)
                yield record
        except csv.Error as exc:
            raise DataLoadError(
                f"CSV parse error on row {row_number + 1}: {exc}", code="parse_error"
            ) from exc
        except UnicodeDecodeError as exc:
            raise DataLoadError(f"CSV encoding error: {exc}", code="encoding_error") from exc
    finally:
        if close:
            raw.close()


def _iter_json(
    source: str | Path | BinaryIO | TextIO,
    *,
    encoding: str | None,
    limits: LoadLimits,
    lines: bool,
) -> Iterator[dict[str, Any]]:
    raw, close = _source_reader(source, limits)
    try:
        if lines:
            if isinstance(raw, io.TextIOBase):
                text_stream: Any = raw
            else:
                buffered = raw if hasattr(raw, "peek") else io.BufferedReader(raw)
                sample = _read_sample(buffered)
                text_stream = io.TextIOWrapper(
                    buffered, encoding=detect_encoding(sample, encoding), newline=""
                )
            data_row = 0
            for index, line in enumerate(text_stream, start=1):
                if not line.strip():
                    continue
                data_row += 1
                if limits.max_rows and data_row > limits.max_rows:
                    raise DataLoadError(
                        f"source has more than {limits.max_rows} rows", code="row_limit_exceeded"
                    )
                try:
                    item = json.loads(line)
                except json.JSONDecodeError as exc:
                    raise DataLoadError(
                        f"JSON parse error on line {index}: {exc.msg}", code="parse_error"
                    ) from exc
                yield _ensure_object(item, f"line {index}")
            return
        try:
            payload = raw.read()
        except AttributeError as exc:
            raise DataLoadError("source must be readable", code="bad_source") from exc
        if isinstance(payload, bytes):
            text = payload.decode(encoding or detect_encoding(payload), errors="strict")
        else:
            text = payload
        try:
            parsed = json.loads(text)
        except json.JSONDecodeError as exc:
            raise DataLoadError(f"JSON parse error: {exc.msg}", code="parse_error") from exc
        if isinstance(parsed, dict) and "records" in parsed and isinstance(parsed["records"], list):
            parsed = parsed["records"]
        if not isinstance(parsed, list):
            raise DataLoadError("JSON source must hold a list of objects", code="parse_error")
        if limits.max_rows and len(parsed) > limits.max_rows:
            raise DataLoadError(
                f"source has more than {limits.max_rows} rows", code="row_limit_exceeded"
            )
        for index, item in enumerate(parsed, start=1):
            yield _ensure_object(item, f"record {index}")
    except UnicodeDecodeError as exc:
        raise DataLoadError(f"JSON encoding error: {exc}", code="encoding_error") from exc
    finally:
        if close:
            raw.close()


def _ensure_object(item: Any, where: str) -> dict[str, Any]:
    if not isinstance(item, dict):
        raise DataLoadError(f"{where} must be an object", code="parse_error")
    return item


def _column_letters(cell_ref: str) -> str:
    match = re.match(r"([A-Z]+)", cell_ref)
    return match.group(1) if match else "A"


def _column_index(letters: str) -> int:
    result = 0
    for letter in letters:
        result = result * 26 + (ord(letter) - ord("A") + 1)
    return result - 1


def _iter_xlsx(
    source: str | Path | BinaryIO | TextIO,
    *,
    limits: LoadLimits,
    sheet: str | None,
) -> Iterator[dict[str, Any]]:
    if isinstance(source, (str, Path)):
        path = Path(source)
        if not path.exists():
            raise DataLoadError(f"file not found: {path}", code="file_not_found")
        size = path.stat().st_size
        if limits.max_bytes > 0 and size > limits.max_bytes:
            raise DataLoadError(
                f"source is larger than the {limits.max_bytes} byte limit",
                code="size_limit_exceeded",
            )
        handle: Any = path.open("rb")
        close = True
    elif hasattr(source, "read"):
        data = source.read()
        if isinstance(data, str):
            raise DataLoadError("Excel source must be binary", code="bad_source")
        if limits.max_bytes > 0 and len(data) > limits.max_bytes:
            raise DataLoadError(
                f"source is larger than the {limits.max_bytes} byte limit",
                code="size_limit_exceeded",
            )
        handle = io.BytesIO(data)
        close = True
    else:
        raise DataLoadError("source must be a path or a binary stream", code="bad_source")
    try:
        with zipfile.ZipFile(handle) as archive:
            names = set(archive.namelist())
            if "xl/workbook.xml" not in names:
                raise DataLoadError("not a valid xlsx workbook", code="invalid_excel")
            shared: list[str] = []
            if "xl/sharedStrings.xml" in names:
                root = ElementTree.fromstring(archive.read("xl/sharedStrings.xml"))
                for item in root.findall("main:si", _NS):
                    shared.append(
                        "".join(text.text or "" for text in item.iterfind(".//main:t", _NS))
                    )
            sheet_name = "xl/worksheets/sheet1.xml"
            if sheet:
                selected = _find_sheet_path(archive, sheet)
                if selected is None:
                    raise DataLoadError(f"sheet not found: {sheet}", code="invalid_excel")
                sheet_name = selected
            if sheet_name not in names:
                raise DataLoadError("workbook has no worksheet", code="invalid_excel")
            header: list[str] | None = None
            data_rows = 0
            try:
                with archive.open(sheet_name) as sheet_stream:
                    for _, element in ElementTree.iterparse(sheet_stream, events=("end",)):
                        if not element.tag.endswith("}row"):
                            continue
                        values: list[Any] = []
                        for cell in element.findall("main:c", _NS):
                            ref = cell.attrib.get("r", "A1")
                            index = _column_index(_column_letters(ref))
                            while len(values) <= index:
                                values.append(None)
                            values[index] = _cell_value(cell, shared)
                        element.clear()
                        if header is None:
                            header = [
                                str(value) if value is not None else f"column_{i + 1}"
                                for i, value in enumerate(values)
                            ]
                            if limits.max_columns and len(header) > limits.max_columns:
                                raise DataLoadError(
                                    f"source has more than {limits.max_columns} columns",
                                    code="column_limit_exceeded",
                                )
                            continue
                        data_rows += 1
                        if limits.max_rows and data_rows > limits.max_rows:
                            raise DataLoadError(
                                f"source has more than {limits.max_rows} rows",
                                code="row_limit_exceeded",
                            )
                        yield {
                            name: values[index] if index < len(values) else None
                            for index, name in enumerate(header)
                        }
            except ElementTree.ParseError as exc:
                raise DataLoadError(f"Excel parse error: {exc}", code="parse_error") from exc
            if header is None:
                return
    except zipfile.BadZipFile as exc:
        raise DataLoadError("not a valid xlsx file", code="invalid_excel") from exc
    finally:
        if close:
            handle.close()


def _find_sheet_path(archive: zipfile.ZipFile, sheet: str) -> str | None:
    try:
        workbook = ElementTree.fromstring(archive.read("xl/workbook.xml"))
        rels = ElementTree.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
    except (KeyError, ElementTree.ParseError):
        return None
    targets = {
        item.attrib.get("Id", ""): item.attrib.get("Target", "")
        for item in rels
        if item.tag.endswith("Relationship")
    }
    for item in workbook.iterfind(".//main:sheet", _NS):
        if item.attrib.get("name") == sheet:
            rel_id = item.attrib.get(
                "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id",
                "",
            )
            target = targets.get(rel_id, "")
            if target:
                return (
                    target.lstrip("/") if target.startswith("xl/") else f"xl/{target.lstrip('/')}"
                )
    return None


def _cell_value(cell: ElementTree.Element, shared: list[str]) -> Any:
    cell_type = cell.attrib.get("t")
    if cell_type == "inlineStr":
        return "".join(text.text or "" for text in cell.iterfind(".//main:t", _NS))
    value = cell.find("main:v", _NS)
    if value is None or value.text is None:
        return None
    if cell_type == "s":
        index = int(value.text)
        return shared[index] if index < len(shared) else None
    if cell_type == "b":
        return value.text == "1"
    try:
        number = float(value.text)
        return int(number) if number.is_integer() else number
    except ValueError:
        return value.text


def _iter_parquet(
    source: str | Path | BinaryIO | TextIO,
    *,
    limits: LoadLimits,
) -> Iterator[dict[str, Any]]:
    try:
        import polars as pl
    except ImportError as exc:
        raise DataLoadError(
            "Parquet needs the optional polars engine. Install polars to read Parquet.",
            code="missing_engine",
        ) from exc
    if isinstance(source, (str, Path)):
        path = Path(source)
        if not path.exists():
            raise DataLoadError(f"file not found: {path}", code="file_not_found")
        if limits.max_bytes > 0 and path.stat().st_size > limits.max_bytes:
            raise DataLoadError(
                f"source is larger than the {limits.max_bytes} byte limit",
                code="size_limit_exceeded",
            )
        try:
            frame = pl.read_parquet(str(path))
        except Exception as exc:
            raise DataLoadError(f"Parquet parse error: {exc}", code="invalid_parquet") from exc
    else:
        data = source.read()
        if isinstance(data, str):
            raise DataLoadError("Parquet source must be binary", code="bad_source")
        if limits.max_bytes > 0 and len(data) > limits.max_bytes:
            raise DataLoadError(
                f"source is larger than the {limits.max_bytes} byte limit",
                code="size_limit_exceeded",
            )
        try:
            frame = pl.read_parquet(io.BytesIO(data))
        except Exception as exc:
            raise DataLoadError(f"Parquet parse error: {exc}", code="invalid_parquet") from exc
    if limits.max_rows and frame.height > limits.max_rows:
        raise DataLoadError(
            f"source has more than {limits.max_rows} rows", code="row_limit_exceeded"
        )
    yield from frame.to_dicts()


def iter_records(
    source: str | Path | BinaryIO | TextIO,
    *,
    format: str | None = None,
    encoding: str | None = None,
    delimiter: str | None = None,
    limits: LoadLimits | None = None,
    sheet: str | None = None,
    header: bool = True,
) -> Iterator[dict[str, Any]]:
    """Yield row dictionaries from a path or stream without loading the full file."""
    active_limits = limits or LoadLimits()
    resolved = detect_format(source, format)
    if resolved == "csv":
        yield from _iter_csv(
            source,
            encoding=encoding,
            delimiter=delimiter,
            limits=active_limits,
            header=header,
        )
    elif resolved == "json":
        yield from _iter_json(source, encoding=encoding, limits=active_limits, lines=False)
    elif resolved == "jsonl":
        yield from _iter_json(source, encoding=encoding, limits=active_limits, lines=True)
    elif resolved == "xlsx":
        yield from _iter_xlsx(source, limits=active_limits, sheet=sheet)
    elif resolved == "parquet":
        yield from _iter_parquet(source, limits=active_limits)
    else:  # pragma: no cover - detect_format blocks unknown values
        raise DataLoadError(f"unsupported format {resolved}", code="unsupported_format")


def load_records(
    source: str | Path | BinaryIO | TextIO,
    *,
    format: str | None = None,
    encoding: str | None = None,
    delimiter: str | None = None,
    limits: LoadLimits | None = None,
    sheet: str | None = None,
    header: bool = True,
) -> list[dict[str, Any]]:
    """Load records under the configured size limit."""
    return list(
        iter_records(
            source,
            format=format,
            encoding=encoding,
            delimiter=delimiter,
            limits=limits,
            sheet=sheet,
            header=header,
        )
    )
