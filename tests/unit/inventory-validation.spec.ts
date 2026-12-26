import { describe, expect, it } from "vitest";
import { compareDecimalStrings, filterAndSortItems, formatQuantity, getInventoryCategories, getStockState, toInventoryPayload, validateInventoryItem } from "../../public/js/inventory-validation.js";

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
  it("compares large decimal quantities without floating-point precision loss", () => {
    expect(compareDecimalStrings("9007199254740993.000001", "9007199254740992.999999")).toBe(1);
    expect(compareDecimalStrings("1.500000", "1.5")).toBe(0);
    expect(compareDecimalStrings("0.000001", "0.00001")).toBe(-1);
  });
  it("classifies and sorts large decimal quantities exactly", () => {
    const precise = [
      { id: "a", name: "A", quantity: "9007199254740993", minimumStock: "9007199254740992" },
      { id: "b", name: "B", quantity: "9007199254740992", minimumStock: "9007199254740992" }
    ];
    expect(getStockState(precise[0])).toBe("normal");
    expect(getStockState(precise[1])).toBe("low");
    expect(filterAndSortItems(precise, { sort: "quantity-asc" }).map((item) => item.id)).toEqual(["b", "a"]);
  });
  it("formats decimal strings without floating-point arithmetic", () => {
    expect(formatQuantity("1.500000", "kg")).toBe("1,5 kg");
    expect(formatQuantity("12345.250000", "pcs")).toBe("12.345,25 pcs");
  });
});

describe("inventory category options", () => {
  it("returns unique localized category names for populated preview and server data", () => {
    const items = [
      { categoryName: "Bahan Pokok" },
      { category: { name: "Minuman" } },
      { categoryName: "Bahan Pokok" },
      { categoryName: "" },
      {}
    ];
    expect(getInventoryCategories(items)).toEqual(["Bahan Pokok", "Minuman"]);
  });
});
