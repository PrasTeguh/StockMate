import { describe, expect, it } from "vitest";
import { MAX_BACKUP_BYTES, parseBackupDocument, validateBackupDocument } from "../../src/database/backup-contracts";

const householdId = "018bcfe5-6800-7000-8000-000000000001";
const itemId = "018bcfe5-6800-7000-8000-000000000002";

function validBackup() {
  return {
    schema_version: 1,
    exported_at: "2026-12-25T10:00:00.000Z",
    household: { id: householdId, name: "Rumah" },
    data: {
      memberships: [],
      categories: [],
      storage_locations: [],
      inventory_items: [{ id: itemId, household_id: householdId, name: "Beras", quantity_units: 1000 }],
      stock_movements: [],
      shopping_lists: [],
      shopping_list_items: [],
    },
  };
}

describe("versioned backup validation", () => {
  it("accepts a valid domain-only household backup", () => {
    const parsed = parseBackupDocument(JSON.stringify(validBackup()));
    expect(parsed.schema_version).toBe(1);
    expect(parsed.data.inventory_items).toHaveLength(1);
  });

  it("rejects malformed JSON, unsupported versions, and invalid shapes", () => {
    expect(() => parseBackupDocument("{")).toThrow(/valid JSON/);
    expect(() => validateBackupDocument({ ...validBackup(), schema_version: 2 })).toThrow(/unsupported/);
    expect(() => validateBackupDocument({ ...validBackup(), data: { ...validBackup().data, categories: {} } })).toThrow(/must be an array/);
    expect(() => validateBackupDocument({ ...validBackup(), household: { id: "bad", name: "Rumah" } })).toThrow(/UUIDv7/);
  });

  it("rejects oversized, cross-household, and mismatched-household payloads", () => {
    const serialized = JSON.stringify(validBackup());
    expect(() => parseBackupDocument(serialized, { maxBytes: 10 })).toThrow(/maximum allowed size/);
    const foreign = validBackup();
    foreign.data.inventory_items[0].household_id = "018bcfe5-6800-7000-8000-000000000099";
    expect(() => validateBackupDocument(foreign)).toThrow(/cross-household/);
    expect(() => validateBackupDocument(validBackup(), { expectedHouseholdId: "018bcfe5-6800-7000-8000-000000000099" })).toThrow(/does not match/);
    expect(MAX_BACKUP_BYTES).toBe(5 * 1024 * 1024);
  });

  it("rejects duplicate IDs and sensitive auth/push material", () => {
    const duplicate = validBackup();
    duplicate.data.inventory_items.push({ ...duplicate.data.inventory_items[0] });
    expect(() => validateBackupDocument(duplicate)).toThrow(/duplicate IDs/);
    const sensitive = validBackup() as ReturnType<typeof validBackup> & { auth: { password: string } };
    sensitive.auth = { password: "do-not-export" };
    expect(() => validateBackupDocument(sensitive)).toThrow(/prohibited sensitive field/);
  });
});
