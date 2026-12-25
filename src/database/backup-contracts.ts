export const BACKUP_SCHEMA_VERSION = 1 as const;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

const COLLECTIONS = [
  "memberships",
  "categories",
  "storage_locations",
  "inventory_items",
  "stock_movements",
  "shopping_lists",
  "shopping_list_items",
] as const;

type CollectionName = (typeof COLLECTIONS)[number];
export type BackupRecord = Record<string, unknown>;

export interface StockMateBackupV1 {
  schema_version: 1;
  exported_at: string;
  household: { id: string; name: string };
  data: Record<CollectionName, BackupRecord[]>;
}

export interface BackupValidationOptions {
  maxBytes?: number;
  expectedHouseholdId?: string;
}

const SENSITIVE_KEY = /(?:auth|password|credential|session|verification|token|push|endpoint|private.?key|secret|ciphertext|encryption.?key)/i;
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertNoSensitiveFields(value: unknown, path = "$"): void {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => assertNoSensitiveFields(entry, `${path}[${index}]`));
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, child] of Object.entries(value)) {
    if (SENSITIVE_KEY.test(key)) {
      throw new TypeError(`backup contains a prohibited sensitive field at ${path}.${key}`);
    }
    assertNoSensitiveFields(child, `${path}.${key}`);
  }
}

function assertUuid(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || !UUID_V7.test(value)) {
    throw new TypeError(`${label} must be a UUIDv7`);
  }
}

function assertCollection(
  value: unknown,
  name: CollectionName,
  householdId: string,
): asserts value is BackupRecord[] {
  if (!Array.isArray(value)) throw new TypeError(`data.${name} must be an array`);
  const seen = new Set<string>();
  for (const [index, row] of value.entries()) {
    if (!isRecord(row)) throw new TypeError(`data.${name}[${index}] must be an object`);
    assertUuid(row.id, `data.${name}[${index}].id`);
    if (seen.has(row.id)) throw new TypeError(`data.${name} contains duplicate IDs`);
    seen.add(row.id);
    if (row.household_id !== undefined && row.household_id !== householdId) {
      throw new TypeError(`data.${name} contains a cross-household record`);
    }
  }
}

export function validateBackupDocument(
  input: string | unknown,
  options: BackupValidationOptions = {},
): StockMateBackupV1 {
  let document: unknown = input;
  const maxBytes = options.maxBytes ?? MAX_BACKUP_BYTES;
  if (typeof input === "string") {
    if (new TextEncoder().encode(input).byteLength > maxBytes) {
      throw new RangeError("backup exceeds the maximum allowed size");
    }
    try {
      document = JSON.parse(input) as unknown;
    } catch {
      throw new TypeError("backup must contain valid JSON");
    }
  } else {
    let serialized: string | undefined;
    try {
      serialized = JSON.stringify(input);
    } catch {
      throw new TypeError("backup must be a serializable JSON document");
    }
    if (!serialized || new TextEncoder().encode(serialized).byteLength > maxBytes) {
      throw new RangeError("backup exceeds the maximum allowed size");
    }
  }

  if (!isRecord(document)) throw new TypeError("backup root must be an object");
  if (document.schema_version !== BACKUP_SCHEMA_VERSION) {
    throw new TypeError("unsupported backup schema version");
  }
  if (typeof document.exported_at !== "string" || !Number.isFinite(Date.parse(document.exported_at))) {
    throw new TypeError("exported_at must be a valid timestamp");
  }
  if (!isRecord(document.household)) throw new TypeError("household must be an object");
  assertUuid(document.household.id, "household.id");
  if (typeof document.household.name !== "string" || !document.household.name.trim()) {
    throw new TypeError("household.name must be a non-empty string");
  }
  if (options.expectedHouseholdId && document.household.id !== options.expectedHouseholdId) {
    throw new TypeError("backup household does not match the expected household");
  }
  if (!isRecord(document.data)) throw new TypeError("data must be an object");

  assertNoSensitiveFields(document);
  const allowedRoot = new Set(["schema_version", "exported_at", "household", "data"]);
  if (Object.keys(document).some((key) => !allowedRoot.has(key))) {
    throw new TypeError("backup contains unsupported root fields");
  }
  const allowedCollections = new Set<string>(COLLECTIONS);
  if (Object.keys(document.data).some((key) => !allowedCollections.has(key))) {
    throw new TypeError("backup contains unsupported data collections");
  }

  for (const name of COLLECTIONS) {
    assertCollection(document.data[name], name, document.household.id);
  }

  return document as unknown as StockMateBackupV1;
}

export function parseBackupDocument(
  json: string,
  options: BackupValidationOptions = {},
): StockMateBackupV1 {
  return validateBackupDocument(json, options);
}
