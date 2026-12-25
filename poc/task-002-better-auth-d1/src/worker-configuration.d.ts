declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    ASSETS: Fetcher;
    APP_URL: string;
    BETTER_AUTH_SECRET: string;
  }
}
