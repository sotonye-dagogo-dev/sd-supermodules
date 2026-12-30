import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..", "..");

interface ParsedSql {
  readonly tables: ReadonlyMap<string, readonly string[]>;
}

interface ParsedPrisma {
  readonly tables: ReadonlyMap<string, readonly string[]>;
}

function parseSqlTables(sql: string): ParsedSql {
  const tables = new Map<string, string[]>();
  const withoutComments = sql.replace(/--[^\n]*/g, "");
  const pattern = /CREATE TABLE IF NOT EXISTS\s+(\w+)\s*\(([\s\S]*?)\n\);/g;
  for (const match of withoutComments.matchAll(pattern)) {
    const table = match[1];
    const body = match[2];
    if (table === undefined || body === undefined) continue;
    const columns: string[] = [];
    for (const rawLine of body.split("\n")) {
      const line = rawLine.trim();
      if (line.length === 0 || line.startsWith("--")) continue;
      if (/^(UNIQUE|CHECK|PRIMARY|FOREIGN|CONSTRAINT)\b/i.test(line)) continue;
      const column = /^([a-z_][a-z0-9_]*)\s+/i.exec(line);
      if (column?.[1] !== undefined) {
        columns.push(column[1]);
      }
    }
    tables.set(table, columns.sort());
  }
  return { tables };
}

interface RawModel {
  readonly name: string;
  readonly lines: readonly string[];
}

function parsePrismaModels(schema: string): ParsedPrisma {
  const models: RawModel[] = [];
  let currentName: string | null = null;
  let currentLines: string[] = [];
  for (const rawLine of schema.split(/\r?\n/)) {
    if (currentName === null) {
      const start = /^\s*model\s+(\w+)\s*\{\s*$/.exec(rawLine);
      if (start?.[1] !== undefined) {
        currentName = start[1];
        currentLines = [];
      }
      continue;
    }
    if (/^\s*}\s*$/.test(rawLine)) {
      models.push({ name: currentName, lines: currentLines });
      currentName = null;
      currentLines = [];
      continue;
    }
    currentLines.push(rawLine);
  }
  const modelNames = new Set(models.map((item) => item.name));
  const tables = new Map<string, string[]>();
  for (const model of models) {
    let table = model.name;
    const columns: string[] = [];
    for (const rawLine of model.lines) {
      const line = rawLine.trim();
      if (line.length === 0 || line.startsWith("//")) continue;
      if (line.startsWith("@@")) {
        const mapTable = /^@@map\("([^"]+)"\)/.exec(line);
        if (mapTable?.[1] !== undefined) {
          table = mapTable[1];
        }
        continue;
      }
      const field = /^(\w+)\s+(\w+)(\[\])?/.exec(line);
      if (!field) continue;
      const fieldName = field[1];
      const fieldType = field[2];
      if (fieldName === undefined || fieldType === undefined) continue;
      if (modelNames.has(fieldType)) continue;
      const mapField = /@map\("([^"]+)"\)/.exec(line);
      columns.push(mapField?.[1] ?? fieldName);
    }
    tables.set(table, columns.sort());
  }
  return { tables };
}

function compareTables(
  label: string,
  sqlFile: string,
  prismaFile: string,
): {
  sql: ParsedSql;
  prisma: ParsedPrisma;
} {
  const sql = parseSqlTables(readFileSync(sqlFile, "utf8"));
  const prisma = parsePrismaModels(readFileSync(prismaFile, "utf8"));
  expect([...sql.tables.keys()].sort(), `${label} table names`).toEqual(
    [...prisma.tables.keys()].sort(),
  );
  for (const [table, columns] of sql.tables) {
    expect(prisma.tables.get(table), `${label} columns for ${table}`).toEqual(columns);
  }
  return { sql, prisma };
}

describe("SQL and Prisma schema parity", () => {
  const shared = compareTables(
    "shared",
    join(root, "shared", "migrations", "sql", "001_init.sql"),
    join(root, "shared", "migrations", "prisma", "schema.prisma"),
  );

  compareTables(
    "payments",
    join(root, "payments", "migrations", "sql", "001_payments.sql"),
    join(root, "payments", "migrations", "prisma", "schema.prisma"),
  );

  const ads = compareTables(
    "ads",
    join(root, "ads", "migrations", "sql", "001_ads.sql"),
    join(root, "ads", "migrations", "prisma", "schema.prisma"),
  );

  it("aligns the intentional shared and ads table overlap", () => {
    expect(shared.sql.tables.get("ad_events")).toEqual(ads.sql.tables.get("ad_events"));
    const sharedSlots = shared.sql.tables.get("ad_slots") ?? [];
    const adsSlots = ads.sql.tables.get("ad_slots") ?? [];
    for (const column of sharedSlots) {
      expect(adsSlots).toContain(column);
    }
    const adsSql = readFileSync(join(root, "ads", "migrations", "sql", "001_ads.sql"), "utf8");
    for (const column of adsSlots) {
      if (sharedSlots.includes(column)) continue;
      expect(adsSql).toContain(`ALTER TABLE ad_slots ADD COLUMN IF NOT EXISTS ${column}`);
    }
  });

  it("documents Prisma triggers in a raw SQL migration and keeps schema constraints", () => {
    const sharedSql = readFileSync(
      join(root, "shared", "migrations", "sql", "001_init.sql"),
      "utf8",
    );
    const triggerSql = readFileSync(
      join(root, "shared", "migrations", "prisma", "001_ledger_triggers.sql"),
      "utf8",
    );
    for (const snippet of [
      "ledger_transactions_append_only",
      "ledger_entries_append_only",
      "ledger_transactions_balanced",
      "ledger_entries_balanced",
      "DEFERRABLE INITIALLY DEFERRED",
    ]) {
      expect(sharedSql).toContain(snippet);
      expect(triggerSql).toContain(snippet);
    }
    expect(sharedSql).toContain("UNIQUE (scope, key)");
    expect(sharedSql).toContain("CHECK (balance_minor >= 0)");
    const paymentsSql = readFileSync(
      join(root, "payments", "migrations", "sql", "001_payments.sql"),
      "utf8",
    );
    expect(paymentsSql).toContain("UNIQUE (provider, event_id)");
  });
});
