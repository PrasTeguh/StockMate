export interface StockDb {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

export type StockMutationResult =
  | { status: "updated"; item: { item_id: string; quantity: number; version: number } }
  | { status: "conflict" };

export async function mutateStock(
  db: StockDb,
  input: {
    householdId: string;
    itemId: string;
    expectedVersion: number;
    delta: number;
  },
): Promise<StockMutationResult> {
  if (!Number.isFinite(input.delta) || input.delta === 0) {
    throw new Error("delta must be a finite non-zero number");
  }

  const item = await db
    .prepare(
      "UPDATE poc_items SET quantity = quantity + ?, version = version + 1 WHERE item_id = ? AND household_id = ? AND version = ? AND quantity + ? >= 0 RETURNING item_id, quantity, version",
    )
    .bind(
      input.delta,
      input.itemId,
      input.householdId,
      input.expectedVersion,
      input.delta,
    )
    .first<{ item_id: string; quantity: number; version: number }>();

  return item ? { status: "updated", item } : { status: "conflict" };
}

export type PurchaseConversionResult =
  | { status: "applied"; operationId: string }
  | { status: "duplicate"; operationId: string }
  | { status: "conflict" };

export async function convertPurchase(
  db: StockDb,
  input: {
    householdId: string;
    itemId: string;
    shoppingLineId: string;
    purchasedQuantity: number;
    idempotencyKey: string;
  },
): Promise<PurchaseConversionResult> {
  if (!Number.isFinite(input.purchasedQuantity) || input.purchasedQuantity <= 0) {
    throw new Error("purchasedQuantity must be a positive finite number");
  }
  if (!input.idempotencyKey.trim()) {
    throw new Error("idempotencyKey is required");
  }

  const operationId = crypto.randomUUID();
  const nonce = crypto.randomUUID();
  const transactionId = crypto.randomUUID();
  const q = input.purchasedQuantity;

  // Every dependent statement is gated by this unique per-attempt nonce.
  // A replay with the same idempotency key cannot pass the gate.
  const results = await db.batch([
    db
      .prepare(
        "INSERT INTO poc_operations (operation_id, household_id, idempotency_key, nonce, status) SELECT ?, ?, ?, ?, 'pending' WHERE EXISTS (SELECT 1 FROM poc_items WHERE item_id = ? AND household_id = ?) AND EXISTS (SELECT 1 FROM poc_shopping_lines WHERE line_id = ? AND household_id = ? AND item_id = ? AND remaining_qty >= ?) ON CONFLICT(household_id, idempotency_key) DO NOTHING",
      )
      .bind(
        operationId,
        input.householdId,
        input.idempotencyKey,
        nonce,
        input.itemId,
        input.householdId,
        input.shoppingLineId,
        input.householdId,
        input.itemId,
        q,
      ),
    db
      .prepare(
        "UPDATE poc_items SET quantity = quantity + ?, version = version + 1 WHERE item_id = ? AND household_id = ? AND EXISTS (SELECT 1 FROM poc_operations WHERE operation_id = ? AND nonce = ?)",
      )
      .bind(q, input.itemId, input.householdId, operationId, nonce),
    db
      .prepare(
        "INSERT INTO poc_stock_transactions (transaction_id, operation_id, household_id, item_id, delta) SELECT ?, ?, ?, item_id, ? FROM poc_items WHERE item_id = ? AND household_id = ? AND EXISTS (SELECT 1 FROM poc_operations WHERE operation_id = ? AND nonce = ?)",
      )
      .bind(
        transactionId,
        operationId,
        input.householdId,
        q,
        input.itemId,
        input.householdId,
        operationId,
        nonce,
      ),
    db
      .prepare(
        "UPDATE poc_shopping_lines SET remaining_qty = remaining_qty - ? WHERE line_id = ? AND household_id = ? AND item_id = ? AND remaining_qty >= ? AND EXISTS (SELECT 1 FROM poc_operations WHERE operation_id = ? AND nonce = ?)",
      )
      .bind(
        q,
        input.shoppingLineId,
        input.householdId,
        input.itemId,
        q,
        operationId,
        nonce,
      ),
    db
      .prepare(
        "UPDATE poc_operations SET status = 'applied' WHERE operation_id = ? AND EXISTS (SELECT 1 FROM poc_stock_transactions WHERE operation_id = ?)",
      )
      .bind(operationId, operationId),
  ]);

  if ((results[0]?.meta?.changes ?? 0) > 0) {
    return { status: "applied", operationId };
  }

  const existing = await db
    .prepare(
      "SELECT o.operation_id, o.status FROM poc_operations o WHERE o.household_id = ? AND o.idempotency_key = ?",
    )
    .bind(input.householdId, input.idempotencyKey)
    .first<{ operation_id: string; status: string }>();

  if (existing?.status === "applied") {
    return { status: "duplicate", operationId: existing.operation_id };
  }
  return { status: "conflict" };
}
