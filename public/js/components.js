const SVG_NS = "http://www.w3.org/2000/svg";
let generatedFieldId = 0;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

const iconPaths = {
  back: "M15 18l-6-6 6-6",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",
  box: "M21 8l-9-5-9 5v8l9 5 9-5V8ZM3.3 8.2 12 13l8.7-4.8M12 22V13",
  calendar: "M8 2v4m8-4v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z",
  cart: "M3 3h2l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.4L22 8H6M10 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
  check: "m5 12 4 4L19 6",
  chevron: "m9 18 6-6-6-6",
  close: "m18 6-12 12M6 6l12 12",
  home: "m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1V10Z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  plus: "M12 5v14M5 12h14",
  refresh: "M20 7v5h-5M4 17v-5h5m-4-3a8 8 0 0 1 13.3-2.3L20 12M4 12l1.7 5.3A8 8 0 0 0 19 15",
  search: "m20 20-4.5-4.5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z",
  settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 2.9-.2-.1a1.7 1.7 0 0 0-1.9.1l-.2.1h-3.4l-.1-.2a1.7 1.7 0 0 0-1.6-1l-.3.1-2.9-1.7.1-.3a1.7 1.7 0 0 0-.7-1.7l-.2-.1v-3.4l.2-.1a1.7 1.7 0 0 0 .7-1.7l-.1-.3 2.9-1.7.3.1a1.7 1.7 0 0 0 1.6-1l.1-.2h3.4l.2.1a1.7 1.7 0 0 0 1.9.1l.2-.1 1.7 2.9-.1.1a1.7 1.7 0 0 0-.3 1.9l.1.2v3.4l-.2.1Z"
};

export function createIcon(name, { label, size = 20 } = {}) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  if (label) svg.setAttribute("role", "img"), svg.setAttribute("aria-label", label);
  else svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", iconPaths[name] ?? iconPaths.box);
  svg.append(path);
  return svg;
}

export function createCard({ title, description, className = "" } = {}) {
  const card = element("section", `ui-card ${className}`.trim());
  if (title) card.append(element("h2", "ui-card__title", title));
  if (description) card.append(element("p", "ui-card__description", description));
  return card;
}

export function createButton({ label, variant = "secondary", type = "button", disabled = false, loading = false, onClick } = {}) {
  const button = element("button", `ui-button ui-button--${variant}`, label ?? "");
  button.type = type;
  button.disabled = Boolean(disabled || loading);
  if (loading) {
    button.setAttribute("aria-busy", "true");
    button.prepend(createIcon("refresh", { size: 18 }));
  }
  if (typeof onClick === "function") button.addEventListener("click", onClick);
  return button;
}

export function createIconButton({ icon = "more", label, onClick, disabled = false } = {}) {
  const button = element("button", "ui-icon-button");
  button.type = "button";
  button.setAttribute("aria-label", label ?? icon);
  button.disabled = Boolean(disabled);
  button.append(createIcon(icon));
  if (typeof onClick === "function") button.addEventListener("click", onClick);
  return button;
}

export function createFloatingActionButton({ label = "Tambah item", onClick, disabled = false } = {}) {
  const button = element("button", "ui-fab");
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.disabled = Boolean(disabled);
  button.append(createIcon("plus", { size: 24 }));
  if (typeof onClick === "function") button.addEventListener("click", onClick);
  return button;
}

export function createBadge(label, tone = "neutral") {
  if (label && typeof label === "object") ({ label, tone = "neutral" } = label);
  return element("span", `ui-badge ui-badge--${tone}`, label ?? "");
}

export function createField({ id, label, name, type = "text", required = false, autocomplete, placeholder, value, help, error, disabled = false } = {}) {
  const fieldId = id ?? `stockmate-field-${++generatedFieldId}`;
  const wrapper = element("label", "ui-field");
  const caption = element("span", "ui-field__label", label ?? "");
  if (required) caption.append(element("span", "ui-field__required", " *"));
  wrapper.append(caption);
  const input = element("input", `ui-input${error ? " is-invalid" : ""}`);
  input.name = name ?? "";
  input.type = type;
  input.required = Boolean(required);
  input.disabled = Boolean(disabled);
  if (autocomplete) input.autocomplete = autocomplete;
  if (placeholder) input.placeholder = placeholder;
  if (value !== undefined) input.value = String(value);
  const describedBy = [];
  if (help) describedBy.push(`${input.name || "field"}-help`);
  if (error) describedBy.push(`${input.name || "field"}-error`);
  if (describedBy.length) input.setAttribute("aria-describedby", describedBy.join(" "));
  wrapper.append(input);
  if (help) {
    const helpNode = element("span", "ui-field__help", help);
    helpNode.id = `${fieldId}-help`;
    wrapper.append(helpNode);
  }
  if (error) {
    const errorNode = element("span", "ui-field__error", error);
    errorNode.id = `${fieldId}-error`;
    wrapper.append(errorNode);
    input.setAttribute("aria-invalid", "true");
  }
  return { element: wrapper, input };
}

export function createSearchBar({ placeholder = "Cari item", value = "", onInput, onClear } = {}) {
  const wrapper = element("div", "ui-search");
  wrapper.append(createIcon("search"));
  const input = element("input", "ui-search__input");
  input.type = "search";
  input.placeholder = placeholder;
  input.value = value;
  input.setAttribute("aria-label", placeholder);
  if (typeof onInput === "function") input.addEventListener("input", (event) => onInput(event.currentTarget.value));
  wrapper.append(input);
  if (typeof onClear === "function") {
    const clear = createIconButton({ icon: "close", label: "Hapus pencarian", onClick: () => { input.value = ""; onClear(); input.focus(); } });
    wrapper.append(clear);
  }
  return { element: wrapper, input };
}

export function createSelectField({ id, label, name, options = [], value, placeholder, required = false, disabled = false, help, error } = {}) {
  const fieldId = id ?? `stockmate-select-${++generatedFieldId}`;
  const wrapper = element("label", "ui-field");
  const caption = element("span", "ui-field__label", label ?? "");
  if (required) caption.append(element("span", "ui-field__required", " *"));
  wrapper.append(caption);
  const select = element("select", `ui-input${error ? " is-invalid" : ""}`);
  select.id = fieldId;
  select.name = name ?? "";
  select.required = Boolean(required);
  select.disabled = Boolean(disabled);
  const describedBy = [];
  if (help) describedBy.push(`${fieldId}-help`);
  if (error) describedBy.push(`${fieldId}-error`);
  if (describedBy.length) select.setAttribute("aria-describedby", describedBy.join(" "));
  if (error) select.setAttribute("aria-invalid", "true");
  if (placeholder) {
    const prompt = element("option", "", placeholder);
    prompt.value = "";
    prompt.disabled = Boolean(required);
    prompt.selected = value === undefined || value === "";
    select.append(prompt);
  }
  for (const option of options) {
    const item = element("option", "", option.label ?? option.value);
    item.value = option.value ?? "";
    item.selected = item.value === value;
    select.append(item);
  }
  wrapper.append(select);
  if (help) {
    const helpNode = element("span", "ui-field__help", help);
    helpNode.id = `${fieldId}-help`;
    wrapper.append(helpNode);
  }
  if (error) {
    const errorNode = element("span", "ui-field__error", error);
    errorNode.id = `${fieldId}-error`;
    wrapper.append(errorNode);
  }
  return { element: wrapper, select };
}

export function createListItem({ title, description, leading, trailing, onClick, selected = false } = {}) {
  const row = element(onClick ? "button" : "div", `ui-list-item${selected ? " is-selected" : ""}`);
  if (onClick) {
    row.type = "button";
    row.addEventListener("click", onClick);
  }
  if (leading) row.append(leading);
  const content = element("span", "ui-list-item__content");
  content.append(element("span", "ui-list-item__title", title ?? ""));
  if (description) content.append(element("span", "ui-list-item__description", description));
  row.append(content);
  if (trailing) row.append(trailing);
  else if (onClick) row.append(createIcon("chevron"));
  return row;
}

export function createInventoryCard({ label, value, icon = "box", tone = "neutral" } = {}) {
  const card = element("article", `ui-stat-card ui-stat-card--${tone}`);
  const heading = element("div", "ui-stat-card__heading");
  heading.append(createIcon(icon), element("span", "", label ?? ""));
  card.append(heading, element("strong", "ui-stat-card__value", value ?? "—"));
  return card;
}

export function createSegmentedTabs({ items = [], active, onChange, label = "Filter" } = {}) {
  const group = element("div", "ui-segmented");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", label);
  for (const item of items) {
    const button = element("button", `ui-segmented__item${item.value === active ? " is-active" : ""}`, item.label);
    button.type = "button";
    button.setAttribute("aria-pressed", String(item.value === active));
    button.addEventListener("click", () => onChange?.(item.value));
    group.append(button);
  }
  return group;
}

export function createBottomNavigation({ items = [], active, onChange } = {}) {
  const nav = element("nav", "ui-bottom-nav");
  nav.setAttribute("aria-label", "Navigasi utama");
  for (const item of items) {
    const button = element("button", `ui-bottom-nav__item${item.id === active ? " is-active" : ""}`);
    button.type = "button";
    button.setAttribute("aria-current", item.id === active ? "page" : "false");
    button.append(createIcon(item.icon ?? "box", { size: 20 }), element("span", "", item.label));
    button.addEventListener("click", () => onChange?.(item.id));
    nav.append(button);
  }
  return nav;
}

export function createAppHeader({ title, leadingAction, trailingAction } = {}) {
  const header = element("header", "ui-app-header");
  if (leadingAction) header.append(createIconButton(leadingAction));
  header.append(element("h1", "ui-app-header__title", title ?? "StockMate"));
  if (trailingAction) header.append(createIconButton(trailingAction));
  return header;
}

export function createToast({ message, tone = "success" } = {}) {
  const toast = element("div", `ui-toast ui-toast--${tone}`, message ?? "");
  toast.setAttribute("role", tone === "danger" ? "alert" : "status");
  return toast;
}

export function createEmptyState({ title = "Belum ada item", description, action } = {}) {
  const state = element("section", "ui-empty-state");
  state.append(createIcon("box", { size: 28 }), element("h2", "", title));
  if (description) state.append(element("p", "", description));
  if (action) state.append(action);
  return state;
}

export function createLoadingState(label = "Memuat…") {
  const state = element("div", "ui-loading-state");
  state.setAttribute("role", "status");
  state.setAttribute("aria-live", "polite");
  state.append(element("span", "ui-spinner"), element("span", "", label));
  return state;
}

export function createCheckboxField({ label, checked = false, disabled = false, name, value = "on", onChange } = {}) {
  const wrapper = element("label", "ui-choice");
  const input = element("input", "ui-choice__control");
  input.type = "checkbox";
  input.checked = Boolean(checked);
  input.disabled = Boolean(disabled);
  input.name = name ?? "";
  input.value = value;
  input.addEventListener("change", () => onChange?.(input.checked));
  const copy = element("span", "ui-choice__label", label ?? "");
  wrapper.append(input, copy);
  return { element: wrapper, input };
}

export function createSwitchField({ label, checked = false, disabled = false, name, onChange } = {}) {
  const wrapper = element("label", "ui-switch");
  const input = element("input", "ui-switch__input");
  input.type = "checkbox";
  input.role = "switch";
  input.checked = Boolean(checked);
  input.disabled = Boolean(disabled);
  input.name = name ?? "";
  const track = element("span", "ui-switch__track");
  track.setAttribute("aria-hidden", "true");
  wrapper.append(input, track, element("span", "ui-switch__label", label ?? ""));
  input.addEventListener("change", () => onChange?.(input.checked));
  return { element: wrapper, input };
}

export function createDivider({ label } = {}) {
  const divider = element("div", "ui-divider");
  divider.setAttribute("role", "separator");
  if (label) {
    divider.append(element("span", "ui-divider__label", label));
    divider.setAttribute("aria-label", label);
  }
  return divider;
}

export function createProgress({ label = "Progress", value = 0, max = 100 } = {}) {
  const safeMax = Number.isFinite(Number(max)) && Number(max) > 0 ? Number(max) : 100;
  const safeValue = Number.isFinite(Number(value)) ? Number(value) : 0;
  const boundedValue = Math.min(safeMax, Math.max(0, safeValue));
  const percentage = Math.round((boundedValue / safeMax) * 100);
  const wrapper = element("div", "ui-progress");
  const heading = element("div", "ui-progress__heading");
  heading.append(element("span", "", label), element("span", "", `${percentage}%`));
  const track = element("div", "ui-progress__track");
  track.setAttribute("role", "progressbar");
  track.setAttribute("aria-label", label);
  track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", String(safeMax));
  track.setAttribute("aria-valuenow", String(boundedValue));
  const bar = element("span", "ui-progress__bar");
  bar.style.width = `${percentage}%`;
  track.append(bar);
  wrapper.append(heading, track);
  return wrapper;
}
