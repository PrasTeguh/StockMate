import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyTheme, getPreferredTheme, getThemePreference, setThemePreference } from "../../public/js/theme.js";

function createStorage() {
  const values = new Map();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, String(value)),
    removeItem: (key: string) => values.delete(key)
  };
}

describe("frontend theme foundation", () => {
  let themeColorMeta: { setAttribute: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    vi.stubGlobal("localStorage", createStorage());
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
    themeColorMeta = { setAttribute: vi.fn() };
    vi.stubGlobal("document", {
      documentElement: { dataset: {}, style: {} },
      querySelector: vi.fn((selector: string) => selector === 'meta[name="theme-color"]' ? themeColorMeta : null)
    });
  });

  it("defaults to the system preference and resolves it to light when the OS is light", () => {
    expect(getThemePreference()).toBe("system");
    expect(getPreferredTheme()).toBe("light");
  });

  it("resolves a dark operating-system preference", () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true })));
    expect(getPreferredTheme()).toBe("dark");
  });

  it("persists explicit light and dark preferences", () => {
    expect(setThemePreference("dark")).toBe(true);
    expect(getThemePreference()).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(setThemePreference("light")).toBe(true);
    expect(getPreferredTheme()).toBe("light");
  });

  it("returns to system preference and rejects unsupported values", () => {
    setThemePreference("dark");
    expect(setThemePreference("system")).toBe(true);
    expect(getThemePreference()).toBe("system");
    expect(setThemePreference("auto")).toBe(false);
  });

  it("updates browser theme-color metadata for light and dark themes", () => {
    expect(applyTheme("light")).toBe("light");
    expect(themeColorMeta.setAttribute).toHaveBeenLastCalledWith("content", "#F5F6F1");
    expect(applyTheme("dark")).toBe("dark");
    expect(themeColorMeta.setAttribute).toHaveBeenLastCalledWith("content", "#101C18");
  });

  it("applies system theme and updates browser color-scheme metadata", () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true })));
    expect(applyTheme("system")).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(themeColorMeta.setAttribute).toHaveBeenCalledWith("content", "#101C18");
  });
});
