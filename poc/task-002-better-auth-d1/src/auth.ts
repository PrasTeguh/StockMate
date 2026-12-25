import { betterAuth } from "better-auth";

export interface PocEnv {
  DB: D1Database;
  APP_URL: string;
  BETTER_AUTH_SECRET: string;
}

export function createAuth(
  env: PocEnv,
  ctx: ExecutionContext,
  testHooks?: { onResetUrl?: (email: string, url: string) => void },
) {
  const enqueuePocEmail = async (kind: string, email: string, url: string): Promise<void> => {
    // Test-only outbox. Return a void promise so Better Auth can pass it to waitUntil.
    await env.DB.prepare(
      "INSERT INTO poc_email_outbox (kind, email, url) VALUES (?, ?, ?)",
    )
      .bind(kind, email, url)
      .run();
  };

  return betterAuth({
    appName: "StockMate TASK-002 POC",
    baseURL: env.APP_URL,
    basePath: "/api/auth",
    secret: env.BETTER_AUTH_SECRET,
    database: env.DB,
    trustedOrigins: [env.APP_URL],
    emailAndPassword: {
      enabled: true,
      autoSignIn: false,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        console.info("POC reset callback invoked");
        if (testHooks?.onResetUrl) {
          testHooks.onResetUrl(user.email, url);
          return;
        }
        const write = enqueuePocEmail("reset", user.email, url);
        ctx.waitUntil(write);
        await write;
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendVerificationEmail: async ({ user, url }) => {
        return enqueuePocEmail("verify", user.email, url);
      },
    },
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"],
      },
      backgroundTasks: {
        handler: (promise) => ctx.waitUntil(promise),
      },
    },
  });
}
