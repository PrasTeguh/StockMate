import { beforeAll, describe, expect, it } from "vitest";
import { env } from "cloudflare:workers";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { getMigrations } from "better-auth/db/migration";
import worker from "../src/index";
import { createAuth } from "../src/auth";

const origin = env.APP_URL;
const password = "StockMate-Poc-Password-2026!";

async function dispatch(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string;
    origin?: string;
    redirect?: RequestRedirect;
  } = {},
) {
  const ctx = createExecutionContext();
  const headers = new Headers();
  if (options.body !== undefined) headers.set("content-type", "application/json");
  if (options.origin !== undefined) headers.set("origin", options.origin);
  else headers.set("origin", origin);
  if (options.cookie) headers.set("cookie", options.cookie);

  const response = await worker.fetch(
    new Request(new URL(path, origin), {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      redirect: options.redirect,
    }),
    env,
    ctx,
  );
  await waitOnExecutionContext(ctx);
  return response;
}

function cookieFrom(response: Response): string {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] };
  const setCookies = headers.getSetCookie?.() ?? [response.headers.get("set-cookie") ?? ""];
  return setCookies
    .map((value) => value.split(";")[0])
    .filter(Boolean)
    .join("; ");
}

async function latestOutbox(kind: string, email: string) {
  return env.DB.prepare(
    "SELECT url FROM poc_email_outbox WHERE kind = ? AND email = ? ORDER BY id DESC LIMIT 1",
  )
    .bind(kind, email)
    .first<{ url: string }>();
}

async function waitForOutbox(kind: string, email: string) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const row = await latestOutbox(kind, email);
    if (row) return row;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  return null;
}

beforeAll(async () => {
  const auth = createAuth(env, createExecutionContext());
  const { runMigrations } = await getMigrations(auth.options);
  await runMigrations();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS poc_email_outbox (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, email TEXT NOT NULL, url TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)").run();
});

describe("Better Auth + local Cloudflare D1", () => {
  it("registers, verifies email, signs in, reads a session, and revokes it on logout", async () => {
    const email = "signup-" + crypto.randomUUID() + "@example.test";
    const signUp = await dispatch("/api/auth/sign-up/email", {
      method: "POST",
      body: { name: "StockMate POC", email, password },
    });
    expect(signUp.status).toBeLessThan(500);

    const verification = await latestOutbox("verify", email);
    expect(verification?.url).toBeTruthy();
    const verifyUrl = new URL(verification!.url);
    const verify = await dispatch(verifyUrl.pathname + verifyUrl.search, {
      method: "GET",
      redirect: "manual",
    });
    expect([200, 302, 303]).toContain(verify.status);

    const signIn = await dispatch("/api/auth/sign-in/email", {
      method: "POST",
      body: { email, password },
    });
    expect(signIn.status).toBe(200);
    const cookie = cookieFrom(signIn);
    expect(cookie).toContain("=");

    const session = await dispatch("/api/auth/get-session", { cookie });
    expect(session.status).toBe(200);
    expect(await session.json()).toMatchObject({
      user: { email },
    });

    const signOut = await dispatch("/api/auth/sign-out", {
      method: "POST",
      cookie,
      body: {},
    });
    expect(signOut.status).toBe(200);
    const afterLogout = await dispatch("/api/auth/get-session", { cookie });
    expect(await afterLogout.json()).toBeNull();
  });

  it("rejects an untrusted Origin on a cookie-authenticated mutation", async () => {
    const email = "csrf-" + crypto.randomUUID() + "@example.test";
    const response = await dispatch("/api/auth/sign-up/email", {
      method: "POST",
      origin: "https://attacker.invalid",
      body: { name: "CSRF probe", email, password },
    });
    expect(response.status).toBeGreaterThanOrEqual(400);

    const user = await env.DB.prepare("SELECT id FROM user WHERE email = ?")
      .bind(email)
      .first();
    expect(user).toBeNull();
  });

  it("documents D1 password-reset partial failure: old password remains, prior session may already be revoked", async () => {
    const email = "reset-" + crypto.randomUUID() + "@example.test";
    const signUp = await dispatch("/api/auth/sign-up/email", {
      method: "POST",
      body: { name: "Reset probe", email, password },
    });
    expect(signUp.status).toBeLessThan(500);

    const verification = await latestOutbox("verify", email);
    expect(verification?.url).toBeTruthy();
    const verifyUrl = new URL(verification!.url);
    await dispatch(verifyUrl.pathname + verifyUrl.search, { redirect: "manual" });
    const verifiedUser = await env.DB.prepare("SELECT id, emailVerified FROM user WHERE email = ?")
      .bind(email)
      .first<{ id: string; emailVerified: number }>();
    expect(verifiedUser?.emailVerified).toBe(1);
    const credentialAccount = await env.DB.prepare("SELECT id FROM account WHERE userId = ? AND providerId = 'credential'")
      .bind(verifiedUser!.id)
      .first();
    expect(credentialAccount).toBeTruthy();

    const signIn = await dispatch("/api/auth/sign-in/email", {
      method: "POST",
      body: { email, password },
    });
    expect(signIn.status).toBe(200);
    const oldCookie = cookieFrom(signIn);

    let capturedResetUrl: string | null = null;
    const resetContext = createExecutionContext();
    const resetAuth = createAuth(env, resetContext, {
      onResetUrl: (targetEmail, url) => {
        console.info("POC reset hook called", targetEmail === email);
        if (targetEmail === email) capturedResetUrl = url;
      },
    });
    const resetRequest = await resetAuth.handler(
      new Request(new URL("/api/auth/request-password-reset", origin), {
        method: "POST",
        headers: {
          origin,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          email,
          redirectTo: origin + "/reset-password",
        }),
      }),
    );
    expect(resetRequest.status).toBe(200);
    console.info("POC reset response", await resetRequest.clone().text());
    const resetRows = await env.DB.prepare("SELECT identifier, value FROM verification WHERE identifier LIKE ?")
      .bind("%" + email + "%")
      .all();
    console.info("POC reset verification rows", resetRows.results);
    await waitOnExecutionContext(resetContext);
    for (let attempt = 0; attempt < 20 && !capturedResetUrl; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    expect(capturedResetUrl).toBeTruthy();
    const resetUrl = new URL(capturedResetUrl!);
    const token = resetUrl.searchParams.get("token");
    expect(token).toBeTruthy();

    await env.DB.prepare("CREATE TRIGGER IF NOT EXISTS poc_fail_credential_password_update BEFORE UPDATE OF password ON account WHEN NEW.providerId = 'credential' BEGIN SELECT RAISE(ABORT, 'POC simulated password persistence failure'); END").run();

    const failedReset = await dispatch("/api/auth/reset-password", {
      method: "POST",
      body: { newPassword: "StockMate-New-Poc-Password-2026!", token },
    });
    await env.DB.prepare("DROP TRIGGER IF EXISTS poc_fail_credential_password_update").run();
    expect(failedReset.status).toBeGreaterThanOrEqual(400);

    const oldSessionAfterFailure = await dispatch("/api/auth/get-session", {
      cookie: oldCookie,
    });
    expect(await oldSessionAfterFailure.json()).toBeNull();

    const oldPasswordLogin = await dispatch("/api/auth/sign-in/email", {
      method: "POST",
      body: { email, password },
    });
    expect(oldPasswordLogin.status).toBe(200);

    const replay = await dispatch("/api/auth/reset-password", {
      method: "POST",
      body: { newPassword: "StockMate-New-Poc-Password-2026!", token },
    });
    expect(replay.status).toBeGreaterThanOrEqual(400);
  });
});
