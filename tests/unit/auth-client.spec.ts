import { describe, expect, it, vi } from "vitest";
import { signInWithEmail, signUpWithEmail, AuthApiError } from "../../public/js/auth-client.js";

describe("authentication API client", () => {
  it("sends email login to the same-origin Better Auth endpoint with cookies", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ user: { id: "u-1" } }), {
      status: 200, headers: { "Content-Type": "application/json" }
    }));
    await signInWithEmail({ email: " user@example.com ", password: "secret-value" }, fetchMock);
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/sign-in/email", expect.objectContaining({
      method: "POST", credentials: "include",
      headers: expect.objectContaining({ "Content-Type": "application/json" }),
      body: JSON.stringify({ email: "user@example.com", password: "secret-value" })
    }));
  });

  it("never submits registration confirmation as an account field", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ user: { id: "u-1" } }), {
      status: 200, headers: { "Content-Type": "application/json" }
    }));
    await signUpWithEmail({ name: "Stock Owner", email: " owner@example.com ", password: "secret-value" }, fetchMock);
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/sign-up/email", expect.objectContaining({
      body: JSON.stringify({ name: "Stock Owner", email: "owner@example.com", password: "secret-value" })
    }));
  });

  it("maps HTTP errors to a safe typed error", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      code: "INVALID_EMAIL_OR_PASSWORD", message: "Email atau kata sandi salah."
    }), { status: 401, headers: { "Content-Type": "application/json" } }));
    await expect(signInWithEmail({ email: "a@example.com", password: "wrong" }, fetchMock))
      .rejects.toMatchObject({ name: "AuthApiError", status: 401, code: "INVALID_EMAIL_OR_PASSWORD" });
  });

  it("does not expose raw server error text", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      code: "UNKNOWN_FAILURE", message: "internal stack trace and database details"
    }), { status: 400, headers: { "Content-Type": "application/json" } }));
    await expect(signInWithEmail({ email: "a@example.com", password: "secret" }, fetchMock))
      .rejects.toMatchObject({ message: "Permintaan tidak dapat diproses. Periksa data Anda lalu coba lagi." });
  });

  it("maps network failures without leaking request details", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("network internals"));
    await expect(signInWithEmail({ email: "a@example.com", password: "secret" }, fetchMock))
      .rejects.toBeInstanceOf(AuthApiError);
  });

  it("rejects a successful but non-JSON response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("ok", { status: 200 }));
    await expect(signInWithEmail({ email: "a@example.com", password: "secret" }, fetchMock))
      .rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });
});
