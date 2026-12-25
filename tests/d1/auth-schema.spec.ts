import { beforeAll, describe, expect, it } from "vitest";
import { env } from "cloudflare:workers";
import { getMigrations } from "better-auth/db/migration";
import { createStockMateAuthSchemaConfig } from "../../src/auth/schema-config";

const auth = createStockMateAuthSchemaConfig({
  DB: env.DB,
  APP_URL: "https://stockmate-schema.test",
  BETTER_AUTH_SECRET: "task-003-schema-test-secret-at-least-32-characters",
});

let generatedTables: Array<{ name: string; sql: string | null }> = [];

beforeAll(async () => {
  const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(auth.options);
  if (toBeCreated.length || toBeAdded.length) await runMigrations();
  const result = await env.DB.prepare(
    "SELECT name, sql FROM sqlite_master WHERE type='table' AND name IN ('user','session','account','verification') ORDER BY name",
  ).all<{ name: string; sql: string | null }>();
  generatedTables = result.results;
  console.info("TASK003_BETTER_AUTH_GENERATED_SQL", JSON.stringify(generatedTables));
});

describe("Better Auth schema generated from pinned Worker config", () => {
  it("creates the provider-owned core tables using Better Auth migrations", () => {
    expect(generatedTables.map((table) => table.name).sort()).toEqual([
      "account",
      "session",
      "user",
      "verification",
    ]);
    for (const table of generatedTables) {
      expect(table.sql).toBeTruthy();
    }
  });

  it("keeps credential/session schema provider-owned instead of duplicating it in domain SQL", async () => {
    const columns = await env.DB.prepare("PRAGMA table_info('account')").all<{ name: string }>();
    const names = columns.results.map((column) => column.name);
    expect(names).toContain("userId");
    expect(names).toContain("password");
    expect(names).toContain("providerId");
  });
});
