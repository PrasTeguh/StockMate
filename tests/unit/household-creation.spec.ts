import { describe, expect, it, vi } from "vitest";
import { buildHouseholdCreationPlan, createHouseholdWithOwner, DEFAULT_CATEGORY_NAMES } from "../../src/database/household-creation";

function ids() {
  let value = 300;
  return () => `018bcfe5-6800-7000-8000-${String(value++).padStart(12, "0")}`;
}

describe("atomic household creation", () => {
  it("creates one household, one initial Owner, and all default categories in one plan", () => {
    const plan = buildHouseholdCreationPlan("  Rumah Baru  ", "authenticated-user", { nowMs: 100, createId: ids() });
    expect(plan.statements).toHaveLength(2 + DEFAULT_CATEGORY_NAMES.length);
    expect(plan.statements[0].values).toEqual([plan.householdId, "Rumah Baru", "authenticated-user", 100, 100]);
    expect(plan.statements[1].sql).toContain("'owner','active'");
    expect(plan.statements[1].values).toEqual([expect.any(String), plan.householdId, "authenticated-user", 100, 100, 100]);
    expect(plan.statements.slice(2).map((statement) => statement.values[2])).toEqual(DEFAULT_CATEGORY_NAMES);
    expect(plan.statements.slice(2).every((statement) => statement.sql.includes("is_default"))).toBe(true);
  });

  it("rejects invalid household names and duplicate generated IDs before writes", () => {
    expect(() => buildHouseholdCreationPlan(" ", "user", { createId: ids() })).toThrow(/household name/);
    const duplicateId = () => "018bcfe5-6800-7000-8000-000000000300";
    expect(() => buildHouseholdCreationPlan("Rumah", "user", { createId: duplicateId })).toThrow(/unique UUIDv7/);
  });

  it("executes the entire household bootstrap as one D1 batch", async () => {
    const batch = vi.fn().mockResolvedValue([]);
    const db = {
      prepare: vi.fn(() => ({ bind: vi.fn(() => ({ prepared: true })) })),
      batch,
    } as unknown as D1Database;
    const result = await createHouseholdWithOwner(db, "Rumah", "authenticated-user", { nowMs: 100, createId: ids() });
    expect(batch).toHaveBeenCalledTimes(1);
    expect(batch.mock.calls[0][0]).toHaveLength(12);
    expect(result.seededCategoryCount).toBe(10);
  });
});
