import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { format, resolveConfig } from "prettier";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const packageRoot = resolve(scriptDir, "..");
const specPath = join(packageRoot, "openapi.json");
const outputPath = join(packageRoot, "src", "generated.ts");

const spec = JSON.parse(readFileSync(specPath, "utf8"));
const check = process.argv.includes("--check");

function schemaType(schema) {
  if (!schema) {
    return "unknown";
  }
  if (schema.$ref) {
    return schema.$ref.split("/").at(-1);
  }
  if (schema.anyOf) {
    return schema.anyOf.map((option) => schemaType(option)).join(" | ");
  }
  if (schema.oneOf) {
    return schema.oneOf.map((option) => schemaType(option)).join(" | ");
  }
  if (schema.enum) {
    return schema.enum.map((value) => JSON.stringify(value)).join(" | ");
  }
  const type = schema.type;
  if (type === "string" && schema.format === "binary") {
    return "DataKitFileInput";
  }
  if (Array.isArray(type)) {
    return type.map((item) => schemaType({ ...schema, type: item })).join(" | ");
  }
  if (type === "string") {
    return "string";
  }
  if (type === "number" || type === "integer") {
    return "number";
  }
  if (type === "boolean") {
    return "boolean";
  }
  if (type === "null") {
    return "null";
  }
  if (type === "array") {
    const item = schema.items ? schemaType(schema.items) : "unknown";
    return `readonly ${item.includes(" | ") ? `(${item})` : item}[]`;
  }
  if (type === "object") {
    if (schema.properties) {
      const required = new Set(schema.required ?? []);
      const fields = Object.entries(schema.properties)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(
          ([name, child]) =>
            `  readonly ${name}${required.has(name) ? "" : "?"}: ${schemaType(child)};`,
        );
      return `{\n${fields.join("\n")}\n}`;
    }
    if (schema.additionalProperties && typeof schema.additionalProperties === "object") {
      return `Readonly<Record<string, ${schemaType(schema.additionalProperties)}>>`;
    }
    return "Readonly<Record<string, unknown>>";
  }
  return "unknown";
}

function interfaceFor(name, schema) {
  const comment = schema.description ? `/** ${schema.description} */\n` : "";
  if (schema.type === "object" && schema.properties) {
    const required = new Set(schema.required ?? []);
    const lines = Object.entries(schema.properties)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(
        ([property, child]) =>
          `  readonly ${property}${required.has(property) ? "" : "?"}: ${schemaType(child)};`,
      );
    return `${comment}export interface ${name} {\n${lines.join("\n")}\n}`;
  }
  return `${comment}export type ${name} = ${schemaType(schema)};`;
}

const schemaEntries = Object.entries(spec.components?.schemas ?? {}).sort(([left], [right]) =>
  left.localeCompare(right),
);
const schemaNames = new Map(schemaEntries);
const schemaSources = schemaEntries.map(([name, schema]) => interfaceFor(name, schema));

const operations = [];
for (const [path, pathItem] of Object.entries(spec.paths ?? {})) {
  for (const [method, operation] of Object.entries(pathItem)) {
    if (!operation || typeof operation !== "object" || !operation.operationId) {
      continue;
    }
    operations.push({ path, method, operation });
  }
}
operations.sort((left, right) =>
  left.operation.operationId.localeCompare(right.operation.operationId),
);

function responseHandling(operation) {
  const responses = operation.responses ?? {};
  const success = responses["200"] ?? responses.default;
  if (!success?.content) {
    return { kind: "json", type: "unknown" };
  }
  const entries = Object.entries(success.content).sort(([left], [right]) =>
    left.localeCompare(right),
  );
  const jsonEntry = entries.find(([contentType]) => contentType === "application/json");
  if (jsonEntry) {
    const schema = jsonEntry[1].schema;
    return { kind: "json", type: schemaType(schema) };
  }
  return { kind: "binary", type: "DataKitBinaryResponse" };
}

function toPascalCase(value) {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}

function parameterInterface(operation) {
  const parameters = (operation.parameters ?? []).filter((parameter) => parameter.in === "query");
  if (parameters.length === 0) {
    return null;
  }
  const name = `${toPascalCase(operation.operationId)}Query`;
  const fields = parameters
    .map((parameter) => {
      const optional = parameter.required ? "" : "?";
      return `  readonly ${parameter.name}${optional}: ${schemaType(parameter.schema)};`;
    })
    .join("\n");
  return { name, source: `export interface ${name} {\n${fields}\n}` };
}

const querySources = [];
const methodSources = [];
for (const { path, method, operation } of operations) {
  const name = operation.operationId;
  const query = parameterInterface(operation);
  if (query) {
    querySources.push(query.source);
  }
  const hasBody = Boolean(operation.requestBody);
  const response = responseHandling(operation);
  const parameters = [];
  if (hasBody) {
    const schemaName = Object.values(operation.requestBody.content ?? {})
      .map((entry) => schemaType(entry.schema))
      .find(Boolean);
    parameters.push(`body: ${schemaName ?? "DataKitRequest"}`);
  }
  if (query) {
    parameters.push(`params?: ${query.name}`);
  }
  parameters.push("options?: DataKitFetchOptions");
  const pathExpression = query
    ? `this.buildPath(${JSON.stringify(path)}, params)`
    : JSON.stringify(path);
  const methodLower = method.toLowerCase();
  const bodySetup = hasBody
    ? methodLower === "post" && path === "/v1/datasets"
      ? "    const requestBody = buildMultipartBody(body, true);\n"
      : "    const requestBody = buildRequestInit(body);\n"
    : "";
  const bodyArgument = hasBody ? "requestBody" : "undefined";
  const call =
    response.kind === "binary"
      ? `return this.requestBinary(${JSON.stringify(method.toUpperCase())}, ${pathExpression}, ${bodyArgument}, options);`
      : `return this.requestJson<${response.type}>(${JSON.stringify(method.toUpperCase())}, ${pathExpression}, ${bodyArgument}, options);`;
  const parameterLines = parameters.map((parameter) => `    ${parameter},`).join("\n");
  methodSources.push(
    `  async ${name}(\n${parameterLines}\n  ): Promise<${response.type}> {\n${bodySetup}    ${call}\n  }`,
  );
}

const helperMethods = `  private async requestJson<T>(
    method: string,
    path: string,
    requestBody: RequestBodyInit | undefined,
    options?: DataKitFetchOptions,
  ): Promise<T> {
    const response = await this.send(method, path, requestBody, options, "application/json");
    if (!response.ok) {
      throw await toApiError(response);
    }
    return (await response.json()) as T;
  }

  private async requestBinary(
    method: string,
    path: string,
    requestBody: RequestBodyInit | undefined,
    options?: DataKitFetchOptions,
  ): Promise<DataKitBinaryResponse> {
    const response = await this.send(method, path, requestBody, options, "*/*");
    if (!response.ok) {
      throw await toApiError(response);
    }
    const contentType = response.headers.get("content-type") ?? "application/octet-stream";
    const disposition = response.headers.get("content-disposition") ?? "";
    const match = /filename="([^"]+)"/.exec(disposition);
    const data = new Uint8Array(await response.arrayBuffer());
    return Object.freeze({
      status: response.status,
      contentType,
      filename: match?.[1] ?? "report",
      data,
    });
  }

  private async send(
    method: string,
    path: string,
    requestBody: RequestBodyInit | undefined,
    options: DataKitFetchOptions | undefined,
    accept: string,
  ): Promise<Response> {
    const headers: Record<string, string> = {
      accept,
      ...(options?.headers ?? {}),
    };
    const init: RequestInit = { method, headers };
    if (requestBody) {
      if (requestBody.contentType) {
        headers["content-type"] = requestBody.contentType;
      }
      if (requestBody.body !== undefined) {
        init.body = requestBody.body;
      }
    }
    if (options?.signal !== undefined) {
      init.signal = options.signal;
    }
    return this.fetchImpl(this.baseUrl + path, init);
  }

  private buildPath(path: string, params?: object): string {
    if (!params) {
      return path;
    }
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        query.set(key, String(value));
      }
    }
    const text = query.toString();
    return text.length > 0 ? \`\${path}?\${text}\` : path;
  }`;

const source = `// Generated from modules/data-kit/openapi.json by scripts/generate-client.mjs.
// Do not edit this file by hand.

export type DataKitFileInput = Blob | Uint8Array | string;

${schemaSources.join("\n\n")}

${querySources.join("\n\n")}

export interface DataKitFetchOptions {
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

export interface DataKitApiClientOptions {
  readonly baseUrl?: string;
  readonly fetchImpl?: typeof fetch;
}

export interface DataKitBinaryResponse {
  readonly status: number;
  readonly contentType: string;
  readonly filename: string;
  readonly data: Uint8Array;
}

interface RequestBodyInit {
  readonly body?: NonNullable<RequestInit["body"]>;
  readonly contentType?: string;
}

export class DataKitApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "DataKitApiError";
    this.status = status;
    this.code = code;
  }
}

async function toApiError(response: Response): Promise<DataKitApiError> {
  let code = "request_failed";
  let message = \`Request failed with status \${response.status}.\`;
  try {
    const payload = (await response.json()) as Partial<ErrorResponse>;
    if (typeof payload.code === "string" && payload.code.length > 0) {
      code = payload.code;
    }
    if (typeof payload.error === "string" && payload.error.length > 0) {
      message = payload.error;
    }
  } catch {
    // Keep the fallback message when the error body is not JSON.
  }
  return new DataKitApiError(response.status, code, message);
}

function buildMultipartBody(body: DataKitRequest, requireFile: boolean): RequestBodyInit {
  if (requireFile && body.file === undefined) {
    throw new DataKitApiError(400, "missing_file", "file field is required");
  }
  const form = new FormData();
  if (body.file !== undefined) {
    const filename = body.filename ?? "upload.csv";
    if (typeof body.file === "string") {
      form.append("file", new Blob([body.file]), filename);
    } else if (body.file instanceof Blob) {
      form.append("file", body.file, filename);
    } else {
      form.append("file", new Blob([body.file]), filename);
    }
  }
  if (body.dataset_id !== undefined) {
    form.append("dataset_id", body.dataset_id);
  }
  if (body.pipeline !== undefined) {
    form.append("pipeline", JSON.stringify(body.pipeline));
  }
  if (body.dry_run !== undefined) {
    form.append("dry_run", String(body.dry_run));
  }
  return { body: form };
}

function buildRequestInit(body: DataKitRequest): RequestBodyInit {
  if (body.file !== undefined) {
    return buildMultipartBody(body, false);
  }
  const payload: Record<string, unknown> = {};
  if (body.dataset_id !== undefined) {
    payload.dataset_id = body.dataset_id;
  }
  if (body.pipeline !== undefined) {
    payload.pipeline = body.pipeline;
  }
  if (body.dry_run !== undefined) {
    payload.dry_run = body.dry_run;
  }
  return {
    body: JSON.stringify(payload),
    contentType: "application/json",
  };
}

export class DataKitApiClient {
  readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: DataKitApiClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? "http://localhost:8000").replace(/\\/+$/, "");
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

${methodSources.join("\n\n")}

${helperMethods}
}
`;

const prettierConfig = (await resolveConfig(outputPath)) ?? {};
const formattedSource = await format(source, { ...prettierConfig, parser: "typescript" });

if (check) {
  const existing = readFileSync(outputPath, "utf8");
  if (existing !== formattedSource) {
    console.error(`${outputPath} is stale. Run node scripts/generate-client.mjs.`);
    process.exit(1);
  }
  console.log(`${outputPath} matches the OpenAPI document.`);
} else {
  writeFileSync(outputPath, formattedSource, "utf8");
  console.log(outputPath);
}
