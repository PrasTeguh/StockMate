import { validateBackupDocument, type BackupRecord } from "./backup-contracts";
import { createUuidV7, isUuidV7 } from "./value-contracts";

export const MAX_RESTORE_RECORDS = 200;

export interface RestoreStatement { sql: string; values: unknown[] }
export interface RestorePlan {
  householdId: string;
  statements: RestoreStatement[];
  counts: { categories: number; storage_locations: number; inventory_items: number; stock_movements: number; shopping_lists: number; shopping_list_items: number };
}
export interface RestoreOptions { nowMs?: number; createId?: () => string }

function requiredString(row: BackupRecord, key: string, max: number): string {
  const value = row[key];
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new TypeError(`backup field ${key} must be a non-empty string of at most ${max} characters`);
  return value;
}
function optionalString(row: BackupRecord, key: string, max: number): string | null {
  const value = row[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || value.length > max) throw new TypeError(`backup field ${key} must be a string of at most ${max} characters`);
  return value;
}
function requiredInteger(row: BackupRecord, key: string, min = 0): number {
  const value = row[key];
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min) throw new TypeError(`backup field ${key} must be a safe integer >= ${min}`);
  return value;
}
function optionalInteger(row: BackupRecord, key: string): number | null {
  const value = row[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new TypeError(`backup field ${key} must be a non-negative safe integer or null`);
  return value;
}
function optionalDate(row: BackupRecord, key: string): string | null {
  const value = row[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(`${value}T00:00:00.000Z`)) ||
      new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) !== value) throw new TypeError(`backup field ${key} must be a valid ISO date or null`);
  return value;
}
function insert(table: string, columns: string[], values: unknown[]): RestoreStatement {
  return { sql: `INSERT INTO ${table} (${columns.join(",")}) VALUES (${columns.map(() => "?").join(",")})`, values };
}

/** Build a validated import plan. Source memberships and actor identities are never restored. */
export function buildBackupRestorePlan(input: string | unknown, restoringUserId: string, options: RestoreOptions = {}): RestorePlan {
  if (typeof restoringUserId !== "string" || !restoringUserId.trim()) throw new TypeError("restoringUserId is required");
  const backup = validateBackupDocument(input);
  const data = backup.data;
  const total = Object.values(data).reduce((sum, rows) => sum + rows.length, 0);
  if (total > MAX_RESTORE_RECORDS) throw new RangeError(`restore exceeds the maximum of ${MAX_RESTORE_RECORDS} records per atomic import`);
  const nowMs = options.nowMs ?? Date.now();
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) throw new RangeError("nowMs must be a non-negative safe integer");
  const createId = options.createId ?? (() => createUuidV7(nowMs));
  const generatedIds = new Set<string>();
  const reservedIds = new Set<string>([backup.household.id, ...Object.values(data).flatMap((rows) => rows.map((row) => row.id as string))]);
  const makeId = (): string => {
    const value = createId();
    if (!isUuidV7(value) || generatedIds.has(value) || reservedIds.has(value)) throw new TypeError("restore ID generator must return fresh, unique UUIDv7 values");
    generatedIds.add(value);
    return value;
  };
  const householdId = makeId();
  const remap = new Map<string, string>();
  for (const name of ["categories", "storage_locations", "inventory_items", "stock_movements", "shopping_lists", "shopping_list_items"] as const) {
    for (const row of data[name]) remap.set(row.id as string, makeId());
  }
  const mapId = (value: unknown): string => {
    if (typeof value !== "string" || !remap.has(value)) throw new TypeError("backup reference cannot be mapped");
    return remap.get(value)!;
  };
  const statements: RestoreStatement[] = [
    insert("households", ["id","name","created_by_user_id","created_at","updated_at","archived_at"],
      [householdId, requiredString(backup.household as BackupRecord, "name", 120), restoringUserId, nowMs, nowMs, null]),
    insert("household_memberships", ["id","household_id","user_id","role","status","joined_at","created_at","updated_at"],
      [makeId(), householdId, restoringUserId, "owner", "active", nowMs, nowMs, nowMs]),
  ];

  for (const row of data.categories) {
    const flag = row.is_default ?? 0;
    if (flag !== 0 && flag !== 1) throw new TypeError("categories.is_default must be 0 or 1");
    statements.push(insert("categories", ["id","household_id","name","is_default","created_at","updated_at","archived_at"],
      [mapId(row.id), householdId, requiredString(row,"name",80), flag, requiredInteger(row,"created_at"), requiredInteger(row,"updated_at"), optionalInteger(row,"archived_at")]));
  }
  for (const row of data.storage_locations) {
    statements.push(insert("storage_locations", ["id","household_id","name","created_at","updated_at","archived_at"],
      [mapId(row.id), householdId, requiredString(row,"name",80), requiredInteger(row,"created_at"), requiredInteger(row,"updated_at"), optionalInteger(row,"archived_at")]));
  }
  for (const row of data.inventory_items) {
    const scale = requiredInteger(row,"quantity_scale");
    if (scale > 6) throw new RangeError("inventory_items.quantity_scale must be between 0 and 6");
    statements.push(insert("inventory_items",
      ["id","household_id","name","notes","barcode","image_object_key","category_id","storage_location_id","unit_label","quantity_units","quantity_scale","minimum_stock_units","purchase_price_idr","expiry_date","version","last_mutation_id","created_at","updated_at","archived_at"],
      [mapId(row.id),householdId,requiredString(row,"name",160),optionalString(row,"notes",10000),optionalString(row,"barcode",256),optionalString(row,"image_object_key",1024),
       row.category_id == null ? null : mapId(row.category_id),row.storage_location_id == null ? null : mapId(row.storage_location_id),
       requiredString(row,"unit_label",32),requiredInteger(row,"quantity_units"),scale,optionalInteger(row,"minimum_stock_units"),optionalInteger(row,"purchase_price_idr"),optionalDate(row,"expiry_date"),
       requiredInteger(row,"version",1),null,requiredInteger(row,"created_at"),requiredInteger(row,"updated_at"),optionalInteger(row,"archived_at")]));
  }
  for (const row of data.stock_movements) {
    const type = requiredString(row,"movement_type",64);
    if (!["stock_in","stock_out","purchase","adjustment","waste","return"].includes(type)) throw new TypeError("stock_movements.movement_type is invalid");
    const delta = row.quantity_delta_units;
    if (typeof delta !== "number" || !Number.isSafeInteger(delta) || delta === 0) throw new TypeError("stock_movements.quantity_delta_units must be a non-zero safe integer");
    const before = requiredInteger(row,"quantity_before_units");
    const after = requiredInteger(row,"quantity_after_units");
    if (after !== before + delta || after < 0 ||
      (["stock_in","purchase","return"].includes(type) && delta < 0) ||
      (["stock_out","waste"].includes(type) && delta > 0)) throw new TypeError("stock movement quantity snapshot or sign is inconsistent");
    statements.push(insert("stock_movements", ["id","household_id","inventory_item_id","actor_user_id","operation_id","movement_type","quantity_delta_units","quantity_before_units","quantity_after_units","unit_price_idr","total_price_idr","note","created_at"],
      [mapId(row.id),householdId,mapId(row.inventory_item_id),null,null,type,delta,before,after,optionalInteger(row,"unit_price_idr"),optionalInteger(row,"total_price_idr"),optionalString(row,"note",4000),requiredInteger(row,"created_at")]));
  }
  for (const row of data.shopping_lists) {
    const status = row.status ?? "active";
    if (!["active","completed","archived"].includes(String(status))) throw new TypeError("shopping_lists.status is invalid");
    statements.push(insert("shopping_lists", ["id","household_id","name","status","created_by_user_id","version","created_at","updated_at","archived_at"],
      [mapId(row.id),householdId,requiredString(row,"name",120),status,restoringUserId,requiredInteger(row,"version",1),requiredInteger(row,"created_at"),requiredInteger(row,"updated_at"),optionalInteger(row,"archived_at")]));
  }
  for (const row of data.shopping_list_items) {
    const scale = requiredInteger(row,"quantity_scale");
    const requested = requiredInteger(row,"requested_units",1);
    const purchased = requiredInteger(row,"purchased_units");
    if (scale > 6 || purchased > requested) throw new TypeError("shopping list item quantity is invalid");
    const inventoryId = row.inventory_item_id == null ? null : mapId(row.inventory_item_id);
    if (inventoryId !== null) {
      const item = data.inventory_items.find((candidate) => candidate.id === row.inventory_item_id);
      if (!item || item.unit_label !== row.unit_label || item.quantity_scale !== scale) throw new TypeError("shopping list item unit does not match its inventory item");
    }
    statements.push(insert("shopping_list_items", ["id","household_id","shopping_list_id","inventory_item_id","category_id","name_snapshot","unit_label","quantity_scale","requested_units","purchased_units","version","created_at","updated_at","archived_at"],
      [mapId(row.id),householdId,mapId(row.shopping_list_id),inventoryId,row.category_id == null ? null : mapId(row.category_id),requiredString(row,"name_snapshot",160),requiredString(row,"unit_label",32),scale,requested,purchased,requiredInteger(row,"version",1),requiredInteger(row,"created_at"),requiredInteger(row,"updated_at"),optionalInteger(row,"archived_at")]));
  }
  return { householdId, statements, counts: {
    categories:data.categories.length, storage_locations:data.storage_locations.length, inventory_items:data.inventory_items.length,
    stock_movements:data.stock_movements.length, shopping_lists:data.shopping_lists.length, shopping_list_items:data.shopping_list_items.length,
  }};
}

/** Execute all writes in one D1 batch; the batch transaction prevents partial imports. */
export async function restoreBackupToNewHousehold(db: D1Database, input: string | unknown, restoringUserId: string, options: RestoreOptions = {}): Promise<RestorePlan["counts"] & { householdId: string }> {
  const plan = buildBackupRestorePlan(input, restoringUserId, options);
  await db.batch(plan.statements.map(({sql,values}) => db.prepare(sql).bind(...values)));
  return { householdId: plan.householdId, ...plan.counts };
}
