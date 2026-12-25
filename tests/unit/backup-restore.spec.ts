import { describe, expect, it, vi } from "vitest";
import { buildBackupRestorePlan, restoreBackupToNewHousehold } from "../../src/database/backup-restore";

const sourceHousehold = "018bcfe5-6800-7000-8000-000000000001";
const categoryId = "018bcfe5-6800-7000-8000-000000000002";
const locationId = "018bcfe5-6800-7000-8000-000000000003";
const itemId = "018bcfe5-6800-7000-8000-000000000004";
const movementId = "018bcfe5-6800-7000-8000-000000000005";
const listId = "018bcfe5-6800-7000-8000-000000000006";
const lineId = "018bcfe5-6800-7000-8000-000000000007";

function document() {
  return {
    schema_version: 1,
    exported_at: "2026-12-25T10:00:00.000Z",
    household: { id: sourceHousehold, name: "Rumah asal" },
    data: {
      memberships: [{ id: "018bcfe5-6800-7000-8000-000000000008", household_id: sourceHousehold, user_id: "former-user", role: "owner" }],
      categories: [{ id: categoryId, household_id: sourceHousehold, name: "Makanan", is_default: 0, created_at: 10, updated_at: 11, archived_at: null }],
      storage_locations: [{ id: locationId, household_id: sourceHousehold, name: "Dapur", created_at: 10, updated_at: 11, archived_at: null }],
      inventory_items: [{
        id: itemId, household_id: sourceHousehold, name: "Beras", notes: null, barcode: null, image_object_key: null,
        category_id: categoryId, storage_location_id: locationId, unit_label: "kg", quantity_units: 5000, quantity_scale: 3,
        minimum_stock_units: 1000, purchase_price_idr: 15000, expiry_date: "2027-01-01", version: 2,
        last_mutation_id: null, created_at: 10, updated_at: 11, archived_at: null,
      }],
      stock_movements: [{
        id: movementId, household_id: sourceHousehold, inventory_item_id: itemId, actor_user_id: "former-user",
        operation_id: null, movement_type: "stock_in", quantity_delta_units: 5000, quantity_before_units: 0,
        quantity_after_units: 5000, unit_price_idr: 15000, total_price_idr: 75000, note: "Import awal", created_at: 11,
      }],
      shopping_lists: [{ id: listId, household_id: sourceHousehold, name: "Belanja", status: "active", created_by_user_id: "former-user", version: 1, created_at: 10, updated_at: 11, archived_at: null }],
      shopping_list_items: [{
        id: lineId, household_id: sourceHousehold, shopping_list_id: listId, inventory_item_id: itemId,
        category_id: categoryId, name_snapshot: "Beras", unit_label: "kg", quantity_scale: 3,
        requested_units: 10000, purchased_units: 5000, version: 2, created_at: 10, updated_at: 11, archived_at: null,
      }],
    },
  };
}

function ids() {
  let counter = 100;
  return () => `018bcfe5-6800-7000-8000-${String(counter++).padStart(12, "0")}`;
}

describe("backup restore executor", () => {
  it("creates a new household, initial Owner, and consistently remaps all portable references", () => {
    const plan = buildBackupRestorePlan(document(), "authenticated-user", { nowMs: 99, createId: ids() });
    expect(plan.householdId).not.toBe(sourceHousehold);
    expect(plan.statements[0].sql).toContain("INSERT INTO households");
    expect(plan.statements[0].values).toEqual([plan.householdId, "Rumah asal", "authenticated-user", 99, 99, null]);
    expect(plan.statements[1].sql).toContain("INSERT INTO household_memberships");
    expect(plan.statements[1].values).toEqual([expect.any(String), plan.householdId, "authenticated-user", "owner", "active", 99, 99, 99]);

    const item = plan.statements.find((statement) => statement.sql.startsWith("INSERT INTO inventory_items"));
    const movement = plan.statements.find((statement) => statement.sql.startsWith("INSERT INTO stock_movements"));
    const list = plan.statements.find((statement) => statement.sql.startsWith("INSERT INTO shopping_lists"));
    const line = plan.statements.find((statement) => statement.sql.startsWith("INSERT INTO shopping_list_items"));
    expect(item?.values[0]).not.toBe(itemId);
    expect(item?.values[1]).toBe(plan.householdId);
    expect(item?.values[6]).not.toBe(categoryId);
    expect(item?.values[7]).not.toBe(locationId);
    expect(item?.values[15]).toBeNull();
    expect(movement?.values[2]).toBe(item?.values[0]);
    expect(movement?.values[3]).toBeNull();
    expect(movement?.values[4]).toBeNull();
    expect(list?.values[4]).toBe("authenticated-user");
    expect(line?.values[2]).toBe(list?.values[0]);
    expect(line?.values[3]).toBe(item?.values[0]);
    expect(line?.values[4]).not.toBe(categoryId);
    expect(plan.statements.some((statement) => statement.sql.startsWith("INSERT INTO household_memberships") && statement.values.includes("former-user"))).toBe(false);
    expect(plan.counts).toEqual({ categories: 1, storage_locations: 1, inventory_items: 1, stock_movements: 1, shopping_lists: 1, shopping_list_items: 1 });
  });

  it("validates the whole payload before executing any D1 write", async () => {
    const batch = vi.fn();
    const db = {
      prepare: vi.fn(() => ({ bind: vi.fn(() => ({})) })),
      batch,
    } as unknown as D1Database;
    const invalid = document();
    invalid.data.inventory_items[0].quantity_scale = 9;
    await expect(restoreBackupToNewHousehold(db, invalid, "authenticated-user", { createId: ids() })).rejects.toThrow(/quantity_scale/);
    expect(batch).not.toHaveBeenCalled();
  });

  it("executes the prepared restore as exactly one D1 batch", async () => {
    const batch = vi.fn().mockResolvedValue([]);
    const db = {
      prepare: vi.fn(() => ({ bind: vi.fn(() => ({ prepared: true })) })),
      batch,
    } as unknown as D1Database;
    const result = await restoreBackupToNewHousehold(db, document(), "authenticated-user", { nowMs: 99, createId: ids() });
    expect(batch).toHaveBeenCalledTimes(1);
    expect(batch.mock.calls[0][0]).toHaveLength(8);
    expect(result.householdId).not.toBe(sourceHousehold);
  });
});
