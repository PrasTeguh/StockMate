-- StockMate domain schema draft. Better Auth tables are generated separately.
-- IDs: UUIDv7 TEXT from Worker. Instants: UTC epoch milliseconds INTEGER.
PRAGMA foreign_keys = ON;

CREATE TABLE households (
 id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
 created_by_user_id TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, archived_at INTEGER
);
CREATE TABLE household_memberships (
 id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL, user_id TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('owner','admin','member','viewer')),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','left')),
 joined_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
 UNIQUE(household_id,user_id), UNIQUE(household_id,id),
 FOREIGN KEY(household_id) REFERENCES households(id) ON DELETE RESTRICT
);
CREATE INDEX idx_memberships_user_status ON household_memberships(user_id,status);
CREATE INDEX idx_memberships_household_status_role ON household_memberships(household_id,status,role);

CREATE TABLE categories (
 id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL,
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 80),
 is_default INTEGER NOT NULL DEFAULT 0 CHECK(is_default IN (0,1)),
 created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, archived_at INTEGER,
 UNIQUE(household_id,id), UNIQUE(household_id,name),
 FOREIGN KEY(household_id) REFERENCES households(id) ON DELETE RESTRICT
);
CREATE TABLE storage_locations (
 id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL,
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 80),
 created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, archived_at INTEGER,
 UNIQUE(household_id,id), UNIQUE(household_id,name),
 FOREIGN KEY(household_id) REFERENCES households(id) ON DELETE RESTRICT
);

CREATE TABLE inventory_items (
 id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL,
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 160), notes TEXT, barcode TEXT, image_object_key TEXT,
 category_id TEXT, storage_location_id TEXT,
 unit_label TEXT NOT NULL CHECK(length(trim(unit_label)) BETWEEN 1 AND 32),
 quantity_units INTEGER NOT NULL DEFAULT 0 CHECK(typeof(quantity_units)='integer' AND quantity_units BETWEEN 0 AND 9007199254740991),
 quantity_scale INTEGER NOT NULL DEFAULT 0 CHECK(typeof(quantity_scale)='integer' AND quantity_scale BETWEEN 0 AND 6),
 minimum_stock_units INTEGER CHECK(minimum_stock_units IS NULL OR (typeof(minimum_stock_units)='integer' AND minimum_stock_units BETWEEN 0 AND 9007199254740991)),
 purchase_price_idr INTEGER CHECK(purchase_price_idr IS NULL OR (typeof(purchase_price_idr)='integer' AND purchase_price_idr BETWEEN 0 AND 9007199254740991)),
 expiry_date TEXT CHECK(expiry_date IS NULL OR (length(expiry_date)=10 AND date(expiry_date)=expiry_date)),
 version INTEGER NOT NULL DEFAULT 1 CHECK(typeof(version)='integer' AND version>=1),
 last_mutation_id TEXT,
 created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, archived_at INTEGER,
 UNIQUE(household_id,id),
 FOREIGN KEY(household_id) REFERENCES households(id) ON DELETE RESTRICT,
 FOREIGN KEY(household_id,last_mutation_id) REFERENCES mutation_operations(household_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(household_id,category_id) REFERENCES categories(household_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(household_id,storage_location_id) REFERENCES storage_locations(household_id,id) ON DELETE RESTRICT
);
CREATE INDEX idx_items_household_active_name ON inventory_items(household_id,archived_at,name);
CREATE INDEX idx_items_household_expiry ON inventory_items(household_id,expiry_date) WHERE archived_at IS NULL;
CREATE INDEX idx_items_household_updated ON inventory_items(household_id,updated_at DESC);
CREATE INDEX idx_items_household_barcode ON inventory_items(household_id,barcode) WHERE barcode IS NOT NULL;

CREATE TABLE mutation_operations (
 id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL, actor_user_id TEXT NOT NULL,
 operation_type TEXT NOT NULL CHECK(length(trim(operation_type)) BETWEEN 1 AND 64),
 idempotency_key TEXT NOT NULL CHECK(length(idempotency_key) BETWEEN 8 AND 200),
 request_fingerprint TEXT NOT NULL CHECK(length(request_fingerprint) BETWEEN 32 AND 128),
 status TEXT NOT NULL CHECK(status IN ('claimed','completed')), result_json TEXT,
 created_at INTEGER NOT NULL, completed_at INTEGER,
 UNIQUE(household_id,actor_user_id,operation_type,idempotency_key), UNIQUE(household_id,id),
 FOREIGN KEY(household_id) REFERENCES households(id) ON DELETE RESTRICT,
 CHECK((status='claimed' AND completed_at IS NULL) OR
       (status='completed' AND completed_at IS NOT NULL AND result_json IS NOT NULL))
);
CREATE INDEX idx_mutation_operations_created ON mutation_operations(household_id,created_at);


-- Worker uses this transient assertion ledger inside one D1 batch.
-- After each conditional UPDATE, insert changes() into affected_rows.
-- CHECK(affected_rows=1) turns a zero-row optimistic write into a SQL error,
-- causing the D1 batch transaction to roll back. Delete assertion rows at batch end.
CREATE TABLE mutation_assertions (
 household_id TEXT NOT NULL, operation_id TEXT NOT NULL,
 step_key TEXT NOT NULL CHECK(length(step_key) BETWEEN 1 AND 80),
 affected_rows INTEGER NOT NULL CHECK(affected_rows=1),
 created_at INTEGER NOT NULL,
 PRIMARY KEY(household_id,operation_id,step_key),
 FOREIGN KEY(household_id,operation_id) REFERENCES mutation_operations(household_id,id) ON DELETE RESTRICT
);

CREATE TABLE stock_movements (
 id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL, inventory_item_id TEXT NOT NULL,
 actor_user_id TEXT, operation_id TEXT,
 movement_type TEXT NOT NULL CHECK(movement_type IN ('stock_in','stock_out','purchase','adjustment','waste','return')),
 quantity_delta_units INTEGER NOT NULL CHECK(typeof(quantity_delta_units)='integer' AND quantity_delta_units BETWEEN -9007199254740991 AND 9007199254740991 AND quantity_delta_units<>0),
 quantity_before_units INTEGER NOT NULL CHECK(typeof(quantity_before_units)='integer' AND quantity_before_units BETWEEN 0 AND 9007199254740991),
 quantity_after_units INTEGER NOT NULL CHECK(typeof(quantity_after_units)='integer' AND quantity_after_units BETWEEN 0 AND 9007199254740991),
 unit_price_idr INTEGER CHECK(unit_price_idr IS NULL OR (typeof(unit_price_idr)='integer' AND unit_price_idr BETWEEN 0 AND 9007199254740991)),
 total_price_idr INTEGER CHECK(total_price_idr IS NULL OR (typeof(total_price_idr)='integer' AND total_price_idr BETWEEN 0 AND 9007199254740991)),
 note TEXT, created_at INTEGER NOT NULL, UNIQUE(household_id,id),
 FOREIGN KEY(household_id,inventory_item_id) REFERENCES inventory_items(household_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(household_id,operation_id) REFERENCES mutation_operations(household_id,id) ON DELETE RESTRICT,
 CHECK(quantity_after_units=quantity_before_units+quantity_delta_units),
 CHECK((movement_type IN ('stock_in','purchase','return') AND quantity_delta_units>0)
    OR (movement_type IN ('stock_out','waste') AND quantity_delta_units<0)
    OR movement_type='adjustment')
);
CREATE INDEX idx_movements_item_history ON stock_movements(household_id,inventory_item_id,created_at DESC);
CREATE INDEX idx_movements_household_timeline ON stock_movements(household_id,created_at DESC);
CREATE UNIQUE INDEX idx_movements_operation_item_once ON stock_movements(household_id,operation_id,inventory_item_id) WHERE operation_id IS NOT NULL;

CREATE TABLE shopping_lists (
 id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL,
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','completed','archived')),
 created_by_user_id TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1 CHECK(typeof(version)='integer' AND version>=1),
 created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, archived_at INTEGER,
 UNIQUE(household_id,id),
 FOREIGN KEY(household_id) REFERENCES households(id) ON DELETE RESTRICT
);
CREATE INDEX idx_shopping_lists_household_status_updated ON shopping_lists(household_id,status,updated_at DESC);
CREATE TABLE shopping_list_items (
 id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL, shopping_list_id TEXT NOT NULL,
 inventory_item_id TEXT, category_id TEXT,
 name_snapshot TEXT NOT NULL CHECK(length(trim(name_snapshot)) BETWEEN 1 AND 160),
 unit_label TEXT NOT NULL CHECK(length(trim(unit_label)) BETWEEN 1 AND 32),
 quantity_scale INTEGER NOT NULL CHECK(typeof(quantity_scale)='integer' AND quantity_scale BETWEEN 0 AND 6),
 requested_units INTEGER NOT NULL CHECK(typeof(requested_units)='integer' AND requested_units BETWEEN 1 AND 9007199254740991),
 purchased_units INTEGER NOT NULL DEFAULT 0 CHECK(typeof(purchased_units)='integer' AND purchased_units BETWEEN 0 AND 9007199254740991),
 version INTEGER NOT NULL DEFAULT 1 CHECK(typeof(version)='integer' AND version>=1),
 created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, archived_at INTEGER,
 UNIQUE(household_id,id),
 FOREIGN KEY(household_id,shopping_list_id) REFERENCES shopping_lists(household_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(household_id,inventory_item_id) REFERENCES inventory_items(household_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(household_id,category_id) REFERENCES categories(household_id,id) ON DELETE RESTRICT,
 CHECK(purchased_units<=requested_units)
);
CREATE INDEX idx_shopping_items_list_updated ON shopping_list_items(shopping_list_id,updated_at);
CREATE INDEX idx_shopping_items_household_active ON shopping_list_items(household_id,shopping_list_id,archived_at);

CREATE TABLE notifications (
 id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, household_id TEXT,
 event_key TEXT NOT NULL CHECK(length(event_key) BETWEEN 1 AND 200),
 notification_type TEXT NOT NULL CHECK(length(notification_type) BETWEEN 1 AND 64),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 160), body TEXT, payload_json TEXT,
 read_at INTEGER, created_at INTEGER NOT NULL, expires_at INTEGER,
 UNIQUE(user_id,event_key),
 FOREIGN KEY(household_id) REFERENCES households(id) ON DELETE RESTRICT
);
CREATE INDEX idx_notifications_user_inbox ON notifications(user_id,read_at,created_at DESC);

CREATE TABLE push_subscriptions (
 id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, endpoint_hash TEXT NOT NULL UNIQUE,
 endpoint_ciphertext BLOB NOT NULL, keys_ciphertext BLOB NOT NULL,
 encryption_key_version TEXT NOT NULL CHECK(length(encryption_key_version) BETWEEN 1 AND 64),
 device_label TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
 last_success_at INTEGER, last_failure_at INTEGER, revoked_at INTEGER
);
CREATE INDEX idx_push_subscriptions_user_active ON push_subscriptions(user_id,revoked_at);

CREATE TRIGGER trg_item_quantity_scale_immutable_after_movement
BEFORE UPDATE OF quantity_scale ON inventory_items
WHEN NEW.quantity_scale<>OLD.quantity_scale AND EXISTS(
 SELECT 1 FROM stock_movements WHERE household_id=OLD.household_id AND inventory_item_id=OLD.id
)
BEGIN SELECT RAISE(ABORT,'quantity_scale_immutable_after_first_movement'); END;

CREATE TRIGGER trg_shopping_item_unit_matches_inventory_insert
BEFORE INSERT ON shopping_list_items
WHEN NEW.inventory_item_id IS NOT NULL AND NOT EXISTS(
 SELECT 1 FROM inventory_items i WHERE i.household_id=NEW.household_id AND i.id=NEW.inventory_item_id
 AND i.unit_label=NEW.unit_label AND i.quantity_scale=NEW.quantity_scale
)
BEGIN SELECT RAISE(ABORT,'shopping_item_inventory_unit_mismatch'); END;

CREATE TRIGGER trg_shopping_item_unit_matches_inventory_update
BEFORE UPDATE OF inventory_item_id,unit_label,quantity_scale ON shopping_list_items
WHEN NEW.inventory_item_id IS NOT NULL AND NOT EXISTS(
 SELECT 1 FROM inventory_items i WHERE i.household_id=NEW.household_id AND i.id=NEW.inventory_item_id
 AND i.unit_label=NEW.unit_label AND i.quantity_scale=NEW.quantity_scale
)
BEGIN SELECT RAISE(ABORT,'shopping_item_inventory_unit_mismatch'); END;

CREATE TRIGGER trg_inventory_unit_immutable_while_shopping_linked
BEFORE UPDATE OF unit_label,quantity_scale ON inventory_items
WHEN (NEW.unit_label<>OLD.unit_label OR NEW.quantity_scale<>OLD.quantity_scale)
 AND EXISTS (
   SELECT 1 FROM shopping_list_items s
   WHERE s.household_id=OLD.household_id AND s.inventory_item_id=OLD.id
     AND s.archived_at IS NULL
 )
BEGIN SELECT RAISE(ABORT,'inventory_unit_in_use_by_shopping_list'); END;

CREATE TRIGGER trg_shopping_purchased_quantity_monotonic
BEFORE UPDATE OF purchased_units ON shopping_list_items
WHEN NEW.purchased_units<OLD.purchased_units
BEGIN SELECT RAISE(ABORT,'purchased_quantity_cannot_decrease'); END;

CREATE TRIGGER trg_household_preserve_active_owner_on_membership_update
BEFORE UPDATE OF role,status,household_id ON household_memberships
WHEN OLD.role='owner' AND OLD.status='active'
 AND (NEW.role<>'owner' OR NEW.status<>'active' OR NEW.household_id<>OLD.household_id)
 AND NOT EXISTS (
   SELECT 1 FROM household_memberships other
   WHERE other.household_id=OLD.household_id AND other.id<>OLD.id
     AND other.role='owner' AND other.status='active'
 )
BEGIN SELECT RAISE(ABORT,'household_must_retain_active_owner'); END;

CREATE TRIGGER trg_household_preserve_active_owner_on_membership_delete
BEFORE DELETE ON household_memberships
WHEN OLD.role='owner' AND OLD.status='active'
 AND NOT EXISTS (
   SELECT 1 FROM household_memberships other
   WHERE other.household_id=OLD.household_id AND other.id<>OLD.id
     AND other.role='owner' AND other.status='active'
 )
BEGIN SELECT RAISE(ABORT,'household_must_retain_active_owner'); END;
