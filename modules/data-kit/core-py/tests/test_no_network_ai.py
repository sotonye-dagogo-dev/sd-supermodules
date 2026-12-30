import ast
import socket
import sys
from pathlib import Path

import pytest

from sd_data_kit import (
    ApiRequest,
    DataKitApi,
    build_commentary,
    cli,
    export_csv,
    export_excel,
    export_html_report,
    load_records,
    profile_records,
    run_pipeline,
    suggest_charts,
)

SOURCE_ROOT = Path(__file__).resolve().parents[1] / "src" / "sd_data_kit"
FORBIDDEN_AI_MODULES = {
    "anthropic",
    "chromadb",
    "cohere",
    "faiss",
    "google.generativeai",
    "huggingface_hub",
    "langchain",
    "llama_index",
    "litellm",
    "mistralai",
    "ollama",
    "openai",
    "pinecone",
    "qdrant_client",
    "sentence_transformers",
    "sklearn",
    "spacy",
    "tensorflow",
    "torch",
    "transformers",
    "weaviate",
}
FORBIDDEN_NETWORK_MODULES = {
    "aiohttp",
    "asyncpg",
    "ftplib",
    "http.client",
    "httpx",
    "requests",
    "smtplib",
    "socket",
    "urllib.request",
    "urllib3",
    "websocket",
    "websockets",
    "xmlrpc",
}


def _imported_modules(source: str) -> set[str]:
    tree = ast.parse(source)
    modules: set[str] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                modules.add(alias.name)
        elif isinstance(node, ast.ImportFrom) and node.module:
            if node.module in {"http", "urllib"}:
                for alias in node.names:
                    modules.add(f"{node.module}.{alias.name}")
            else:
                modules.add(node.module)
    return modules


def test_core_source_has_no_ai_or_network_imports() -> None:
    source_files = sorted(SOURCE_ROOT.rglob("*.py"))
    assert source_files
    for path in source_files:
        text = path.read_text(encoding="utf-8")
        modules = _imported_modules(text)
        for module in modules:
            root = module.split(".", 1)[0]
            assert module not in FORBIDDEN_AI_MODULES, f"{path.name} imports {module}"
            assert root not in FORBIDDEN_AI_MODULES, f"{path.name} imports {module}"
            assert module not in FORBIDDEN_NETWORK_MODULES, f"{path.name} imports {module}"
            assert not module.startswith("urllib.request"), f"{path.name} imports {module}"
        if path.name == "api.py":
            assert text.count("os.environ") == 1, "api.py reads only the token environment value"
            assert "os.environ.get(_TOKEN_ENV)" in text
        else:
            assert "os.environ" not in text, f"{path.name} reads environment values"
        assert "getenv" not in text, f"{path.name} reads environment values"


def test_imported_package_has_no_ai_modules() -> None:
    import sd_data_kit  # noqa: F401

    loaded = set(sys.modules)
    for forbidden in FORBIDDEN_AI_MODULES:
        assert not any(name == forbidden or name.startswith(f"{forbidden}.") for name in loaded), (
            f"AI module {forbidden} was imported"
        )


def test_core_operations_make_no_network_call(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def blocked(*args, **kwargs):
        del args, kwargs
        raise AssertionError("network call is not allowed in the data kit core")

    monkeypatch.setattr(socket.socket, "connect", blocked)
    monkeypatch.setattr(socket, "create_connection", blocked)
    monkeypatch.setattr(socket, "getaddrinfo", blocked)

    source = tmp_path / "sales.csv"
    source.write_text(
        "region,date,amount,note\n"
        "Lagos,2026-01-01,100,\n"
        "Abuja,2026-01-02,250,paid\n"
        "Lagos,2026-02-01,150,paid\n"
        "Abuja,2026-02-02,300,paid\n"
        "Lagos,2026-03-01,200,paid\n",
        encoding="utf-8",
    )
    rows = load_records(source)
    profile = profile_records(rows)
    commentary = build_commentary(profile, rows)
    charts = suggest_charts(profile, rows)
    pipeline = run_pipeline(
        rows,
        {
            "steps": [
                {
                    "type": "group_aggregate",
                    "group_by": ["region"],
                    "aggregations": [{"column": "amount", "op": "sum", "as": "total"}],
                }
            ]
        },
    )
    assert pipeline.rows
    export_csv(rows, tmp_path / "report.csv")
    export_excel(rows, tmp_path / "report.xlsx")
    export_html_report(profile, commentary, charts, tmp_path / "report.html", rows=rows)

    output = tmp_path / "cli-out"
    assert cli.main(["profile", str(source), "--output", str(output)]) == 0
    assert (output / "profile.json").exists()

    api = DataKitApi()
    boundary = "no-network-boundary"
    body = (
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; name="file"; filename="sales.csv"\r\n'
        "Content-Type: text/csv\r\n\r\n"
        "region,amount\nLagos,100\nAbuja,250\n"
        f"\r\n--{boundary}--\r\n"
    ).encode()
    headers = {"Content-Type": f"multipart/form-data; boundary={boundary}"}
    for path in ("/v1/datasets", "/v1/profile", "/v1/pipeline", "/v1/commentary", "/v1/charts"):
        if path == "/v1/pipeline":
            pipeline_body = (
                f"--{boundary}\r\n"
                'Content-Disposition: form-data; name="file"; filename="sales.csv"\r\n'
                "Content-Type: text/csv\r\n\r\n"
                "region,amount\nLagos,100\nAbuja,250\n"
                f"--{boundary}\r\n"
                'Content-Disposition: form-data; name="pipeline"\r\n\r\n'
                '{"steps":[{"type":"drop_duplicates"}]}\r\n'
                f"--{boundary}--\r\n"
            ).encode()
            response = api.handle(ApiRequest("POST", path, headers=headers, body=pipeline_body))
        else:
            response = api.handle(ApiRequest("POST", path, headers=headers, body=body))
        assert response.status == 200
    report = api.handle(ApiRequest("POST", "/v1/report?format=csv", headers=headers, body=body))
    assert report.status == 200
    health = api.handle(ApiRequest("GET", "/health"))
    assert health.status == 200
    assert build_commentary(profile, rows).to_dict() == commentary.to_dict()
