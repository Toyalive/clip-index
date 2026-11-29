import app from "./dist/server/index.js";

export default {
  async fetch(request, env, context) {
    const identity = await context.access?.getIdentity();
    if (!identity?.email) {
      return new Response("请通过 Cloudflare Access 登录片笺。", {
        status: 403,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "private, no-store"
        }
      });
    }

    const authenticatedRequest = new Request(request);
    authenticatedRequest.headers.set("oai-authenticated-user-id", identity.email.toLowerCase());
    return app.fetch(authenticatedRequest, env);
  }
};
