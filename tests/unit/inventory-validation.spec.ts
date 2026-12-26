import { describe, expect, it } from "vitest";
import { filterAndSortItems, formatQuantity, getStockState, toInventoryPayload, validateInventoryItem } from "../../public/js/inventory-validation.js";

describe("inventory validation", () => {
  it("accepts required fields and up to six decimal places", () => {
    const result = validateInventoryItem({ name: "Beras", quantity: "1.123456", unitLabel: "kg" });
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
  });
  it("rejects blank name, unit, malformed quantity and excessive precision", () => {
    const result = validateInventoryItem({ name: " ", quantity: "1.1234567", unitLabel: "" });
    expect(result.valid).toBe(false);
    expect(result.errors.name).toBeTruthy();
    expect(result.errors.quantity).toBeTruthy();
    expect(result.errors.unitLabel).toBeTruthy();
  });
  it("allows explicit zero minimum stock but treats blank as disabled", () => {
    expect(validateInventoryItem({ name: "A", quantity: "0", unitLabel: "pcs", minimumStock: "0" }).valid).toBe(true);
    expect(toInventoryPayload({ name: "A", quantity: "0", unitLabel: "pcs" }).minimumStock).toBeNull();
  });
  it("rejects impossible calendar dates", () => {
    expect(validateInventoryItem({ name: "A", quantity: "1", unitLabel: "pcs", expiryDate: "2026-02-30" }).valid).toBe(false);
  });
  it("validates IDR whole rupiah and manual barcode", () => {
    expect(validateInventoryItem({ name: "A", quantity: "1", unitLabel: "pcs", purchasePriceIdr: "12500", barcode: "12345678" }).valid).toBe(true);
    expect(validateInventoryItem({ name: "A", quantity: "1", unitLabel: "pcs", purchasePriceIdr: "1.5", barcode: "abc" }).valid).toBe(false);
  });
});

describe("inventory presentation helpers", () => {
  const items = [
    { id: "a", name: "Minyak", quantity: "0", unitLabel: "liter", minimumStock: null },
    { id: "b", name: "Beras", quantity: "1", unitLabel: "kg", minimumStock: "2", categoryName: "Pokok" },
    { id: "c", name: "Gula", quantity: "4", unitLabel: "kg", minimumStock: "1", categoryName: "Pokok" }
  ];
  it("classifies out, low, and normal stock", () => {
    expect(items.map(getStockState)).toEqual(["out", "low", "normal"]);
  });
  it("searches and filters current server items and sorts by quantity", () => {
    expect(filterAndSortItems(items, { query: "beras" }).map((item) => item.id)).toEqual(["b"]);
    expect(filterAndSortItems(items, { status: "low" }).map((item) => item.id)).toEqual(["b"]);
    expect(filterAndSortItems(items, { category: "Pokok", sort: "quantity-desc" }).map((item) => item.id)).toEqual(["c", "b"]);
  });
  it("formats decimal strings without floating-point arithmetic", () => {
    expect(formatQuantity("1.500000", "kg")).toBe("1.5 kg");
  });
});
