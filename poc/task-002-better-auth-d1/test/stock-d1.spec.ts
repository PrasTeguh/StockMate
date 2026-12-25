import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { env } from "cloudflare:workers";
import { convertPurchase, mutateStock } from "../src/stock";

beforeAll(async () => {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS poc_items (item_id TEXT PRIMARY KEY, household_id TEXT NOT NULL, quantity REAL NOT NULL CHECK (quantity >= 0), version INTEGER NOT NULL DEFAULT 1)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS poc_shopping_lines (line_id TEXT PRIMARY KEY, household_id TEXT NOT NULL, item_id TEXT NOT NULL, remaining_qty REAL NOT NULL CHECK (remaining_qty >= 0), FOREIGN KEY (item_id) REFERENCES poc_items(item_id))").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS poc_operations (operation_id TEXT PRIMARY KEY, household_id TEXT NOT NULL, idempotency_key TEXT NOT NULL, nonce TEXT NOT NULL UNIQUE, status TEXT NOT NULL CHECK (status IN ('pending', 'applied')), UNIQUE (household_id, idempotency_key))").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS poc_stock_transactions (transaction_id TEXT PRIMARY KEY, operation_id TEXT NOT NULL UNIQUE, household_id TEXT NOT NULL, item_id TEXT NOT NULL, delta REAL NOT NULL, FOREIGN KEY (operation_id) REFERENCES poc_operations(operation_id), FOREIGN KEY (item_id) REFERENCES poc_items(item_id))").run();
});

beforeEach(async () => {
  await env.DB.prepare("DELETE FROM poc_stock_transactions").run();
  await env.DB.prepare("DELETE FROM poc_operations").run();
  await env.DB.prepare("DELETE FROM poc_shopping_lines").run();
  await env.DB.prepare("DELETE FROM poc_items").run();
  await env.DB.prepare(
    "INSERT INTO poc_items (item_id, household_id, quantity, version) VALUES (?, ?, ?, ?)",
  )
    .bind("item-1", "home-1", 5, 1)
    .run();
  await env.DB.prepare(
    "INSERT INTO poc_shopping_lines (line_id, household_id, item_id, remaining_qty) VALUES (?, ?, ?, ?)",
  )
    .bind("line-1", "home-1", "item-1", 7)
    .run();
});

describe("Cloudflare D1 mutation semantics", () => {
  it("uses one guarded UPDATE ... RETURNING for versioned stock writes", async () => {
    const first = await mutateStock(env.DB, {
      householdId: "home-1",
      itemId: "item-1",
      expectedVersion: 1,
      delta: 2,
    });
    const stale = await mutateStock(env.DB, {
      householdId: "home-1",
      itemId: "item-1",
      expectedVersion: 1,
      delta: 2,
    });

    expect(first.status).toBe("updated");
    expect(stale.status).toBe("conflict");
    const row = await env.DB
      .prepare("SELECT quantity, version FROM poc_items WHERE item_id = ?")
      .bind("item-1")
      .first<{ quantity: number; version: number }>();
    expect(row).toEqual({ quantity: 7, version: 2 });
  });

  it("allows only one of two concurrent writes with the same expected version", async () => {
    const results = await Promise.all([
      mutateStock(env.DB, {
        householdId: "home-1",
        itemId: "item-1",
        expectedVersion: 1,
        delta: 1,
      }),
      mutateStock(env.DB, {
        householdId: "home-1",
        itemId: "item-1",
        expectedVersion: 1,
        delta: 3,
      }),
    ]);

    expect(results.filter((result) => result.status === "updated")).toHaveLength(1);
    expect(results.filter((result) => result.status === "conflict")).toHaveLength(1);
    const row = await env.DB
      .prepare("SELECT quantity, version FROM poc_items WHERE item_id = ?")
      .bind("item-1")
      .first<{ quantity: number; version: number }>();
    expect(row?.version).toBe(2);
    expect([6, 8]).toContain(row?.quantity);
  });

  it("converts only purchased quantity and leaves the remainder on the shopping line", async () => {
    const result = await convertPurchase(env.DB, {
      householdId: "home-1",
      itemId: "item-1",
      shoppingLineId: "line-1",
      purchasedQuantity: 3,
      idempotencyKey: "purchase-001",
    });

    expect(result.status).toBe("applied");
    const item = await env.DB
      .prepare("SELECT quantity FROM poc_items WHERE item_id = ?")
      .bind("item-1")
      .first<{ quantity: number }>();
    const line = await env.DB
      .prepare("SELECT remaining_qty FROM poc_shopping_lines WHERE line_id = ?")
      .bind("line-1")
      .first<{ remaining_qty: number }>();
    const transactions = await env.DB
      .prepare("SELECT COUNT(*) AS count FROM poc_stock_transactions")
      .first<{ count: number }>();

    expect(item?.quantity).toBe(8);
    expect(line?.remaining_qty).toBe(4);
    expect(transactions?.count).toBe(1);
  });

  it("does not repeat stock effects for a duplicate idempotency key", async () => {
    const input = {
      householdId: "home-1",
      itemId: "item-1",
      shoppingLineId: "line-1",
      purchasedQuantity: 3,
      idempotencyKey: "purchase-replay",
    };
    const first = await convertPurchase(env.DB, input);
    const replay = await convertPurchase(env.DB, input);

    expect(first.status).toBe("applied");
    expect(replay.status).toBe("duplicate");
    const item = await env.DB
      .prepare("SELECT quantity FROM poc_items WHERE item_id = ?")
      .bind("item-1")
      .first<{ quantity: number }>();
    const line = await env.DB
      .prepare("SELECT remaining_qty FROM poc_shopping_lines WHERE line_id = ?")
      .bind("line-1")
      .first<{ remaining_qty: number }>();
    const transactions = await env.DB
      .prepare("SELECT COUNT(*) AS count FROM poc_stock_transactions")
      .first<{ count: number }>();

    expect(item?.quantity).toBe(8);
    expect(line?.remaining_qty).toBe(4);
    expect(transactions?.count).toBe(1);
  });

  it("rejects purchase quantity above the shopping remainder without side effects", async () => {
    const result = await convertPurchase(env.DB, {
      householdId: "home-1",
      itemId: "item-1",
      shoppingLineId: "line-1",
      purchasedQuantity: 8,
      idempotencyKey: "purchase-too-large",
    });

    expect(result.status).toBe("conflict");
    const item = await env.DB
      .prepare("SELECT quantity FROM poc_items WHERE item_id = ?")
      .bind("item-1")
      .first<{ quantity: number }>();
    expect(item?.quantity).toBe(5);
  });
});
