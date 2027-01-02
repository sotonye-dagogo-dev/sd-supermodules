/**
 * Local scenario schema and validator. The JSON Schema file mirrors this
 * contract. The package uses a small local validator because no validator
 * dependency is authorized.
 */

export const SCENARIO_MODULES = ["ads", "payments", "theming"] as const;
export type ScenarioModule = (typeof SCENARIO_MODULES)[number];

export const SCENARIO_APPS = ["react", "cdn", "both"] as const;
export type ScenarioApp = (typeof SCENARIO_APPS)[number];

export interface PlaygroundScenario {
  readonly id: string;
  readonly module: ScenarioModule;
  readonly title: string;
  readonly area: string;
  readonly steps: readonly string[];
  readonly expected: readonly string[];
  readonly app?: ScenarioApp;
}

export interface ScenarioValidationIssue {
  readonly path: string;
  readonly message: string;
}

export const SCENARIO_SCHEMA = Object.freeze({
  $id: "https://sd-supermodules.local/schemas/playground-scenario.schema.json",
  type: "object",
  additionalProperties: false,
  required: ["id", "module", "title", "area", "steps", "expected"],
  properties: {
    id: { type: "string", pattern: "^[a-z0-9-]+$", minLength: 3 },
    module: { type: "string", enum: ["ads", "payments", "theming"] },
    title: { type: "string", minLength: 3 },
    area: { type: "string", minLength: 3 },
    steps: {
      type: "array",
      minItems: 1,
      items: { type: "string", minLength: 3 },
    },
    expected: {
      type: "array",
      minItems: 1,
      items: { type: "string", minLength: 3 },
    },
    app: { type: "string", enum: ["react", "cdn", "both"] },
  },
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkStringArray(value: unknown, path: string, issues: ScenarioValidationIssue[]): void {
  if (!Array.isArray(value) || value.length < 1) {
    issues.push({ path, message: "expected a non-empty array" });
    return;
  }
  value.forEach((item, index) => {
    if (typeof item !== "string" || item.trim().length < 3) {
      issues.push({
        path: `${path}[${index}]`,
        message: "expected a string of at least 3 characters",
      });
    }
  });
}

export function validateScenario(input: unknown): readonly ScenarioValidationIssue[] {
  const issues: ScenarioValidationIssue[] = [];
  if (!isRecord(input)) {
    return [{ path: "$", message: "expected an object" }];
  }
  const allowed = new Set(["id", "module", "title", "area", "steps", "expected", "app"]);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) {
      issues.push({ path: key, message: "unexpected property" });
    }
  }
  if (typeof input.id !== "string" || !/^[a-z0-9-]+$/.test(input.id) || input.id.length < 3) {
    issues.push({ path: "id", message: "expected a lowercase id of at least 3 characters" });
  }
  if (
    typeof input.module !== "string" ||
    !(SCENARIO_MODULES as readonly string[]).includes(input.module)
  ) {
    issues.push({ path: "module", message: "expected ads, payments, or theming" });
  }
  if (typeof input.title !== "string" || input.title.trim().length < 3) {
    issues.push({ path: "title", message: "expected a title of at least 3 characters" });
  }
  if (typeof input.area !== "string" || input.area.trim().length < 3) {
    issues.push({ path: "area", message: "expected an area of at least 3 characters" });
  }
  checkStringArray(input.steps, "steps", issues);
  checkStringArray(input.expected, "expected", issues);
  if (
    input.app !== undefined &&
    (typeof input.app !== "string" || !(SCENARIO_APPS as readonly string[]).includes(input.app))
  ) {
    issues.push({ path: "app", message: "expected react, cdn, or both" });
  }
  return Object.freeze(issues);
}

export function validateScenarioList(input: unknown): readonly ScenarioValidationIssue[] {
  if (!Array.isArray(input)) {
    return [{ path: "$", message: "expected an array of scenarios" }];
  }
  const issues: ScenarioValidationIssue[] = [];
  const seen = new Set<string>();
  input.forEach((item, index) => {
    for (const issue of validateScenario(item)) {
      issues.push({ path: `$[${index}].${issue.path}`, message: issue.message });
    }
    if (isRecord(item) && typeof item.id === "string") {
      if (seen.has(item.id)) {
        issues.push({ path: `$[${index}].id`, message: "duplicate scenario id" });
      }
      seen.add(item.id);
    }
  });
  return Object.freeze(issues);
}

export function assertValidScenarioList(input: unknown): readonly PlaygroundScenario[] {
  const issues = validateScenarioList(input);
  if (issues.length > 0) {
    const first = issues[0];
    throw new Error(
      `Invalid playground scenarios at ${first?.path ?? "$"}: ${first?.message ?? "invalid"}`,
    );
  }
  return input as readonly PlaygroundScenario[];
}
