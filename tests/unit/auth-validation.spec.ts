import { describe, expect, it } from "vitest";
import { validateLoginInput, validateRegistrationInput } from "../../public/js/auth-validation.js";

describe("authentication form validation", () => {
  it("requires a valid email and password for login", () => {
    expect(validateLoginInput({ email: "", password: "" })).toMatchObject({
      email: "Email wajib diisi.", password: "Kata sandi wajib diisi."
    });
    expect(validateLoginInput({ email: "invalid", password: "secret" }).email).toBe("Masukkan alamat email yang valid.");
    expect(validateLoginInput({ email: "owner@example.com", password: "secret" })).toEqual({});
  });

  it("validates registration name, email, minimum password length and confirmation", () => {
    expect(validateRegistrationInput({
      name: "", email: "invalid", password: "short", confirmPassword: "different"
    })).toMatchObject({
      name: "Nama wajib diisi.",
      email: "Masukkan alamat email yang valid.",
      password: "Kata sandi minimal 8 karakter.",
      confirmPassword: "Konfirmasi kata sandi tidak cocok."
    });
  });

  it("accepts a complete valid registration payload", () => {
    expect(validateRegistrationInput({
      name: "Stock Owner", email: "owner@example.com",
      password: "correct-horse", confirmPassword: "correct-horse"
    })).toEqual({});
  });

  it("limits display name length", () => {
    expect(validateRegistrationInput({
      name: "a".repeat(101), email: "owner@example.com",
      password: "correct-horse", confirmPassword: "correct-horse"
    }).name).toBe("Nama maksimal 100 karakter.");
  });
});
