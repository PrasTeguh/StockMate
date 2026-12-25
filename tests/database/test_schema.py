import sqlite3
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MIGRATION = ROOT / "migrations" / "0001_stockmate_domain.sql"


class StockMateSchemaTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.executescript(MIGRATION.read_text(encoding="utf-8"))
        self.now = 1_798_200_000_000
        self.db.execute(
            "INSERT INTO households(id,name,created_by_user_id,created_at,updated_at) VALUES(?,?,?,?,?)",
            ("h1", "Rumah", "u1", self.now, self.now),
        )
        self.db.execute(
            """INSERT INTO household_memberships
               (id,household_id,user_id,role,status,joined_at,created_at,updated_at)
               VALUES(?,?,?,?,?,?,?,?)""",
            ("m1", "h1", "u1", "owner", "active", self.now, self.now, self.now),
        )
        self.db.commit()

    def tearDown(self):
        self.db.close()

    def insert_item(self, item_id, household="h1", unit="pcs", scale=0):
        self.db.execute(
            """INSERT INTO inventory_items
               (id,household_id,name,unit_label,quantity_units,quantity_scale,version,created_at,updated_at)
               VALUES(?,?,?,?,?,?,?,?,?)""",
            (item_id, household, item_id, unit, 0, scale, 1, self.now, self.now),
        )

    def insert_operation(self, op_id, household="h1"):
        self.db.execute(
            """INSERT INTO mutation_operations
               (id,household_id,actor_user_id,operation_type,idempotency_key,
                request_fingerprint,status,created_at)
               VALUES(?,?,?,?,?,?,?,?)""",
            (op_id, household, "u1", "stock.adjust", "idem-key-0001",
             "a" * 64, "claimed", self.now),
        )

    def test_fresh_schema_and_foreign_keys(self):
        rows = self.db.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
        self.assertGreaterEqual(len(rows), 11)
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(), [])

    def test_cross_household_category_reference_is_rejected(self):
        self.db.execute(
            "INSERT INTO households(id,name,created_by_user_id,created_at,updated_at) VALUES(?,?,?,?,?)",
            ("h2", "Lain", "u2", self.now, self.now),
        )
        self.db.execute(
            "INSERT INTO categories(id,household_id,name,created_at,updated_at) VALUES(?,?,?,?,?)",
            ("c1", "h1", "Makanan", self.now, self.now),
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                """INSERT INTO inventory_items
                   (id,household_id,name,category_id,unit_label,created_at,updated_at)
                   VALUES('i2','h2','Item','c1','pcs',?,?)""",
                (self.now, self.now),
            )

    def test_quantity_scale_freezes_after_first_movement(self):
        self.insert_item("i1")
        self.insert_operation("op1")
        self.db.execute(
            """INSERT INTO stock_movements
               (id,household_id,inventory_item_id,operation_id,movement_type,
                quantity_delta_units,quantity_before_units,quantity_after_units,created_at)
               VALUES('sm1','h1','i1','op1','stock_in',10,0,10,?)""",
            (self.now,),
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE inventory_items SET quantity_scale=2 WHERE id='i1'")

    def test_purchased_quantity_cannot_decrease(self):
        self.db.execute(
            "INSERT INTO shopping_lists(id,household_id,name,created_by_user_id,created_at,updated_at) VALUES('sl1','h1','Belanja','u1',?,?)",
            (self.now, self.now),
        )
        self.db.execute(
            """INSERT INTO shopping_list_items
               (id,household_id,shopping_list_id,name_snapshot,unit_label,quantity_scale,
                requested_units,purchased_units,created_at,updated_at)
               VALUES('sli1','h1','sl1','Beras','kg',2,5000,2000,?,?)""",
            (self.now, self.now),
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE shopping_list_items SET purchased_units=1000 WHERE id='sli1'")

    def test_linked_inventory_unit_cannot_change(self):
        self.insert_item("i1", unit="kg", scale=2)
        self.db.execute(
            "INSERT INTO shopping_lists(id,household_id,name,created_by_user_id,created_at,updated_at) VALUES('sl1','h1','Belanja','u1',?,?)",
            (self.now, self.now),
        )
        self.db.execute(
            """INSERT INTO shopping_list_items
               (id,household_id,shopping_list_id,inventory_item_id,name_snapshot,unit_label,
                quantity_scale,requested_units,created_at,updated_at)
               VALUES('sli1','h1','sl1','i1','Beras','kg',2,5000,?,?)""",
            (self.now, self.now),
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE inventory_items SET unit_label='gram' WHERE id='i1'")

    def test_last_active_owner_cannot_be_removed(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("DELETE FROM household_memberships WHERE id='m1'")
        self.db.execute(
            """INSERT INTO household_memberships
               (id,household_id,user_id,role,status,joined_at,created_at,updated_at)
               VALUES('m2','h1','u2','owner','active',?,?,?)""",
            (self.now, self.now, self.now),
        )
        self.db.execute("DELETE FROM household_memberships WHERE id='m1'")
        self.assertEqual(
            self.db.execute("SELECT COUNT(*) FROM household_memberships WHERE household_id='h1' AND role='owner' AND status='active'").fetchone()[0],
            1,
        )

    def test_one_operation_can_move_multiple_items_but_not_same_item_twice(self):
        self.insert_item("i1")
        self.insert_item("i2")
        self.insert_operation("op1")
        for item, movement in (("i1", "sm1"), ("i2", "sm2")):
            self.db.execute(
                """INSERT INTO stock_movements
                   (id,household_id,inventory_item_id,operation_id,movement_type,
                    quantity_delta_units,quantity_before_units,quantity_after_units,created_at)
                   VALUES(?, 'h1', ?, 'op1', 'stock_in', 1, 0, 1, ?)""",
                (movement, item, self.now),
            )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                """INSERT INTO stock_movements
                   (id,household_id,inventory_item_id,operation_id,movement_type,
                    quantity_delta_units,quantity_before_units,quantity_after_units,created_at)
                   VALUES('sm3','h1','i1','op1','stock_in',1,1,2,?)""",
                (self.now,),
            )

    def test_movement_balance_equation_and_nonnegative_balance(self):
        self.insert_item("i1")
        self.insert_operation("op1")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                """INSERT INTO stock_movements
                   (id,household_id,inventory_item_id,operation_id,movement_type,
                    quantity_delta_units,quantity_before_units,quantity_after_units,created_at)
                   VALUES('sm1','h1','i1','op1','stock_out',-1,0,-1,?)""",
                (self.now,),
            )


    def test_zero_row_assertion_aborts_transaction_and_rolls_back_prior_inventory_update(self):
        self.insert_item("i1")
        self.insert_operation("op1")
        self.db.commit()
        self.db.execute("BEGIN")
        self.db.execute(
            "UPDATE inventory_items SET quantity_units=5,version=version+1 WHERE id='i1' AND version=1"
        )
        self.db.execute(
            """INSERT INTO mutation_assertions
               (household_id,operation_id,step_key,affected_rows,created_at)
               VALUES('h1','op1','inventory-update',changes(),?)""",
            (self.now,),
        )
        self.db.execute(
            "UPDATE shopping_list_items SET purchased_units=1 WHERE id='missing-line'"
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                """INSERT INTO mutation_assertions
                   (household_id,operation_id,step_key,affected_rows,created_at)
                   VALUES('h1','op1','shopping-update',changes(),?)""",
                (self.now,),
            )
        self.db.rollback()
        quantity, version = self.db.execute(
            "SELECT quantity_units,version FROM inventory_items WHERE id='i1'"
        ).fetchone()
        self.assertEqual((quantity, version), (0, 1))
        self.assertEqual(
            self.db.execute("SELECT COUNT(*) FROM mutation_assertions").fetchone()[0], 0
        )

    def test_failure_after_movement_insert_rolls_back_inventory_and_ledger(self):
        self.insert_item("i1")
        self.insert_operation("op1")
        self.db.commit()
        self.db.execute("BEGIN")
        self.db.execute(
            "UPDATE inventory_items SET quantity_units=7,version=version+1 WHERE id='i1' AND version=1"
        )
        self.db.execute(
            """INSERT INTO mutation_assertions
               (household_id,operation_id,step_key,affected_rows,created_at)
               VALUES('h1','op1','inventory-update',changes(),?)""",
            (self.now,),
        )
        self.db.execute(
            """INSERT INTO stock_movements
               (id,household_id,inventory_item_id,operation_id,movement_type,
                quantity_delta_units,quantity_before_units,quantity_after_units,created_at)
               VALUES('sm1','h1','i1','op1','stock_in',7,0,7,?)""",
            (self.now,),
        )
        self.db.execute(
            "UPDATE shopping_list_items SET purchased_units=1 WHERE id='missing-line'"
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                """INSERT INTO mutation_assertions
                   (household_id,operation_id,step_key,affected_rows,created_at)
                   VALUES('h1','op1','shopping-update',changes(),?)""",
                (self.now,),
            )
        self.db.rollback()
        self.assertEqual(
            self.db.execute("SELECT quantity_units,version FROM inventory_items WHERE id='i1'").fetchone(),
            (0, 1),
        )
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM stock_movements").fetchone()[0], 0)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM mutation_assertions").fetchone()[0], 0)

    def test_idempotency_scope_unique(self):
        self.insert_operation("op1")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                """INSERT INTO mutation_operations
                   (id,household_id,actor_user_id,operation_type,idempotency_key,
                    request_fingerprint,status,created_at)
                   VALUES('op2','h1','u1','stock.adjust','idem-key-0001',?,'claimed',?)""",
                ("b" * 64, self.now),
            )


if __name__ == "__main__":
    unittest.main(verbosity=2)
