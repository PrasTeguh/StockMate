function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createCard({ title, description } = {}) {
  const card = element("section", "ui-card");
  if (title) card.append(element("h2", "", title));
  if (description) card.append(element("p", "text-muted", description));
  return card;
}

export function createButton({ label, variant = "secondary", type = "button", disabled = false, onClick } = {}) {
  const button = element("button", `ui-button${variant === "primary" ? " ui-button--primary" : ""}`, label ?? "");
  button.type = type;
  button.disabled = Boolean(disabled);
  if (typeof onClick === "function") button.addEventListener("click", onClick);
  return button;
}

export function createBadge(label) {
  return element("span", "ui-badge", label ?? "");
}

export function createField({ label, name, type = "text", required = false, autocomplete } = {}) {
  const wrapper = element("label", "ui-field");
  wrapper.append(element("span", "", label ?? ""));
  const input = element("input", "ui-input");
  input.name = name ?? "";
  input.type = type;
  input.required = Boolean(required);
  if (autocomplete) input.autocomplete = autocomplete;
  wrapper.append(input);
  return { element: wrapper, input };
}
