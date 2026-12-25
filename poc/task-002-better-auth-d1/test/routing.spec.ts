import { describe, expect, it } from "vitest";
import { env } from "cloudflare:workers";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import worker from "../src/index";

async function fetchLocal(path: string) {
  const ctx = createExecutionContext();
  const response = await worker.fetch(
    new Request(new URL(path, env.APP_URL)),
    env,
    ctx,
  );
  await waitOnExecutionContext(ctx);
  return response;
}

describe("Worker API and static asset fallback", () => {
  it("returns JSON 404 for unknown API paths", async () => {
    const response = await fetchLocal("/api/not-a-route");
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ error: "NOT_FOUND" });
  });

  it("serves the SPA shell for a frontend deep link", async () => {
    const response = await fetchLocal("/inventory/expiry");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(await response.text()).toContain("StockMate TASK-002 POC");
  });
});
