import { createUuidV7, isUuidV7 } from "./value-contracts";

export const DEFAULT_CATEGORY_NAMES = [
  "Makanan & Minuman",
  "Perlengkapan Dapur",
  "Perlengkapan Kebersihan",
  "Perawatan Pribadi",
  "Obat-obatan",
  "Perlengkapan Rumah",
  "Perlengkapan Bayi",
  "Perlengkapan Hewan",
  "Elektronik",
  "Lainnya",
] as const;

export interface HouseholdCreationOptions {
  nowMs?: number;
  createId?: () => string;
}

export interface HouseholdCreationPlan {
  householdId: string;
  statements: Array<{ sql: string; values: unknown[] }>;
}

export function buildHouseholdCreationPlan(
  name: string,
  ownerUserId: string,
  options: HouseholdCreationOptions = {},
): HouseholdCreationPlan {
  if (typeof name !== "string" || !name.trim() || name.trim().length > 120) {
    throw new TypeError("household name must contain 1–120 characters");
  }
  if (typeof ownerUserId !== "string" || !ownerUserId.trim()) {
    throw new TypeError("ownerUserId is required");
  }
  const nowMs = options.nowMs ?? Date.now();
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) throw new RangeError("nowMs must be a non-negative safe integer");
  const createId = options.createId ?? (() => createUuidV7(nowMs));
  const ids = new Set<string>();
  const nextId = (): string => {
    const id = createId();
    if (!isUuidV7(id) || ids.has(id)) throw new TypeError("household creation ID generator must return unique UUIDv7 values");
    ids.add(id);
    return id;
  };
  const householdId = nextId();
  const statements: HouseholdCreationPlan["statements"] = [
    {
      sql: "INSERT INTO households (id,name,created_by_user_id,created_at,updated_at,archived_at) VALUES (?,?,?,?,?,NULL)",
      values: [householdId, name.trim(), ownerUserId, nowMs, nowMs],
    },
    {
      sql: "INSERT INTO household_memberships (id,household_id,user_id,role,status,joined_at,created_at,updated_at) VALUES (?,?,?,'owner','active',?,?,?)",
      values: [nextId(), householdId, ownerUserId, nowMs, nowMs, nowMs],
    },
  ];
  for (const categoryName of DEFAULT_CATEGORY_NAMES) {
    statements.push({
      sql: "INSERT INTO categories (id,household_id,name,is_default,created_at,updated_at,archived_at) VALUES (?,?,?,1,?,?,NULL)",
      values: [nextId(), householdId, categoryName, nowMs, nowMs],
    });
  }
  return { householdId, statements };
}

/** Create household, exactly one initial active Owner, and default categories atomically. */
export async function createHouseholdWithOwner(
  db: D1Database,
  name: string,
  ownerUserId: string,
  options: HouseholdCreationOptions = {},
): Promise<{ householdId: string; seededCategoryCount: number }> {
  const plan = buildHouseholdCreationPlan(name, ownerUserId, options);
  await db.batch(plan.statements.map(({ sql, values }) => db.prepare(sql).bind(...values)));
  return { householdId: plan.householdId, seededCategoryCount: DEFAULT_CATEGORY_NAMES.length };
}
