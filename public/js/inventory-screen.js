import { createInventoryApi } from "./inventory-api.js";
import { createButton, createBadge, createSearchBar } from "./components.js";
import { filterAndSortItems, formatQuantity, getInventoryCategories, getStockState, toInventoryPayload, validateInventoryItem } from "./inventory-validation.js";

const $ = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
};
const statusText = { normal: "Tersedia", low: "Stok Menipis", out: "Habis" };
const statusTone = { normal: "success", low: "warning", out: "danger" };

function messagePanel(title, message, action) {
  const panel = $("section", "inventory-state");
  panel.append($("h2", "ui-card__title", title), $("p", "ui-card__description", message));
  if (action) panel.append(action);
  return panel;
}
function normalizeItem(item) {
  return {
    ...item,
    unitLabel: item.unitLabel ?? item.unit_label ?? "",
    minimumStock: item.minimumStock ?? item.minimum_stock ?? null,
    purchasePriceIdr: item.purchasePriceIdr ?? item.purchase_price_idr ?? null,
    expiryDate: item.expiryDate ?? item.expiry_date ?? null,
    categoryId: item.categoryId ?? item.category_id ?? item.category?.id ?? "",
    storageLocationId: item.storageLocationId ?? item.storage_location_id ?? item.storageLocation?.id ?? "",
    categoryName: item.categoryName ?? item.category_name ?? item.category?.name ?? "",
    storageLocationName: item.storageLocationName ?? item.storage_location_name ?? item.storageLocation?.name ?? ""
  };
}
function readItems(response) {
  const items = response?.data?.items ?? response?.items ?? response?.data ?? [];
  if (!Array.isArray(items)) throw new Error("Format data inventaris tidak dikenali.");
  return items.map(normalizeItem);
}

function createReviewSampleItems() {
  const now = new Date();
  const date = (days) => {
    const value = new Date(now);
    value.setDate(value.getDate() + days);
    return value.toISOString().slice(0, 10);
  };
  return [
    { id: "demo-beras", name: "Beras Premium", quantity: "5", unitLabel: "kg", minimumStock: "2", categoryId: "cat-pangan", categoryName: "Bahan Pokok", storageLocationId: "loc-dapur", storageLocationName: "Dapur", purchasePriceIdr: 72000, expiryDate: date(180), barcode: "8991234567890", notes: "Persediaan beras keluarga", version: 1 },
    { id: "demo-minyak", name: "Minyak Goreng", quantity: "1", unitLabel: "liter", minimumStock: "2", categoryId: "cat-pangan", categoryName: "Bahan Pokok", storageLocationId: "loc-dapur", storageLocationName: "Dapur", purchasePriceIdr: 18000, expiryDate: date(90), barcode: "8991234567891", notes: "Stok mulai menipis", version: 1 },
    { id: "demo-susu", name: "Susu UHT", quantity: "0", unitLabel: "kotak", minimumStock: "2", categoryId: "cat-minuman", categoryName: "Minuman", storageLocationId: "loc-kulkas", storageLocationName: "Kulkas", purchasePriceIdr: 6500, expiryDate: date(30), barcode: "8991234567892", notes: "Perlu dibeli kembali", version: 1 },
    { id: "demo-telur", name: "Telur Ayam", quantity: "10", unitLabel: "butir", minimumStock: "6", categoryId: "cat-segar", categoryName: "Bahan Segar", storageLocationId: "loc-kulkas", storageLocationName: "Kulkas", purchasePriceIdr: 2800, expiryDate: date(14), barcode: "8991234567893", notes: "", version: 1 },
    { id: "demo-sabun", name: "Sabun Cuci Piring", quantity: "2", unitLabel: "botol", minimumStock: "1", categoryId: "cat-rumah", categoryName: "Kebutuhan Rumah", storageLocationId: "loc-cuci", storageLocationName: "Area Cuci", purchasePriceIdr: 14500, expiryDate: null, barcode: "8991234567894", notes: "", version: 1 },
    { id: "demo-gula", name: "Gula Pasir", quantity: "3.5", unitLabel: "kg", minimumStock: "1", categoryId: "cat-pangan", categoryName: "Bahan Pokok", storageLocationId: "loc-dapur", storageLocationName: "Dapur", purchasePriceIdr: 17000, expiryDate: date(240), barcode: "8991234567895", notes: "Stok cukup", version: 1 }
  ];
}
function itemCard(item, onOpen) {
  const card = $("button", "inventory-item");
  card.type = "button";
  card.addEventListener("click", onOpen);
  const copy = $("span", "inventory-item__copy");
  copy.append($("strong", "inventory-item__name", item.name), $("span", "inventory-item__meta",
    [item.categoryName ?? item.category?.name].filter(Boolean).join(" · ")));
  const side = $("span", "inventory-item__side");
  const state = getStockState(item);
  side.append(createBadge(statusText[state], statusTone[state]), $("span", "inventory-item__quantity", formatQuantity(item.quantity, item.unitLabel)));
  card.append(copy, side);
  return card;
}

function openDialog(root, title, item, onSubmit, onDelete, referenceData = {}, previewOnly = false) {
  const dialog = $("dialog", "inventory-dialog");
  const form = $("form", "inventory-form");
  form.method = "dialog";
  // Keep required semantics while routing submission through field-level validation.
  form.noValidate = true;
  const header = $("div", "inventory-dialog__header");
  const close = createButton({ label: "‹", variant: "soft" });
  close.setAttribute("aria-label", "Kembali ke inventaris");
  close.addEventListener("click", () => dialog.close());
  const heading = $("h1", "inventory-dialog__title", title);
  heading.id = "inventory-dialog-title";
  dialog.setAttribute("aria-labelledby", heading.id);
  header.append(close, heading);
  form.append(header);
  const intro = $("section", "inventory-form__intro");
  intro.append($("strong", "", item ? "Perbarui informasi barang" : "Lengkapi informasi barang"),
    $("p", "", "Isi detail barang agar stok rumah tangga tetap tercatat dengan benar."));
  form.append(intro);
  const fields = [
    ["name", "Nama Barang", "text", true, "Contoh: Beras Premium"],
    ["quantity", "Jumlah Stok", "text", true, "Contoh: 2 atau 1.5"],
    ["unitLabel", "Satuan", "text", true, "Contoh: kg, pcs, liter"],
    ["categoryId", "Kategori", "select", false, ""],
    ["storageLocationId", "Lokasi Penyimpanan", "select", false, ""],
    ["minimumStock", "Batas Minimum Stok", "text", false, "Opsional"],
    ["purchasePriceIdr", "Harga Beli per Unit (IDR)", "number", false, "Rupiah bulat"],
    ["expiryDate", "Tanggal Kedaluwarsa", "date", false, ""],
    ["barcode", "Barcode (Input Manual)", "text", false, "8–14 digit"],
    ["notes", "Catatan", "textarea", false, "Catatan tambahan"]
  ];
  const inputs = {};
  const appendTextField = ([name, label, type, required, placeholder]) => {
    const wrapper = $("label", `ui-field ui-field--${name}`);
    wrapper.append($("span", "", label + (required ? " *" : "")));
    const input = type === "textarea" ? $("textarea", "ui-input") : type === "select" ? $("select", "ui-input") : $("input", "ui-input");
    input.name = name;
    if (type === "select") {
      const options = name === "categoryId" ? (referenceData.categories ?? []) : (referenceData.locations ?? []);
      const empty = $("option", "", "Pilih"); empty.value = ""; input.append(empty);
      for (const optionData of options) { const option = $("option", "", optionData.name); option.value = optionData.id; input.append(option); }
    } else input.type = type === "textarea" ? "text" : type;
    input.required = required;
    input.placeholder = placeholder;
    if (name === "name") input.maxLength = 120;
    if (name === "unitLabel") input.maxLength = 24;
    if (name === "barcode") input.maxLength = 14;
    if (name === "quantity" || name === "minimumStock") input.maxLength = 40;
    if (name === "purchasePriceIdr") { input.min = "0"; input.step = "1"; }
    if (name === "quantity" || name === "minimumStock") input.inputMode = "decimal";
    input.value = item ? String(item[name] ?? "") : "";
    if (type === "textarea") input.rows = 3;
    inputs[name] = input;
    wrapper.append(input);
    form.append(wrapper);
  };
  for (const field of fields) appendTextField(field);
  const errors = $("div", "inventory-form__errors");
  errors.setAttribute("aria-live", "polite");
  form.append(errors);
  const actions = $("div", "inventory-dialog__actions");
  const save = createButton({ label: previewOnly ? "Uji Validasi (tanpa simpan)" : (item ? "Simpan Perubahan" : "Tambah Barang"), variant: "primary", type: "submit" });
  actions.append(save);
  if (item && onDelete) {
    const remove = createButton({ label: "Arsipkan Barang", variant: "danger" });
    remove.addEventListener("click", async () => {
      if (!window.confirm("Arsipkan barang ini? Riwayat transaksi akan tetap disimpan.")) return;
      remove.disabled = true;
      try { await onDelete(); dialog.close(); }
      catch (error) { errors.textContent = error.message; remove.disabled = false; }
    });
    actions.prepend(remove);
  }
  form.append(actions);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const result = validateInventoryItem(Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, input.value])));
    for (const [key, input] of Object.entries(inputs)) {
      const invalid = Boolean(result.errors[key]);
      input.setAttribute("aria-invalid", String(invalid));
      if (invalid) {
        const errorId = `inventory-${key}-error`;
        input.setAttribute("aria-describedby", errorId);
        let fieldError = form.querySelector(`#${errorId}`);
        if (!fieldError) {
          fieldError = $("span", "ui-field__error");
          fieldError.id = errorId;
          input.closest(".ui-field")?.append(fieldError);
        }
        fieldError.textContent = result.errors[key];
      } else {
        input.removeAttribute("aria-describedby");
        form.querySelector(`#inventory-${key}-error`)?.remove();
      }
    }
    errors.textContent = Object.values(result.errors).join(" ");
    if (!result.valid) {
      inputs[Object.keys(result.errors)[0]]?.focus();
      return;
    }
    if (previewOnly) {
      errors.textContent = "Validasi berhasil. Mode Visual Review tidak mengirim atau menyimpan data.";
      return;
    }
    save.disabled = true;
    save.textContent = "Menyimpan…";
    try { await onSubmit(toInventoryPayload(result.value)); dialog.close(); }
    catch (error) { errors.textContent = error.message; save.disabled = false; save.textContent = item ? "Simpan Perubahan" : "Tambah Barang"; }
  });
  dialog.append(form);
  root.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  dialog.showModal();
}

export function renderInventoryScreen({ householdId, itemId, navigate, previewMode = false } = {}) {
  const inventoryApi = createInventoryApi();
  const page = $("main", "inventory-page");
  const header = $("header", "inventory-header");
  const heading = $("div");
  heading.append($("p", "inventory-eyebrow", previewMode ? "STOCKMATE · DEMO" : "STOCKMATE"), $("h1", "inventory-title", itemId ? "Detail Barang" : "Inventaris Saya"));
  if (previewMode) heading.append($("p", "inventory-preview-note", "Data contoh · hanya untuk pratinjau · tidak tersimpan"));
  header.append(heading);
  const refresh = createButton({ label: "↻", variant: "soft" });
  refresh.setAttribute("aria-label", "Muat Ulang");
  refresh.classList.add("inventory-refresh");
  header.append(refresh);
  page.append(header);

  if (!householdId && !previewMode) {
    page.append(messagePanel("Inventaris Belum Terhubung", "Data inventaris akan tampil setelah sesi login dan konteks rumah tangga tersedia. Tidak ada data contoh yang ditampilkan."));
    return page;
  }

  const content = $("section", "inventory-content");
  page.append(content);
  let currentItems = previewMode ? createReviewSampleItems() : [];
  let query = "";
  let status = "all";
  let category = "all";
  let categorySelect;
  let sort = "name-asc";
  let selectedItem = null;
  let busy = false;

  const toolbar = $("div", "inventory-toolbar");
  const search = createSearchBar({ placeholder: "Cari nama atau barcode", onInput: (value) => { query = value; renderList(); }, onClear: () => { query = ""; renderList(); } });
  toolbar.append(search.element);
  const filters = $("div", "inventory-filters");
  const statusChips = $("div", "inventory-status-chips");
  statusChips.setAttribute("role", "group");
  statusChips.setAttribute("aria-label", "Filter status stok");
  const statusButtons = [];
  for (const [value, label] of [["all", "Semua"], ["normal", "Tersedia"], ["low", "Menipis"], ["out", "Habis"]]) {
    const chip = createButton({ label, variant: value === status ? "primary" : "soft" });
    chip.classList.add("inventory-status-chip");
    chip.setAttribute("aria-pressed", String(value === status));
    chip.addEventListener("click", () => {
      status = value;
      for (const entry of statusButtons) {
        const active = entry.dataset.status === status;
        entry.classList.toggle("ui-button--primary", active);
        entry.classList.toggle("ui-button--soft", !active);
        entry.setAttribute("aria-pressed", String(active));
      }
      renderList();
    });
    chip.dataset.status = value;
    statusButtons.push(chip);
    statusChips.append(chip);
  }
  const sortSelect = $("select", "ui-input");
  sortSelect.setAttribute("aria-label", "Urutkan inventaris");
  for (const [value, label] of [["name-asc", "Nama A–Z"], ["name-desc", "Nama Z–A"], ["quantity-asc", "Stok Terendah"], ["quantity-desc", "Stok Tertinggi"]]) {
    const option = $("option", "", label); option.value = value; sortSelect.append(option);
  }
  sortSelect.addEventListener("change", () => { sort = sortSelect.value; renderList(); });
  categorySelect = $("select", "ui-input");
  categorySelect.setAttribute("aria-label", "Filter kategori");
  const allCategories = $("option", "", "Semua Kategori"); allCategories.value = "all"; categorySelect.append(allCategories);
  categorySelect.addEventListener("change", () => { category = categorySelect.value; renderList(); });
  function refreshCategoryOptions() {
    const selectedCategories = getInventoryCategories(currentItems);
    const previousCategory = category;
    categorySelect.replaceChildren(allCategories.cloneNode(true));
    for (const name of selectedCategories) { const option = $("option", "", name); option.value = name; categorySelect.append(option); }
    categorySelect.value = selectedCategories.includes(previousCategory) ? previousCategory : "all";
    category = categorySelect.value;
  }
  refreshCategoryOptions();
  const advancedFilters = $("details", "inventory-advanced-filters");
  const advancedSummary = $("summary", "", "⋯");
  advancedSummary.setAttribute("aria-label", "Filter kategori dan pengurutan");
  advancedFilters.append(advancedSummary);
  const advancedFields = $("div", "inventory-advanced-fields");
  advancedFields.append(categorySelect, sortSelect);
  advancedFilters.append(advancedFields);
  filters.append(statusChips, advancedFilters);
  toolbar.append(filters);
  content.append(toolbar);
  const list = $("div", "inventory-list");
  content.append(list);
  const fab = createButton({ label: "Tambah Barang", variant: "primary" });
  fab.classList.add("inventory-add");
  fab.addEventListener("click", () => openDialog(page, "Tambah Barang", null, async (payload) => {
    await inventoryApi.createItem(householdId, payload);
    await load();
  }, null, getReferenceData(), previewMode));
  page.append(fab);

  function getReferenceData() {
    const categories = new Map();
    const locations = new Map();
    for (const item of currentItems) {
      if (item.categoryId && item.categoryName) categories.set(item.categoryId, { id: item.categoryId, name: item.categoryName });
      if (item.storageLocationId && item.storageLocationName) locations.set(item.storageLocationId, { id: item.storageLocationId, name: item.storageLocationName });
    }
    return { categories: [...categories.values()], locations: [...locations.values()] };
  }
  function renderList() {
    list.replaceChildren();
    const visible = filterAndSortItems(currentItems, { query, status, category, sort });
    if (!visible.length) {
      list.append(messagePanel(currentItems.length ? "Tidak Ada Hasil" : "Belum Ada Barang", currentItems.length ? "Coba ubah kata kunci atau filter." : "Barang akan muncul setelah ditambahkan ke inventaris."));
      return;
    }
    const group = $("section", "inventory-list-group");
    group.setAttribute("aria-label", "Daftar barang");
    for (const item of visible) group.append(itemCard(item, () => { selectedItem = item; if (previewMode) showDetail(item); else if (navigate) navigate(`/inventory/${encodeURIComponent(item.id)}`); else showDetail(item); }));
    list.append(group);
  }
  function showDetail(item) {
    const panel = $("section", "inventory-detail");
    const back = createButton({ label: "Kembali ke Inventaris", variant: "soft" });
    back.addEventListener("click", () => { selectedItem = null; if (navigate) navigate("/inventory"); else renderList(); });
    const hero = $("section", "inventory-detail__hero");
    hero.append($("h2", "inventory-detail__title", item.name), createBadge(statusText[getStockState(item)], statusTone[getStockState(item)]));
    panel.append(back, hero);
    const rows = [
      ["Jumlah Stok", formatQuantity(item.quantity, item.unitLabel)],
      ["Kategori", item.categoryName ?? item.category?.name ?? "—"],
      ["Lokasi", item.storageLocationName ?? item.storageLocation?.name ?? "—"],
      ["Batas Minimum", item.minimumStock ?? "—"],
      ["Harga Beli", item.purchasePriceIdr ? `Rp ${Number(item.purchasePriceIdr).toLocaleString("id-ID")}` : "—"],
      ["Kedaluwarsa", item.expiryDate ?? "—"],
      ["Barcode", item.barcode ?? "—"],
      ["Catatan", item.notes ?? "—"]
    ];
    const detailsCard = $("section", "inventory-detail__card");
    const dl = $("dl", "inventory-detail__grid");
    for (const [label, value] of rows) { dl.append($("dt", "", label), $("dd", "", value)); }
    detailsCard.append(dl);
    panel.append(detailsCard);
    const actions = $("div", "inventory-dialog__actions");
    const edit = createButton({ label: "Edit Barang", variant: "primary" });
    edit.addEventListener("click", () => openDialog(page, "Edit Barang", item, async (payload) => {
      await inventoryApi.updateItem(householdId, item.id, payload, item.version);
      await load();
    }, previewMode ? null : async () => {
      await inventoryApi.archiveItem(householdId, item.id);
      await load();
      selectedItem = null;
      if (navigate) navigate("/inventory"); else renderList();
    }, getReferenceData(), previewMode));
    actions.append(edit);
    panel.append(actions);
    list.replaceChildren(panel);
  }
  async function load() {
    if (busy) return;
    busy = true;
    refresh.disabled = true;
    list.replaceChildren(messagePanel("Memuat Inventaris", "Mengambil data terbaru dari server…"));
    try {
      const response = await inventoryApi.listItems(householdId);
      currentItems = readItems(response);
      refreshCategoryOptions();
      if (itemId) {
        const found = currentItems.find((item) => item.id === itemId);
        if (found) { selectedItem = found; showDetail(found); }
        else {
          const detail = await inventoryApi.getItem(householdId, itemId);
          selectedItem = normalizeItem(detail?.data?.item ?? detail?.item ?? detail?.data ?? detail);
          showDetail(selectedItem);
        }
      } else if (selectedItem) {
        selectedItem = currentItems.find((item) => item.id === selectedItem.id) ?? null;
        if (selectedItem) showDetail(selectedItem); else renderList();
      } else renderList();
    } catch (error) {
      list.replaceChildren(messagePanel("Inventaris Tidak Dapat Dimuat", error.message,
        createButton({ label: "Coba Lagi", variant: "primary", onClick: load })));
    } finally {
      busy = false;
      refresh.disabled = false;
    }
  }
  refresh.addEventListener("click", previewMode ? renderList : load);
  if (previewMode) {
    refresh.disabled = false;
    refresh.title = "Data server tidak terhubung pada mode Visual Review";
    renderList();
  } else {
    load();
  }
  return page;
}
