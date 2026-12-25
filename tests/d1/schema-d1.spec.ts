import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { env } from "cloudflare:workers";
import migration from "../../migrations/0002_stockmate_domain.sql?raw";
import { restoreBackupToNewHousehold } from "../../src/database/backup-restore";
import { createHouseholdWithOwner } from "../../src/database/household-creation";
const now = 1_798_200_000_000;

function splitMigration(source: string): string[] {
  const withoutComments = source
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("--"))
    .join("\n");
  const statements: string[] = [];
  let current = "";
  let inTrigger = false;

  for (const char of withoutComments) {
    current += char;
    if (!inTrigger && /^\s*CREATE\s+TRIGGER\b/i.test(current)) inTrigger = true;
    if (char !== ";") continue;

    const candidate = current.trim().slice(0, -1).trim();
    if (inTrigger && !/\bEND\s*$/i.test(candidate)) continue;

    if (candidate && !/^PRAGMA\s+foreign_keys\s*=/i.test(candidate)) {
      statements.push(candidate);
    }
    current = "";
    inTrigger = false;
  }
  if (current.trim()) throw new Error("Unterminated SQL migration statement");
  return statements;
}
beforeAll(async () => {
  const statements = splitMigration(migration);
  await env.DB.batch(statements.map((statement) => env.DB.prepare(statement)));


});

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM mutation_assertions"),
    env.DB.prepare("DELETE FROM stock_movements"),
    env.DB.prepare("DELETE FROM shopping_list_items"),
    env.DB.prepare("DELETE FROM shopping_lists"),
    env.DB.prepare("DELETE FROM inventory_items"),
    env.DB.prepare("DELETE FROM mutation_operations"),
    env.DB.prepare("DELETE FROM categories"),
    env.DB.prepare("DELETE FROM storage_locations")
  ]);
  await env.DB.prepare(
    "INSERT OR IGNORE INTO households(id,name,created_by_user_id,created_at,updated_at) VALUES('h1','Rumah','u1',?,?)"
  ).bind(now, now).run();
  await env.DB.prepare(
    "INSERT OR IGNORE INTO household_memberships(id,household_id,user_id,role,status,joined_at,created_at,updated_at) VALUES('m1','h1','u1','owner','active',?,?,?)"
  ).bind(now, now, now).run();
  await env.DB.prepare("UPDATE household_memberships SET role='owner',status='active',household_id='h1' WHERE id='m1'").run();
  await env.DB.prepare("DELETE FROM household_memberships WHERE id<>'m1' AND household_id='h1'").run();
  await env.DB.prepare("UPDATE household_memberships SET role='owner',status='active',household_id='h1' WHERE id='m1'").run();
  await env.DB.prepare(
    "INSERT INTO inventory_items(id,household_id,name,unit_label,quantity_units,quantity_scale,version,created_at,updated_at) VALUES('i1','h1','Beras','kg',500,2,1,?,?)"
  ).bind(now, now).run();
  await env.DB.prepare(
    "INSERT INTO mutation_operations(id,household_id,actor_user_id,operation_type,idempotency_key,request_fingerprint,status,created_at) VALUES('op1','h1','u1','purchase.convert','idempotency-0001',?,'claimed',?)"
  ).bind("a".repeat(64), now).run();
  await env.DB.prepare(
    "INSERT INTO shopping_lists(id,household_id,name,created_by_user_id,created_at,updated_at) VALUES('sl1','h1','Belanja','u1',?,?)"
  ).bind(now, now).run();
  await env.DB.prepare(
    "INSERT INTO shopping_list_items(id,household_id,shopping_list_id,inventory_item_id,name_snapshot,unit_label,quantity_scale,requested_units,purchased_units,version,created_at,updated_at) VALUES('sli1','h1','sl1','i1','Beras','kg',2,1000,0,1,?,?)"
  ).bind(now, now).run();
});

describe("StockMate schema transaction guarantees on workerd D1", () => {


  it("creates a household, its only initial Owner, and ten default categories atomically", async () => {
    let next = 400;
    const createId = () => `018bcfe5-6800-7000-8000-${String(next++).padStart(12, "0")}`;
    const created = await createHouseholdWithOwner(env.DB, "Rumah bootstrap D1", "bootstrap-user", { nowMs: now, createId });
    expect(created.seededCategoryCount).toBe(10);
    const household = await env.DB.prepare("SELECT name FROM households WHERE id=?")
      .bind(created.householdId).first<{ name: string }>();
    const owner = await env.DB.prepare("SELECT role,status FROM household_memberships WHERE household_id=?")
      .bind(created.householdId).first<{ role: string; status: string }>();
    const counts = await env.DB.prepare("SELECT COUNT(*) AS total, SUM(is_default) AS defaults FROM categories WHERE household_id=?")
      .bind(created.householdId).first<{ total: number; defaults: number }>();
    expect(household?.name).toBe("Rumah bootstrap D1");
    expect(owner).toEqual({ role: "owner", status: "active" });
    expect(counts).toEqual({ total: 10, defaults: 10 });
  });

  it("rolls back household and Owner when default category seeding fails", async () => {
    let next = 500;
    const createId = () => `018bcfe5-6800-7000-8000-${String(next++).padStart(12, "0")}`;
    await env.DB.prepare(`
      CREATE TRIGGER fail_default_category_seed
      BEFORE INSERT ON categories
      WHEN NEW.name='Obat-obatan'
      BEGIN SELECT RAISE(ABORT,'forced category seed failure'); END
    `).run();
    try {
      await expect(createHouseholdWithOwner(env.DB, "Rumah gagal", "bootstrap-failure-user", { nowMs: now, createId }))
        .rejects.toThrow(/forced category seed failure/);
    } finally {
      await env.DB.prepare("DROP TRIGGER IF EXISTS fail_default_category_seed").run();
    }
    const household = await env.DB.prepare("SELECT COUNT(*) AS count FROM households WHERE name='Rumah gagal'")
      .first<{ count: number }>();
    const owner = await env.DB.prepare("SELECT COUNT(*) AS count FROM household_memberships WHERE user_id='bootstrap-failure-user'")
      .first<{ count: number }>();
    expect(household?.count).toBe(0);
    expect(owner?.count).toBe(0);
  });

  it("rolls back every restored row when a later insert fails in the same D1 batch", async () => {
    const sourceHousehold = "018bcfe5-6800-7000-8000-000000000101";
    const categoryId = "018bcfe5-6800-7000-8000-000000000102";
    const itemId = "018bcfe5-6800-7000-8000-000000000103";
    const movementId = "018bcfe5-6800-7000-8000-000000000104";
    let next = 200;
    const createId = () => `018bcfe5-6800-7000-8000-${String(next++).padStart(12, "0")}`;
    const newHouseholdId = "018bcfe5-6800-7000-8000-000000000200";
    await env.DB.prepare(`
      CREATE TRIGGER fail_restore_movement
      BEFORE INSERT ON stock_movements
      WHEN NEW.note='FAIL_RESTORE'
      BEGIN SELECT RAISE(ABORT,'forced restore failure'); END
    `).run();
    const backup = {
      schema_version: 1,
      exported_at: "2026-12-25T10:00:00.000Z",
      household: { id: sourceHousehold, name: "Rumah restore rollback" },
      data: {
        memberships: [],
        categories: [{ id: categoryId, household_id: sourceHousehold, name: "Makanan", is_default: 0, created_at: now, updated_at: now, archived_at: null }],
        storage_locations: [],
        inventory_items: [{
          id: itemId, household_id: sourceHousehold, name: "Beras", notes: null, barcode: null, image_object_key: null,
          category_id: categoryId, storage_location_id: null, unit_label: "kg", quantity_units: 100, quantity_scale: 0,
          minimum_stock_units: null, purchase_price_idr: null, expiry_date: null, version: 1, last_mutation_id: null,
          created_at: now, updated_at: now, archived_at: null,
        }],
        stock_movements: [{
          id: movementId, household_id: sourceHousehold, inventory_item_id: itemId, actor_user_id: "former-user",
          operation_id: null, movement_type: "stock_in", quantity_delta_units: 100, quantity_before_units: 0,
          quantity_after_units: 100, unit_price_idr: null, total_price_idr: null, note: "FAIL_RESTORE", created_at: now,
        }],
        shopping_lists: [],
        shopping_list_items: [],
      },
    };
    try {
      await expect(restoreBackupToNewHousehold(env.DB, backup, "restore-user", { nowMs: now, createId })).rejects.toThrow(/forced restore failure/);
    } finally {
      await env.DB.prepare("DROP TRIGGER IF EXISTS fail_restore_movement").run();
    }
    const household = await env.DB.prepare("SELECT COUNT(*) AS count FROM households WHERE id=?")
      .bind(newHouseholdId).first<{ count: number }>();
    const memberships = await env.DB.prepare("SELECT COUNT(*) AS count FROM household_memberships WHERE household_id=?")
      .bind(newHouseholdId).first<{ count: number }>();
    const categories = await env.DB.prepare("SELECT COUNT(*) AS count FROM categories WHERE household_id=?")
      .bind(newHouseholdId).first<{ count: number }>();
    expect(household?.count).toBe(0);
    expect(memberships?.count).toBe(0);
    expect(categories?.count).toBe(0);
  });

  it("rolls back inventory and ledger when a later shopping-line guard affects zero rows", async () => {
    const batch = [
      env.DB.prepare(
        "UPDATE inventory_items SET quantity_units=quantity_units+300,version=version+1 WHERE household_id='h1' AND id='i1' AND version=1 AND quantity_units+300>=0"
      ),
      env.DB.prepare(
        "INSERT INTO mutation_assertions(household_id,operation_id,step_key,affected_rows,created_at) VALUES('h1','op1','inventory-update',changes(),?)"
      ).bind(now),
      env.DB.prepare(
        "INSERT INTO stock_movements(id,household_id,inventory_item_id,operation_id,movement_type,quantity_delta_units,quantity_before_units,quantity_after_units,created_at) VALUES('sm1','h1','i1','op1','purchase',300,500,800,?)"
      ).bind(now),
      env.DB.prepare(
        "UPDATE shopping_list_items SET purchased_units=purchased_units+300,version=version+1 WHERE household_id='h1' AND id='missing-line' AND version=1 AND purchased_units+300<=requested_units"
      ),
      env.DB.prepare(
        "INSERT INTO mutation_assertions(household_id,operation_id,step_key,affected_rows,created_at) VALUES('h1','op1','shopping-line-update',changes(),?)"
      ).bind(now)
    ];

    await expect(env.DB.batch(batch)).rejects.toThrow();

    const item = await env.DB.prepare("SELECT quantity_units,version FROM inventory_items WHERE id='i1'")
      .first<{ quantity_units: number; version: number }>();
    const movement = await env.DB.prepare("SELECT COUNT(*) AS count FROM stock_movements")
      .first<{ count: number }>();
    const assertions = await env.DB.prepare("SELECT COUNT(*) AS count FROM mutation_assertions")
      .first<{ count: number }>();

    expect(item).toEqual({ quantity_units: 500, version: 1 });
    expect(movement?.count).toBe(0);
    expect(assertions?.count).toBe(0);
  });

  it("rejects a stale version and aborts the batch before any ledger write", async () => {
    const batch = [
      env.DB.prepare(
        "UPDATE inventory_items SET quantity_units=quantity_units+100,version=version+1 WHERE household_id='h1' AND id='i1' AND version=99"
      ),
      env.DB.prepare(
        "INSERT INTO mutation_assertions(household_id,operation_id,step_key,affected_rows,created_at) VALUES('h1','op1','stale-item-update',changes(),?)"
      ).bind(now),
      env.DB.prepare(
        "INSERT INTO stock_movements(id,household_id,inventory_item_id,operation_id,movement_type,quantity_delta_units,quantity_before_units,quantity_after_units,created_at) VALUES('sm2','h1','i1','op1','purchase',100,500,600,?)"
      ).bind(now)
    ];

    await expect(env.DB.batch(batch)).rejects.toThrow();
    const item = await env.DB.prepare("SELECT quantity_units,version FROM inventory_items WHERE id='i1'")
      .first<{ quantity_units: number; version: number }>();
    const movement = await env.DB.prepare("SELECT COUNT(*) AS count FROM stock_movements")
      .first<{ count: number }>();

    expect(item).toEqual({ quantity_units: 500, version: 1 });
    expect(movement?.count).toBe(0);
  });

  it("allows only one concurrent write with the same expected item version", async () => {
    const results = await Promise.all([
      env.DB.prepare(
        "UPDATE inventory_items SET quantity_units=quantity_units+100,version=version+1 WHERE household_id='h1' AND id='i1' AND version=1 AND quantity_units+100>=0"
      ).run(),
      env.DB.prepare(
        "UPDATE inventory_items SET quantity_units=quantity_units+200,version=version+1 WHERE household_id='h1' AND id='i1' AND version=1 AND quantity_units+200>=0"
      ).run()
    ]);

    const changed = results.map((result) => result.meta.changes);
    expect(changed.filter((count) => count === 1)).toHaveLength(1);
    expect(changed.filter((count) => count === 0)).toHaveLength(1);
    const item = await env.DB.prepare("SELECT quantity_units,version FROM inventory_items WHERE id='i1'")
      .first<{ quantity_units: number; version: number }>();
    expect(item?.version).toBe(2);
    expect([600, 700]).toContain(item?.quantity_units);
  });

  it("rejects fractional quantity and price values at the database boundary", async () => {
    await expect(
      env.DB.prepare(
        "UPDATE inventory_items SET quantity_units=quantity_units+0.5 WHERE id='i1'"
      ).run()
    ).rejects.toThrow();
    await expect(
      env.DB.prepare(
        "UPDATE inventory_items SET purchase_price_idr=1000.5 WHERE id='i1'"
      ).run()
    ).rejects.toThrow();
  });

  it("enforces household ownership and monotonic shopping purchase at the D1 layer", async () => {
    await expect(
      env.DB.prepare("DELETE FROM household_memberships WHERE id='m1'").run()
    ).rejects.toThrow();

    await env.DB.prepare(
      "UPDATE shopping_list_items SET purchased_units=200,version=version+1 WHERE id='sli1'"
    ).run();
    await expect(
      env.DB.prepare("UPDATE shopping_list_items SET purchased_units=100 WHERE id='sli1'").run()
    ).rejects.toThrow();
  });
  it("protects the last active Owner against demotion, suspension, and household move", async () => {
    await expect(
      env.DB.prepare("UPDATE household_memberships SET role='admin' WHERE id='m1'").run()
    ).rejects.toThrow();
    await expect(
      env.DB.prepare("UPDATE household_memberships SET status='suspended' WHERE id='m1'").run()
    ).rejects.toThrow();
    await env.DB.prepare(
      "INSERT OR IGNORE INTO households(id,name,created_by_user_id,created_at,updated_at) VALUES('h2','Lain','u2',?,?)"
    ).bind(now, now).run();
    await expect(
      env.DB.prepare("UPDATE household_memberships SET household_id='h2' WHERE id='m1'").run()
    ).rejects.toThrow();

    await env.DB.prepare(
      "INSERT INTO household_memberships(id,household_id,user_id,role,status,joined_at,created_at,updated_at) VALUES('m2','h1','u2','owner','active',?,?,?)"
    ).bind(now, now, now).run();
    await env.DB.prepare("UPDATE household_memberships SET role='admin' WHERE id='m1'").run();
    const owners = await env.DB.prepare(
      "SELECT COUNT(*) AS count FROM household_memberships WHERE household_id='h1' AND role='owner' AND status='active'"
    ).first<{ count: number }>();
    expect(owners?.count).toBe(1);
  });

  it("enforces last-mutation references and allows system ledger events without an operation id", async () => {
    await env.DB.prepare("UPDATE inventory_items SET last_mutation_id='op1' WHERE id='i1'").run();
    await expect(
      env.DB.prepare("UPDATE inventory_items SET last_mutation_id='missing-operation' WHERE id='i1'").run()
    ).rejects.toThrow();

    await env.DB.prepare(
      "INSERT INTO stock_movements(id,household_id,inventory_item_id,actor_user_id,operation_id,movement_type,quantity_delta_units,quantity_before_units,quantity_after_units,created_at) VALUES('system-movement','h1','i1',NULL,NULL,'stock_in',10,500,510,?)"
    ).bind(now).run();
    await expect(
      env.DB.prepare(
        "INSERT INTO stock_movements(id,household_id,inventory_item_id,operation_id,movement_type,quantity_delta_units,quantity_before_units,quantity_after_units,created_at) VALUES('bad-sign','h1','i1',NULL,NULL,'stock_in',-10,500,490,?)"
      ).bind(now).run()
    ).rejects.toThrow();
  });

  it("provides optimistic versions on shopping lists and lines", async () => {
    const list = await env.DB.prepare("SELECT status,version FROM shopping_lists WHERE id='sl1'")
      .first<{ status: string; version: number }>();
    const line = await env.DB.prepare("SELECT version FROM shopping_list_items WHERE id='sli1'")
      .first<{ version: number }>();
    expect(list).toEqual({ status: "active", version: 1 });
    expect(line?.version).toBe(1);
  });
});
