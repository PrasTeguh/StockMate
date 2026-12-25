import { describe, expect, it } from "vitest";
import { validateBackupDocument } from "../../src/database/backup-contracts";

const householdId = "018bcfe5-6800-7000-8000-000000000001";

function documentWith(extra: Record<string, unknown>) {
  return {
    schema_version: 1,
    exported_at: "2026-12-25T10:00:00.000Z",
    household: { id: householdId, name: "Rumah" },
    data: {
      memberships: [],
      categories: [],
      storage_locations: [],
      inventory_items: [{ id: "018bcfe5-6800-7000-8000-000000000002", household_id: householdId, ...extra }],
      stock_movements: [],
      shopping_lists: [],
      shopping_list_items: [],
    },
  };
}

describe("backup secret exclusion", () => {
  it("rejects push endpoint and encrypted secret fields nested in domain rows", () => {
    expect(() => validateBackupDocument(documentWith({ push_endpoint: "https://push.example" }))).toThrow(/prohibited sensitive field/);
    expect(() => validateBackupDocument(documentWith({ encrypted_secret: "ciphertext" }))).toThrow(/prohibited sensitive field/);
  });

  it("rejects auth and reset-token material at the root", () => {
    expect(() => validateBackupDocument({ ...documentWith({}), auth: { password: "x" } })).toThrow(/prohibited sensitive field/);
    expect(() => validateBackupDocument({ ...documentWith({}), reset_token: "x" })).toThrow(/prohibited sensitive field/);
  });
});
