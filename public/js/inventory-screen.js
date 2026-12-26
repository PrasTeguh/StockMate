import { createInventoryApi } from "./inventory-api.js";
import { createButton, createBadge, createSearchBar } from "./components.js";
import { filterAndSortItems, formatQuantity, getStockState, toInventoryPayload, validateInventoryItem } from "./inventory-validation.js";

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
  const header = $("div", "inventory-dialog__header");
  const heading = $("h2", "ui-card__title", title);
  heading.id = "inventory-dialog-title";
  dialog.setAttribute("aria-labelledby", heading.id);
  header.append(heading);
  const close = createButton({ label: "Tutup", variant: "soft" });
  close.addEventListener("click", () => dialog.close());
  header.append(close);
  form.append(header);
  const fields = [
    ["name", "Nama Barang", "text", true, "Contoh: Beras Premium"],
    ["quantity", "Jumlah Stok", "text", true, "Contoh: 2 atau 1.5"],
    ["unitLabel", "Satuan", "text", true, "Contoh: kg, pcs, liter"],
    ["minimumStock", "Batas Minimum Stok", "text", false, "Kosongkan untuk menonaktifkan pemantauan"],
    ["purchasePriceIdr", "Harga Beli per Unit (IDR)", "number", false, "Opsional, Rupiah bulat"],
    ["expiryDate", "Tanggal Kedaluwarsa", "date", false, ""],
    ["barcode", "Barcode (Input Manual)", "text", false, "8–14 digit; pemindaian kamera belum tersedia"],
    ["notes", "Catatan", "textarea", false, "Catatan tambahan"]
  ];
  const inputs = {};
  const appendTextField = ([name, label, type, required, placeholder]) => {
    const wrapper = $("label", "ui-field");
    wrapper.append($("span", "", label + (required ? " *" : "")));
    const input = type === "textarea" ? $("textarea", "ui-input") : $("input", "ui-input");
    input.name = name;
    input.type = type === "textarea" ? "text" : type;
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
  appendTextField(fields[0]);
  const referenceFields = [
    ["categoryId", "Kategori", referenceData.categories ?? []],
    ["storageLocationId", "Lokasi Penyimpanan", referenceData.locations ?? []]
  ];
  for (const [name, label, options] of referenceFields) {
    const wrapper = $("label", "ui-field");
    wrapper.append($("span", "", label));
    const select = $("select", "ui-input");
    select.name = name;
    const empty = $("option", "", "Tidak dipilih"); empty.value = ""; select.append(empty);
    for (const optionData of options) {
      const option = $("option", "", optionData.name);
      option.value = optionData.id;
      select.append(option);
    }
    select.value = String(item?.[name] ?? "");
    inputs[name] = select;
    wrapper.append(select);
    if (!options.length) {
      const help = $("span", "ui-field__help", "Pilihan tersedia setelah metadata kategori/lokasi diberikan oleh server.");
      wrapper.append(help);
    }
    form.append(wrapper);
  }
  for (const field of fields.slice(1)) appendTextField(field);
  const errors = $("div", "inventory-form__errors");
  errors.setAttribute("aria-live", "polite");
  form.append(errors);
  const actions = $("div", "inventory-dialog__actions");
  const cancel = createButton({ label: "Batal" });
  cancel.addEventListener("click", () => dialog.close());
  const save = createButton({ label: previewOnly ? "Uji Validasi (tanpa simpan)" : (item ? "Simpan Perubahan" : "Tambah Barang"), variant: "primary", type: "submit" });
  actions.append(cancel, save);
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
  heading.append($("p", "inventory-eyebrow", "STOCKMATE"), $("h1", "inventory-title", itemId ? "Detail Barang" : "Inventaris Saya"));
  header.append(heading);
  const refresh = createButton({ label: "Muat Ulang", variant: "soft" });
  header.append(refresh);
  page.append(header);

  if (!householdId && !previewMode) {
    page.append(messagePanel("Inventaris Belum Terhubung", "Data inventaris akan tampil setelah sesi login dan konteks rumah tangga tersedia. Tidak ada data contoh yang ditampilkan."));
    return page;
  }
  if (previewMode) {
    page.append(messagePanel("Mode Visual Review", "Pratinjau UI tanpa akun. Tidak ada data contoh, permintaan API, atau penyimpanan yang digunakan."));
  }

  const content = $("section", "inventory-content");
  page.append(content);
  let currentItems = [];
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
  const statusSelect = $("select", "ui-input");
  statusSelect.setAttribute("aria-label", "Filter status stok");
  for (const [value, label] of [["all", "Semua Status"], ["normal", "Tersedia"], ["low", "Stok Menipis"], ["out", "Habis"]]) {
    const option = $("option", "", label); option.value = value; statusSelect.append(option);
  }
  statusSelect.addEventListener("change", () => { status = statusSelect.value; renderList(); });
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
  filters.append(statusSelect, categorySelect, sortSelect);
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
    for (const item of visible) list.append(itemCard(item, () => { selectedItem = item; if (navigate) navigate(`/inventory/${encodeURIComponent(item.id)}`); else showDetail(item); }));
  }
  function showDetail(item) {
    const panel = $("section", "inventory-detail");
    const back = createButton({ label: "Kembali ke Inventaris", variant: "soft" });
    back.addEventListener("click", () => { selectedItem = null; if (navigate) navigate("/inventory"); else renderList(); });
    panel.append(back, $("h2", "inventory-detail__title", item.name), createBadge(statusText[getStockState(item)], statusTone[getStockState(item)]));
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
    const dl = $("dl", "inventory-detail__grid");
    for (const [label, value] of rows) { dl.append($("dt", "", label), $("dd", "", value)); }
    panel.append(dl);
    const actions = $("div", "inventory-dialog__actions");
    const edit = createButton({ label: "Edit Barang", variant: "primary" });
    edit.addEventListener("click", () => openDialog(page, "Edit Barang", item, async (payload) => {
      await inventoryApi.updateItem(householdId, item.id, payload, item.version);
      await load();
    }, async () => {
      await inventoryApi.archiveItem(householdId, item.id);
      await load();
      selectedItem = null;
      if (navigate) navigate("/inventory"); else renderList();
    }, getReferenceData()));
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
      const selectedCategories = [...new Set(currentItems.map((item) => item.categoryName).filter(Boolean))].sort((a, b) => a.localeCompare(b, "id"));
      const previousCategory = category;
      categorySelect.replaceChildren(allCategories.cloneNode(true));
      for (const name of selectedCategories) { const option = $("option", "", name); option.value = name; categorySelect.append(option); }
      categorySelect.value = selectedCategories.includes(previousCategory) ? previousCategory : "all";
      category = categorySelect.value;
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
    refresh.disabled = true;
    refresh.title = "Data server tidak terhubung pada mode Visual Review";
    renderList();
  } else {
    load();
  }
  return page;
}
