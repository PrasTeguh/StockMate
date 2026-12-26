const DECIMAL_PATTERN = /^\d+(?:\.\d{1,6})?$/;
const BARCODE_PATTERN = /^[0-9]{8,14}$/;

function decimalParts(value) {
  const raw = String(value ?? "0");
  const [whole = "0", fraction = ""] = raw.split(".");
  return [whole.replace(/^0+(?=\d)/, ""), fraction.replace(/0+$/, "")];
}

export function compareDecimalStrings(left, right) {
  const [leftWhole, leftFraction] = decimalParts(left);
  const [rightWhole, rightFraction] = decimalParts(right);
  if (leftWhole.length !== rightWhole.length) return leftWhole.length < rightWhole.length ? -1 : 1;
  if (leftWhole !== rightWhole) return leftWhole < rightWhole ? -1 : 1;
  const width = Math.max(leftFraction.length, rightFraction.length);
  const a = leftFraction.padEnd(width, "0");
  const b = rightFraction.padEnd(width, "0");
  return a < b ? -1 : a > b ? 1 : 0;
}

export function validateInventoryItem(input) {
  const value = {
    name: String(input.name ?? "").trim(),
    quantity: String(input.quantity ?? "").trim(),
    unitLabel: String(input.unitLabel ?? "").trim(),
    minimumStock: String(input.minimumStock ?? "").trim(),
    purchasePriceIdr: String(input.purchasePriceIdr ?? "").trim(),
    expiryDate: String(input.expiryDate ?? "").trim(),
    barcode: String(input.barcode ?? "").trim(),
    notes: String(input.notes ?? "").trim(),
    categoryId: String(input.categoryId ?? "").trim(),
    storageLocationId: String(input.storageLocationId ?? "").trim()
  };
  const errors = {};
  if (!value.name) errors.name = "Nama barang wajib diisi.";
  else if (value.name.length > 120) errors.name = "Nama barang maksimal 120 karakter.";
  if (!DECIMAL_PATTERN.test(value.quantity)) errors.quantity = "Masukkan angka non-negatif dengan maksimal 6 angka desimal.";
  if (!value.unitLabel) errors.unitLabel = "Satuan wajib diisi.";
  else if (value.unitLabel.length > 24) errors.unitLabel = "Satuan maksimal 24 karakter.";
  if (value.minimumStock && !DECIMAL_PATTERN.test(value.minimumStock)) errors.minimumStock = "Gunakan angka non-negatif dengan maksimal 6 angka desimal.";
  if (value.purchasePriceIdr && (!/^\d+$/.test(value.purchasePriceIdr) || !Number.isSafeInteger(Number(value.purchasePriceIdr)))) {
    errors.purchasePriceIdr = "Harga harus berupa bilangan bulat Rupiah yang valid.";
  }
  if (value.expiryDate) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.expiryDate);
    if (!match) errors.expiryDate = "Gunakan tanggal yang valid.";
    else {
      const [, year, month, day] = match.map(Number);
      const date = new Date(Date.UTC(year, month - 1, day));
      if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) errors.expiryDate = "Tanggal kedaluwarsa tidak valid.";
    }
  }
  if (value.barcode && !BARCODE_PATTERN.test(value.barcode)) errors.barcode = "Barcode manual harus terdiri dari 8–14 digit.";
  return { value, errors, valid: Object.keys(errors).length === 0 };
}

export function formatQuantity(value, unit = "") {
  const raw = String(value ?? "0");
  const [whole = "0", rawFraction = ""] = raw.split(".");
  const fraction = rawFraction.replace(/0+$/, "");
  const groupedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const decimalSeparator = new Intl.NumberFormat("id-ID").formatToParts(1.1)
    .find((part) => part.type === "decimal")?.value ?? ",";
  const normalized = fraction ? `${groupedWhole}${decimalSeparator}${fraction}` : groupedWhole;
  return unit ? `${normalized} ${unit}` : normalized;
}

export function getStockState(item) {
  const quantity = String(item.quantity ?? item.quantityValue ?? "0");
  if (compareDecimalStrings(quantity, "0") === 0) return "out";
  if (item.minimumStock !== null && item.minimumStock !== undefined && item.minimumStock !== "") {
    if (compareDecimalStrings(quantity, item.minimumStock) <= 0) return "low";
  }
  return "normal";
}

export function filterAndSortItems(items, { query = "", status = "all", category = "all", sort = "name-asc" } = {}) {
  const needle = query.trim().toLocaleLowerCase("id-ID");
  const filtered = items.filter((item) => {
    const name = String(item.name ?? "").toLocaleLowerCase("id-ID");
    const barcode = String(item.barcode ?? "").toLocaleLowerCase("id-ID");
    const categoryName = String(item.categoryName ?? item.category?.name ?? "");
    return (!needle || name.includes(needle) || barcode.includes(needle)) &&
      (status === "all" || getStockState(item) === status) &&
      (category === "all" || categoryName === category);
  });
  const [field, direction] = sort.split("-");
  const multiplier = direction === "desc" ? -1 : 1;
  return filtered.sort((a, b) => {
    const comparison = field === "quantity"
      ? compareDecimalStrings(a.quantity ?? "0", b.quantity ?? "0")
      : String(a.name ?? "").toLocaleLowerCase("id-ID").localeCompare(String(b.name ?? "").toLocaleLowerCase("id-ID"), "id");
    return comparison * multiplier;
  });
}

export function toInventoryPayload(input) {
  const { value } = validateInventoryItem(input);
  return {
    name: value.name,
    quantity: value.quantity,
    unitLabel: value.unitLabel,
    minimumStock: value.minimumStock || null,
    purchasePriceIdr: value.purchasePriceIdr || null,
    expiryDate: value.expiryDate || null,
    barcode: value.barcode || null,
    notes: value.notes || null,
    categoryId: value.categoryId || null,
    storageLocationId: value.storageLocationId || null
  };
}

export function getInventoryCategories(items) {
  return [...new Set(items.map((item) => String(item.categoryName ?? item.category?.name ?? "").trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "id"));
}
