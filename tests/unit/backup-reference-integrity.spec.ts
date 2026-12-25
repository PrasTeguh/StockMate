import { describe, expect, it } from "vitest";
import { validateBackupDocument } from "../../src/database/backup-contracts";

const householdId = "018bcfe5-6800-7000-8000-000000000001";
const itemId = "018bcfe5-6800-7000-8000-000000000002";
const foreignId = "018bcfe5-6800-7000-8000-000000000099";

function backup(): any {
  return {
    schema_version: 1,
    exported_at: "2026-12-25T10:00:00.000Z",
    household: { id: householdId, name: "Rumah" },
    data: {
      memberships: [],
      categories: [],
      storage_locations: [],
      inventory_items: [{ id: itemId, household_id: householdId, name: "Beras", last_mutation_id: null }],
      stock_movements: [],
      shopping_lists: [],
      shopping_list_items: [],
    },
  };
}

describe("portable backup reference integrity", () => {
  it("rejects IDs reused across collections", () => {
    const value = backup();
    value.data.categories.push({ id: itemId, household_id: householdId, name: "Duplikat" });
    expect(() => validateBackupDocument(value)).toThrow(/reused across collections/);
  });

  it("rejects missing category, location, item, list, and shopping references", () => {
    const category = backup();
    category.data.inventory_items[0].category_id = foreignId;
    expect(() => validateBackupDocument(category)).toThrow(/missing or invalid record/);

    const movement = backup();
    movement.data.stock_movements.push({
      id: "018bcfe5-6800-7000-8000-000000000003",
      household_id: householdId,
      inventory_item_id: foreignId,
    });
    expect(() => validateBackupDocument(movement)).toThrow(/missing or invalid record/);

    const line = backup();
    line.data.shopping_list_items.push({
      id: "018bcfe5-6800-7000-8000-000000000004",
      household_id: householdId,
      shopping_list_id: foreignId,
      inventory_item_id: itemId,
      category_id: null,
    });
    expect(() => validateBackupDocument(line)).toThrow(/missing or invalid record/);
  });

  it("rejects mutation-operation references because that ledger is not portable", () => {
    const value = backup();
    value.data.inventory_items[0].last_mutation_id = foreignId;
    expect(() => validateBackupDocument(value)).toThrow(/last_mutation_id cannot be restored/);
  });
});
