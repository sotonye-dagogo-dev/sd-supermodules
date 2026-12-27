import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDataKitApiClient, DataKitApiError, type DataKitApiClient } from "../src/index.js";

interface CapturedRequest {
  readonly method: string;
  readonly url: string;
  readonly headers: IncomingMessage["headers"];
  readonly body: Buffer;
}

function readBody(request: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks)));
    request.on("error", reject);
  });
}

function sendJson(response: ServerResponse, status: number, payload: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(payload));
}

describe("generated data kit API client", () => {
  let server: Server;
  let client: DataKitApiClient;
  const requests: CapturedRequest[] = [];

  beforeAll(async () => {
    server = createServer(async (request, response) => {
      const body = await readBody(request);
      requests.push({
        method: request.method ?? "",
        url: request.url ?? "",
        headers: request.headers,
        body,
      });
      const url = request.url ?? "/";
      if (url === "/health") {
        sendJson(response, 200, {
          status: "ok",
          version: "0.1.0",
          ai_enabled: false,
          network_enabled: false,
        });
        return;
      }
      if (url === "/openapi.json") {
        sendJson(response, 200, { openapi: "3.1.0" });
        return;
      }
      if (url === "/v1/datasets") {
        sendJson(response, 200, {
          dataset_id: "ds-1",
          stored: true,
          retention: "memory",
          filename: "sales.csv",
          profile: { row_count: 2, column_count: 2, columns: [] },
        });
        return;
      }
      if (url === "/v1/profile") {
        if (body.toString("utf8").includes("missing")) {
          sendJson(response, 400, { error: "dataset not found", code: "dataset_not_found" });
          return;
        }
        sendJson(response, 200, {
          filename: "sales.csv",
          profile: { row_count: 2, column_count: 2, columns: [] },
        });
        return;
      }
      if (url === "/v1/pipeline") {
        sendJson(response, 200, {
          filename: "sales.csv",
          dry_run: true,
          row_count: 1,
          preview: [{ region: "Lagos", amount: 100 }],
          logs: [],
        });
        return;
      }
      if (url === "/v1/commentary") {
        sendJson(response, 200, {
          filename: "sales.csv",
          commentary: { locale: "en", insight_count: 0, insights: [] },
        });
        return;
      }
      if (url === "/v1/charts") {
        sendJson(response, 200, {
          filename: "sales.csv",
          charts: [
            {
              format: "sd-chart-spec/1",
              type: "bar",
              title: "Amount by region",
              data: [{ label: "Lagos", value: 100 }],
              encoding: { x: "label", y: "value" },
              accessible: true,
              text_summary: "Amount by region bar chart.",
            },
          ],
        });
        return;
      }
      if (url.startsWith("/v1/report")) {
        response.writeHead(200, {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": 'attachment; filename="report.csv"',
        });
        response.end("region,amount\nLagos,100\n");
        return;
      }
      sendJson(response, 404, { error: "route not found", code: "not_found" });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address() as AddressInfo;
    client = createDataKitApiClient({ baseUrl: `http://127.0.0.1:${address.port}/` });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  beforeEach(() => {
    requests.length = 0;
  });

  it("reads health and the OpenAPI document", async () => {
    const health = await client.getHealth();
    expect(health).toEqual({
      status: "ok",
      version: "0.1.0",
      ai_enabled: false,
      network_enabled: false,
    });
    const openapi = await client.getOpenApi();
    expect(openapi.openapi).toBe("3.1.0");
    expect(requests.map((request) => request.method)).toEqual(["GET", "GET"]);
  });

  it("uploads a multipart file and returns the stored dataset", async () => {
    const result = await client.uploadDataset({
      file: "region,amount\nLagos,100\nAbuja,250\n",
      filename: "sales.csv",
    });
    expect(result.dataset_id).toBe("ds-1");
    expect(result.stored).toBe(true);
    expect(result.profile?.row_count).toBe(2);
    const upload = requests[0];
    expect(upload?.headers["content-type"]).toContain("multipart/form-data; boundary=");
    const body = upload?.body.toString("utf8") ?? "";
    expect(body).toContain('filename="sales.csv"');
    expect(body).toContain("Lagos,100");
  });

  it("sends stored dataset requests as JSON and applies request options", async () => {
    const controller = new AbortController();
    const profile = await client.getProfile(
      { dataset_id: "ds-1" },
      { headers: { "x-tenant": "Lagos" }, signal: controller.signal },
    );
    expect(profile.profile?.row_count).toBe(2);
    const request = requests[0];
    expect(request?.headers["content-type"]).toBe("application/json");
    expect(request?.headers["x-tenant"]).toBe("Lagos");
    expect(JSON.parse(request?.body.toString("utf8") ?? "{}")).toEqual({ dataset_id: "ds-1" });
  });

  it("calls pipeline, commentary, charts, and binary report endpoints", async () => {
    const pipeline = await client.runPipeline({
      dataset_id: "ds-1",
      pipeline: { steps: [{ type: "drop_duplicates" }] },
      dry_run: true,
    });
    expect(pipeline.dry_run).toBe(true);
    expect(pipeline.row_count).toBe(1);

    const commentary = await client.getCommentary({ dataset_id: "ds-1" });
    expect(commentary.commentary?.insight_count).toBe(0);

    const charts = await client.getChartSpecs({ dataset_id: "ds-1" });
    expect(charts.charts?.[0]?.type).toBe("bar");

    const report = await client.downloadReport({ dataset_id: "ds-1" }, { format: "csv" });
    expect(report.status).toBe(200);
    expect(report.contentType).toBe("text/csv; charset=utf-8");
    expect(report.filename).toBe("report.csv");
    expect(new TextDecoder().decode(report.data)).toBe("region,amount\nLagos,100\n");
    expect(requests.at(-1)?.url).toBe("/v1/report?format=csv");
  });

  it("throws a typed API error for failed requests", async () => {
    await expect(client.getProfile({ dataset_id: "missing" })).rejects.toMatchObject({
      name: "DataKitApiError",
      status: 400,
      code: "dataset_not_found",
      message: "dataset not found",
    });
    const error = new DataKitApiError(400, "bad_request", "bad request");
    expect(error.status).toBe(400);
  });
});
