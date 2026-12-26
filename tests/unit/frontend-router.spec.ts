import { describe, expect, it } from "vitest";
import { resolveRoute } from "../../public/js/router.js";

describe("frontend route foundation", () => {
  it("resolves the application entry route", () => {
    expect(resolveRoute("/").title).toBe("StockMate");
  });

  it("provides explicit auth route placeholders", () => {
    expect(resolveRoute("/login").title).toBe("Login");
    expect(resolveRoute("/register").title).toBe("Registration");
  });

  it("resolves inventory list and item detail routes", () => {
    expect(resolveRoute("/inventory").title).toBe("Inventaris Saya");
    expect(resolveRoute("/inventory/item-123").title).toBe("Detail Barang");
  });

  it("handles unknown routes without throwing", () => {
    expect(resolveRoute("/not-a-real-screen").title).toBe("Halaman Tidak Ditemukan");
  });
});
