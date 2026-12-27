import http.client
import json
import threading

from sd_data_kit import (
    API_VERSION,
    ApiConfig,
    ApiRequest,
    DataKitApi,
    RowScopeDenied,
    create_server,
)


def multipart(
    files: dict[str, tuple[str, bytes]],
    fields: dict[str, str] | None = None,
    *,
    boundary: str = "test-boundary",
) -> tuple[dict[str, str], bytes]:
    parts: list[bytes] = []
    for name, value in (fields or {}).items():
        parts.append(
            (
                f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'
            ).encode()
        )
    for name, (filename, content) in files.items():
        parts.append(
            (
                f"--{boundary}\r\n"
                f'Content-Disposition: form-data; name="{name}"; filename="{filename}"\r\n'
                "Content-Type: application/octet-stream\r\n\r\n"
            ).encode()
            + content
            + b"\r\n"
        )
    body = b"".join(parts) + f"--{boundary}--\r\n".encode()
    return {"content-type": f"multipart/form-data; boundary={boundary}"}, body


def csv_upload(rows: str = "region,amount\nLagos,100\nAbuja,250\nLagos,150\n"):
    headers, body = multipart({"file": ("sales.csv", rows.encode("utf-8"))})
    return ApiRequest("POST", "/v1/datasets", headers=headers, body=body)


def parse_json(response):
    return json.loads(response.body.decode("utf-8"))


def test_health_and_openapi_routes() -> None:
    api = DataKitApi()
    health = api.handle(ApiRequest("GET", "/health"))
    assert health.status == 200
    assert parse_json(health) == {
        "status": "ok",
        "version": API_VERSION,
        "ai_enabled": False,
        "network_enabled": False,
    }
    openapi_response = api.handle(ApiRequest("GET", "/openapi.json"))
    openapi = parse_json(openapi_response)
    assert openapi["openapi"] == "3.1.0"
    assert set(openapi["paths"]) == {
        "/health",
        "/openapi.json",
        "/v1/datasets",
        "/v1/profile",
        "/v1/pipeline",
        "/v1/commentary",
        "/v1/charts",
        "/v1/report",
    }
    operation_ids = {
        operation["operationId"]
        for path_item in openapi["paths"].values()
        for operation in path_item.values()
    }
    assert {
        "getHealth",
        "getOpenApi",
        "uploadDataset",
        "getProfile",
        "runPipeline",
        "getCommentary",
        "getChartSpecs",
        "downloadReport",
    } == operation_ids
    assert "DatasetProfile" in openapi["components"]["schemas"]
    assert "ChartSpec" in openapi["components"]["schemas"]
    assert openapi["components"]["schemas"]["HealthResponse"]["required"] == [
        "status",
        "version",
        "ai_enabled",
        "network_enabled",
    ]


def test_upload_profile_commentary_charts_and_errors() -> None:
    api = DataKitApi()
    response = api.handle(csv_upload())
    assert response.status == 200
    payload = parse_json(response)
    assert payload["stored"] is False
    assert payload["dataset_id"] is None
    assert payload["retention"] == "none"
    assert payload["filename"] == "sales.csv"
    assert payload["profile"]["row_count"] == 3

    for path, key in (
        ("/v1/profile", "profile"),
        ("/v1/commentary", "commentary"),
        ("/v1/charts", "charts"),
    ):
        request = csv_upload()
        request = ApiRequest(
            "POST",
            path,
            headers=request.headers,
            body=request.body,
        )
        result = api.handle(request)
        assert result.status == 200
        assert key in parse_json(result)

    missing_file = ApiRequest(
        "POST", "/v1/datasets", headers={"Content-Type": "application/json"}, body=b"{}"
    )
    assert api.handle(missing_file).status == 400
    assert parse_json(api.handle(missing_file))["code"] == "missing_file"

    bad_type_headers, bad_type_body = multipart({"file": ("data.txt", b"a,b\n1,2\n")})
    bad_type = api.handle(
        ApiRequest("POST", "/v1/datasets", headers=bad_type_headers, body=bad_type_body)
    )
    assert bad_type.status == 400
    assert parse_json(bad_type)["code"] == "bad_file_type"

    empty_headers, empty_body = multipart({"file": ("data.json", b"")})
    empty = api.handle(ApiRequest("POST", "/v1/datasets", headers=empty_headers, body=empty_body))
    assert empty.status == 400
    assert parse_json(empty)["code"] == "empty_file"

    bad_json = ApiRequest(
        "POST",
        "/v1/profile",
        headers={"Content-Type": "application/json"},
        body=b"{bad",
    )
    assert parse_json(api.handle(bad_json))["code"] == "parse_error"

    no_dataset = ApiRequest(
        "POST", "/v1/profile", headers={"Content-Type": "application/json"}, body=b"{}"
    )
    assert parse_json(api.handle(no_dataset))["code"] == "missing_dataset"

    missing_route = api.handle(ApiRequest("GET", "/v1/unknown"))
    assert missing_route.status == 404
    assert parse_json(missing_route)["code"] == "not_found"

    bad_boundary = ApiRequest(
        "POST",
        "/v1/profile",
        headers={"Content-Type": "multipart/form-data"},
        body=b"",
    )
    assert parse_json(api.handle(bad_boundary))["code"] == "parse_error"


def test_upload_size_limit_and_file_checks() -> None:
    api = DataKitApi(ApiConfig(max_upload_bytes=20))
    request = csv_upload("region,amount\nLagos,100\nAbuja,250\n")
    response = api.handle(request)
    assert response.status == 413
    assert parse_json(response)["code"] == "size_limit_exceeded"

    huge = ApiRequest("POST", "/v1/datasets", headers={}, body=b"x" * (70 * 1024))
    assert api.handle(huge).status == 413

    parquet_headers, parquet_body = multipart({"file": ("data.parquet", b"PAR1")})
    parquet = api.handle(
        ApiRequest("POST", "/v1/profile", headers=parquet_headers, body=parquet_body)
    )
    assert parquet.status == 400


def test_pipeline_commentary_charts_and_report_formats() -> None:
    api = DataKitApi(ApiConfig(store_enabled=True))
    uploaded = parse_json(api.handle(csv_upload()))
    dataset_id = uploaded["dataset_id"]
    assert dataset_id == "ds-1"
    assert uploaded["stored"] is True
    assert uploaded["retention"] == "memory"

    profile_response = api.handle(
        ApiRequest(
            "POST",
            "/v1/profile",
            headers={"Content-Type": "application/json"},
            body=json.dumps({"dataset_id": dataset_id}).encode("utf-8"),
        )
    )
    assert profile_response.status == 200
    assert parse_json(profile_response)["profile"]["row_count"] == 3

    pipeline = {
        "steps": [
            {
                "type": "cast",
                "column": "amount",
                "to": "integer",
            },
            {
                "type": "filter",
                "column": "amount",
                "operator": "gt",
                "value": 100,
            },
        ]
    }
    headers, body = multipart(
        {"file": ("sales.csv", b"region,amount\nLagos,100\nAbuja,250\nLagos,150\n")},
        {"pipeline": json.dumps(pipeline), "dry_run": "true"},
    )
    pipeline_response = api.handle(ApiRequest("POST", "/v1/pipeline", headers=headers, body=body))
    assert pipeline_response.status == 200
    pipeline_payload = parse_json(pipeline_response)
    assert pipeline_payload["dry_run"] is True
    assert pipeline_payload["row_count"] == 3
    assert pipeline_payload["logs"][1]["rows_after"] == 2

    stored_pipeline = api.handle(
        ApiRequest(
            "POST",
            "/v1/pipeline",
            headers={"Content-Type": "application/json"},
            body=json.dumps({"dataset_id": dataset_id, "pipeline": pipeline}).encode("utf-8"),
        )
    )
    assert parse_json(stored_pipeline)["row_count"] == 2

    missing_pipeline = api.handle(
        ApiRequest(
            "POST",
            "/v1/pipeline",
            headers={"Content-Type": "application/json"},
            body=json.dumps({"dataset_id": dataset_id}).encode("utf-8"),
        )
    )
    assert missing_pipeline.status == 400
    assert parse_json(missing_pipeline)["code"] == "missing_pipeline"

    invalid_pipeline = api.handle(
        ApiRequest(
            "POST",
            "/v1/pipeline",
            headers={"Content-Type": "application/json"},
            body=json.dumps(
                {"dataset_id": dataset_id, "pipeline": {"steps": [{"type": "bad"}]}}
            ).encode("utf-8"),
        )
    )
    assert invalid_pipeline.status == 400
    assert parse_json(invalid_pipeline)["code"] == "validation_error"

    for path, key in (("/v1/commentary", "commentary"), ("/v1/charts", "charts")):
        response = api.handle(
            ApiRequest(
                "POST",
                path,
                headers={"Content-Type": "application/json"},
                body=json.dumps({"dataset_id": dataset_id}).encode("utf-8"),
            )
        )
        assert response.status == 200
        assert parse_json(response)["filename"] == "sales.csv"
        assert key in parse_json(response)

    csv_report = api.handle(
        ApiRequest(
            "POST",
            "/v1/report?format=csv",
            headers={"Content-Type": "application/json"},
            body=json.dumps({"dataset_id": dataset_id}).encode("utf-8"),
        )
    )
    assert csv_report.status == 200
    assert csv_report.headers["content-type"] == "text/csv; charset=utf-8"
    assert csv_report.body.startswith(b"region,amount")
    assert 'attachment; filename="report.csv"' == csv_report.headers["content-disposition"]

    html_report = api.handle(
        ApiRequest(
            "POST",
            "/v1/report?format=html",
            headers={"Content-Type": "application/json"},
            body=json.dumps({"dataset_id": dataset_id}).encode("utf-8"),
        )
    )
    assert html_report.status == 200
    assert html_report.headers["content-type"] == "text/html; charset=utf-8"
    assert b"<!doctype html>" in html_report.body
    assert b"Dataset has 3 rows" not in html_report.body or b"Commentary" in html_report.body

    xlsx_report = api.handle(
        ApiRequest(
            "POST",
            "/v1/report?format=xlsx",
            headers={"Content-Type": "application/json"},
            body=json.dumps({"dataset_id": dataset_id}).encode("utf-8"),
        )
    )
    assert xlsx_report.status == 200
    assert xlsx_report.body.startswith(b"PK")
    assert xlsx_report.headers["content-type"].endswith("spreadsheetml.sheet")

    bad_format = api.handle(
        ApiRequest(
            "POST",
            "/v1/report?format=pdf",
            headers={"Content-Type": "application/json"},
            body=json.dumps({"dataset_id": dataset_id}).encode("utf-8"),
        )
    )
    assert bad_format.status == 400
    assert parse_json(bad_format)["code"] == "bad_format"


def test_store_disabled_and_store_eviction() -> None:
    disabled = DataKitApi()
    response = disabled.handle(
        ApiRequest(
            "POST",
            "/v1/profile",
            headers={"Content-Type": "application/json"},
            body=b'{"dataset_id": "ds-1"}',
        )
    )
    assert response.status == 400
    assert parse_json(response)["code"] == "dataset_not_stored"

    api = DataKitApi(ApiConfig(store_enabled=True, max_store_items=1))
    first = parse_json(api.handle(csv_upload()))
    second = parse_json(api.handle(csv_upload()))
    assert first["dataset_id"] == "ds-1"
    assert second["dataset_id"] == "ds-2"
    evicted = api.handle(
        ApiRequest(
            "POST",
            "/v1/profile",
            headers={"Content-Type": "application/json"},
            body=b'{"dataset_id": "ds-1"}',
        )
    )
    assert evicted.status == 400
    assert parse_json(evicted)["code"] == "dataset_not_found"


def test_row_scope_hook_applies_to_uploads_and_stored_datasets() -> None:
    seen_headers: list[dict[str, str]] = []

    def scope(headers: dict[str, str], rows: list[dict[str, object]]):
        seen_headers.append(headers)
        tenant = headers.get("x-tenant")
        if tenant == "deny":
            raise RowScopeDenied("tenant is not allowed")
        if tenant == "broken":
            raise RuntimeError("scope failed")
        if tenant:
            return [row for row in rows if row.get("region") == tenant]
        return rows

    api = DataKitApi(ApiConfig(store_enabled=True), row_scope=scope)
    headers, body = multipart({"file": ("sales.csv", b"region,amount\nLagos,100\nAbuja,250\n")})
    headers["X-Tenant"] = "Lagos"
    response = api.handle(ApiRequest("POST", "/v1/datasets", headers=headers, body=body))
    assert response.status == 200
    payload = parse_json(response)
    assert payload["profile"]["row_count"] == 1
    assert seen_headers[-1]["x-tenant"] == "Lagos"

    stored = api.handle(
        ApiRequest(
            "POST",
            "/v1/profile",
            headers={"Content-Type": "application/json", "X-Tenant": "Lagos"},
            body=json.dumps({"dataset_id": payload["dataset_id"]}).encode("utf-8"),
        )
    )
    assert stored.status == 200
    assert parse_json(stored)["profile"]["row_count"] == 1

    denied = api.handle(
        ApiRequest(
            "POST",
            "/v1/profile",
            headers={"Content-Type": "application/json", "X-Tenant": "deny"},
            body=json.dumps({"dataset_id": payload["dataset_id"]}).encode("utf-8"),
        )
    )
    assert denied.status == 403
    assert parse_json(denied)["code"] == "row_scope_denied"

    broken = api.handle(
        ApiRequest(
            "POST",
            "/v1/profile",
            headers={"Content-Type": "application/json", "X-Tenant": "broken"},
            body=json.dumps({"dataset_id": payload["dataset_id"]}).encode("utf-8"),
        )
    )
    assert broken.status == 403


def test_create_server_handles_local_requests() -> None:
    server = create_server(api=DataKitApi())
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        port = server.server_address[1]
        connection = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
        connection.request("GET", "/health")
        health = connection.getresponse()
        body = health.read()
        assert health.status == 200
        assert json.loads(body)["status"] == "ok"

        headers, payload = multipart({"file": ("sales.csv", b"region,amount\nLagos,100\n")})
        connection.request("POST", "/v1/datasets", body=payload, headers=headers)
        uploaded = connection.getresponse()
        uploaded_body = uploaded.read()
        assert uploaded.status == 200
        assert json.loads(uploaded_body)["profile"]["row_count"] == 1

        connection.request("GET", "/v1/unknown")
        missing = connection.getresponse()
        missing.read()
        assert missing.status == 404
        connection.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=2)


def test_api_config_defaults_and_custom_report_title() -> None:
    config = ApiConfig()
    assert config.store_enabled is False
    assert config.max_upload_bytes > 0
    assert "csv" in config.allowed_extensions
    assert "parquet" in config.allowed_extensions
