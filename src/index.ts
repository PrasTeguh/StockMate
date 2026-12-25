export default {
  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/api" || pathname.startsWith("/api/")) {
      return Response.json(
        { error: { code: "NOT_FOUND", message: "API route not implemented." } },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    return new Response("Not Found", { status: 404 });
  }
};
