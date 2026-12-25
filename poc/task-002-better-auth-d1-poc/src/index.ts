import { createAuth, type PocEnv } from "./auth";

interface Env extends PocEnv {
  ASSETS: Fetcher;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname === "/api" || pathname.startsWith("/api/")) {
      if (pathname === "/api/auth" || pathname.startsWith("/api/auth/")) {
        const auth = createAuth(env, ctx);
        return auth.handler(request);
      }
      return Response.json({ error: "NOT_FOUND" }, { status: 404 });
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
