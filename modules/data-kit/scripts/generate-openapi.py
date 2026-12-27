"""Generate the data kit OpenAPI document from the Python route code."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "core-py" / "src"))

from sd_data_kit import DataKitApi  # noqa: E402

OUTPUT = ROOT / "openapi.json"


def build_document() -> dict[str, object]:
    return DataKitApi().build_openapi()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check",
        action="store_true",
        help="Check that openapi.json matches the route code without writing.",
    )
    args = parser.parse_args()
    document = build_document()
    if args.check:
        if not OUTPUT.exists():
            print(f"missing {OUTPUT}", file=sys.stderr)
            return 1
        existing = json.loads(OUTPUT.read_text(encoding="utf-8"))
        if existing != document:
            print(f"{OUTPUT} is stale. Run this script to regenerate it.", file=sys.stderr)
            return 1
        print(f"{OUTPUT} matches the route code.")
        return 0
    OUTPUT.write_text(
        json.dumps(document, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    print(OUTPUT)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
