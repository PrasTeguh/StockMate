import { betterAuth } from "better-auth";

export interface StockMateAuthSchemaEnv {
  DB: D1Database;
  APP_URL: string;
  BETTER_AUTH_SECRET: string;
}

/**
 * The database-schema baseline mirrors the accepted TASK-002 Better Auth POC:
 * email/password authentication, mandatory email verification, and session
 * revocation after password reset. Delivery callbacks are supplied by the
 * eventual Worker integration and are intentionally outside this schema file.
 */
export function createStockMateAuthSchemaConfig(env: StockMateAuthSchemaEnv) {
  return betterAuth({
    appName: "StockMate",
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
    },
    emailVerification: {
      sendOnSignUp: true,
    },
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"],
      },
    },
  });
}
