import { describe, expect, it } from "vitest";
import { validateBackupDocument } from "../../src/database/backup-contracts";

const base = {
  schema_version: 1,
  exported_at: "2026-12-25T10:00:00.000Z",
  household: { id: "018bcfe5-6800-7000-8000-000000000001", name: "Rumah" },
  data: {
    memberships: [],
    categories: [],
    storage_locations: [],
    inventory_items: [],
    stock_movements: [],
    shopping_lists: [],
    shopping_list_items: [],
  },
};

describe("backup size and sensitive-field boundaries", () => {
  it("applies size limits to already-parsed objects as well as JSON strings", () => {
    const large = { ...base, household: { ...base.household, name: "x".repeat(1000) } };
    expect(() => validateBackupDocument(large, { maxBytes: 100 })).toThrow(/maximum allowed size/);
    expect(() => validateBackupDocument(JSON.stringify(large), { maxBytes: 100 })).toThrow(/maximum allowed size/);
  });

  it("rejects generic tokens and auth objects wherever they appear", () => {
    expect(() => validateBackupDocument({ ...base, auth: { provider: "password" } })).toThrow(/prohibited sensitive field/);
    expect(() => validateBackupDocument({ ...base, data: { ...base.data, inventory_items: [{ id: "018bcfe5-6800-7000-8000-000000000002", household_id: base.household.id, access_token: "x" }] } })).toThrow(/prohibited sensitive field/);
  });
});
