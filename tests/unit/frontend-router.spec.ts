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

  it("handles unknown routes without throwing", () => {
    expect(resolveRoute("/not-a-real-screen").title).toBe("Halaman Tidak Ditemukan");
  });
});
