const STORAGE_KEY = "stockmate-theme";
const VALID_PREFERENCES = new Set(["light", "dark", "system"]);
const THEME_COLORS = Object.freeze({ light: "#F5F6F1", dark: "#101C18" });
let systemMediaQuery;
let systemListenerAttached = false;

function readPreference() {
  try {
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
}

function prefersDark() {
  return Boolean(globalThis.matchMedia?.("(prefers-color-scheme: dark)").matches);
}

export function getThemePreference() {
  return readPreference();
}

export function getPreferredTheme() {
  const preference = readPreference();
  return preference === "system" ? (prefersDark() ? "dark" : "light") : preference;
}

export function applyTheme(theme = "system") {
  const selected = theme === "system" ? (prefersDark() ? "dark" : "light") : theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = selected;
  document.documentElement.style.colorScheme = selected;
  document.querySelector?.('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[selected]);
  return selected;
}

export function setThemePreference(theme) {
  if (!VALID_PREFERENCES.has(theme)) return false;
  try {
    if (theme === "system") globalThis.localStorage?.removeItem(STORAGE_KEY);
    else globalThis.localStorage?.setItem(STORAGE_KEY, theme);
  } catch {
    // Theme still applies for this session when storage is unavailable.
  }
  applyTheme(theme);
  return true;
}

export function watchSystemTheme() {
  if (systemListenerAttached || typeof globalThis.matchMedia !== "function") return;
  systemMediaQuery = globalThis.matchMedia("(prefers-color-scheme: dark)");
  const update = () => {
    if (readPreference() === "system") applyTheme("system");
  };
  if (typeof systemMediaQuery.addEventListener === "function") systemMediaQuery.addEventListener("change", update);
  else systemMediaQuery.addListener?.(update);
  systemListenerAttached = true;
}

export function initTheme() {
  watchSystemTheme();
  return applyTheme(getThemePreference());
}
