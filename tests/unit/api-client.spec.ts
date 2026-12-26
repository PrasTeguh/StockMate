import { describe, expect, it, vi } from "vitest";
import { apiRequest, ApiError } from "../../public/js/api-client.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json" }
});

describe("authenticated API data access layer", () => {
  it("uses a same-origin versioned endpoint, cookies, and disables caching", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ data: [] }));
    await apiRequest("/items", { fetchImpl: fetchMock });
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/items", expect.objectContaining({
      method: "GET",
      credentials: "include",
      cache: "no-store",
      redirect: "error"
    }));
  });

  it("serializes JSON and forwards an idempotency key for a mutation", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ data: { id: "item-1" } }, 201));
    await apiRequest("/items", {
      method: "POST",
      body: { name: "Beras" },
      idempotencyKey: "operation-123",
      fetchImpl: fetchMock
    });
    const [, options] = fetchMock.mock.calls[0];
    expect(options.body).toBe(JSON.stringify({ name: "Beras" }));
    expect(options.headers.get("Content-Type")).toBe("application/json");
    expect(options.headers.get("Idempotency-Key")).toBe("operation-123");
  });

  it("accepts Headers instances and tuple-array HeadersInit values", async () => {
    const fetchMock = vi.fn().mockImplementation(() => json({ data: [] }));
    const headers = new Headers([["X-Client", "web"]]);
    await apiRequest("/items", { headers, fetchImpl: fetchMock });
    expect(fetchMock.mock.calls[0][1].headers.get("Accept")).toBe("application/json");
    expect(fetchMock.mock.calls[0][1].headers.get("X-Client")).toBe("web");

    await apiRequest("/items", {
      headers: [["X-Trace", "trace-1"]],
      fetchImpl: fetchMock
    });
    expect(fetchMock.mock.calls[1][1].headers.get("X-Trace")).toBe("trace-1");
  });

  it("returns null for successful HEAD responses without a body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    await expect(apiRequest("/items", { method: "HEAD", fetchImpl: fetchMock })).resolves.toBeNull();
  });

  it("returns null for a successful no-content response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    await expect(apiRequest("/items/item-1", { method: "DELETE", fetchImpl: fetchMock })).resolves.toBeNull();
  });

  it("maps unauthorized responses safely and invokes the session callback", async () => {
    const onUnauthorized = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue(json({ error: { code: "SESSION_EXPIRED", message: "private detail" } }, 401));
    await expect(apiRequest("/me", { fetchImpl: fetchMock, onUnauthorized }))
      .rejects.toMatchObject({ name: "ApiError", status: 401, code: "SESSION_EXPIRED", message: "Sesi Anda telah berakhir. Silakan masuk kembali." });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it("does not expose raw server messages and marks only safe GET failures retryable", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ error: { message: "SQL password dump" } }, 503));
    await expect(apiRequest("/items", { fetchImpl: fetchMock }))
      .rejects.toMatchObject({ message: "Layanan sedang bermasalah. Coba lagi nanti.", retryable: true });
    await expect(apiRequest("/items", { method: "POST", body: {}, fetchImpl: fetchMock }))
      .rejects.toMatchObject({ retryable: false });
  });

  it("marks GET network failures retryable but does not automatically retry", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("offline"));
    await expect(apiRequest("/items", { fetchImpl: fetchMock }))
      .rejects.toMatchObject({ code: "NETWORK_ERROR", retryable: true });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("rejects literal, encoded, and mixed-case encoded traversal before making a request", async () => {
    const fetchMock = vi.fn();
    for (const path of [
      "//attacker.example/path",
      "/../private",
      "/%2e%2e/private",
      "/%2E%2E/private",
      "/%252e%252e/private",
      "/%252525252525252e%252525252525252e/private",
      "/%2e./private",
      "/\\private",
      "/%2Fattacker.example/path",
      "/%5cattacker.example/path"
    ]) {
      await expect(apiRequest(path, { fetchImpl: fetchMock })).rejects.toBeInstanceOf(TypeError);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects malformed successful responses", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("not-json", { status: 200 }));
    await expect(apiRequest("/items", { fetchImpl: fetchMock }))
      .rejects.toBeInstanceOf(ApiError);
  });
});
