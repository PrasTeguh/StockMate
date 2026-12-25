import { betterAuth } from "better-auth";

export interface PocEnv {
  DB: D1Database;
  APP_URL: string;
  BETTER_AUTH_SECRET: string;
}

export function createAuth(env: PocEnv, ctx: ExecutionContext) {
  const enqueuePocEmail = (kind: string, email: string, url: string) => {
    // Test-only outbox. Never use this table or expose these URLs in a real environment.
    ctx.waitUntil(
      env.DB.prepare(
        "INSERT INTO poc_email_outbox (kind, email, url) VALUES (?, ?, ?)",
      )
        .bind(kind, email, url)
        .run(),
    );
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
        enqueuePocEmail("reset", user.email, url);
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendVerificationEmail: async ({ user, url }) => {
        enqueuePocEmail("verify", user.email, url);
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
