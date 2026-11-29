import app from "./dist/server/index.js";

const sessionLifetime = 30 * 24 * 60 * 60;
const encoder = new TextEncoder();
const cookieName = "__Host-clip-index";

function loginPage(status = 200) {
  const error = status === 401 ? '<p role="alert">口令有误，请重试。</p>' : "";
  return new Response(`<!doctype html><html lang="zh-CN"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="dark"><title>登录片笺</title>
    <style>
      body{margin:0;display:grid;place-items:center;min-height:100svh;background:#101115;color:#f4f4f5;font:16px system-ui}
      main{width:min(22rem,calc(100% - 4rem))}
      h1{font-size:2rem;margin:0 0 1.5rem}
      form{display:grid;gap:.75rem}
      input,button{box-sizing:border-box;width:100%;min-height:48px;padding:.65rem .9rem;font:inherit;border:1px solid #6c6f79;border-radius:10px}
      button{background:#f4f4f5;color:#101115;font-weight:650;cursor:pointer}
      [role=alert]{color:#ffb6ad}
    </style></head>
    <body><main><h1>片笺</h1><form action="/login" method="post">
    <label for="password">访问口令</label>
    <input id="password" name="password" type="password" autocomplete="current-password" maxlength="128" required>
    ${error}<button type="submit">打开收藏库</button>
    </form></main></body></html>`, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
    }
  });
}

async function sessionKey(password) {
  return crypto.subtle.importKey("raw", encoder.encode(password), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function verifySession(request, key) {
  const cookie = request.headers.get("Cookie")?.split(";").map(value => value.trim())
    .find(value => value.startsWith(cookieName + "="));
  const match = cookie?.slice(cookieName.length + 1).match(/^(\d{10})\.([a-f0-9]{64})$/);
  if (!match || Number(match[1]) <= Math.floor(Date.now() / 1000)) return false;
  const signature = Uint8Array.fromHex(match[2]);
  return crypto.subtle.verify("HMAC", key, signature, encoder.encode("session:" + match[1]));
}

async function authenticate(request, key, origin, password) {
  const type = request.headers.get("Content-Type");
  const length = Number(request.headers.get("Content-Length"));
  if (request.headers.get("Origin") !== origin || !type?.startsWith("application/x-www-form-urlencoded")) {
    return new Response("请求来源无效。", { status: 403 });
  }
  if (length <= 0 || length > 2048) return new Response("请求格式无效。", { status: 400 });
  const provided = (await request.formData()).get("password");
  const expected = await crypto.subtle.sign("HMAC", key, encoder.encode("password:" + password));
  if (typeof provided !== "string" || provided.length > 128 ||
    !(await crypto.subtle.verify("HMAC", key, expected, encoder.encode("password:" + provided)))) {
    return loginPage(401);
  }
  const expiration = String(Math.floor(Date.now() / 1000) + sessionLifetime);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode("session:" + expiration));
  const cookie = cookieName + "=" + expiration + "." + new Uint8Array(signature).toHex();
  return new Response(null, { status: 303, headers: {
    Location: "/", "Cache-Control": "private, no-store",
    "Set-Cookie": cookie + "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" + sessionLifetime
  } });
}

export default {
  async fetch(request, env) {
    if (!env.SITE_PASSWORD || env.SITE_PASSWORD.length < 24) {
      return new Response("站点正在配置中。", { status: 503 });
    }
    const url = new URL(request.url);
    const key = await sessionKey(env.SITE_PASSWORD);
    if (url.pathname === "/login" && request.method === "POST") {
      return authenticate(request, key, url.origin, env.SITE_PASSWORD);
    }
    if (!(await verifySession(request, key))) {
      if (url.pathname.startsWith("/api/")) return Response.json({ error: "请先登录。" }, {
        status: 401, headers: { "Cache-Control": "private, no-store" }
      });
      return loginPage();
    }

    const authenticatedRequest = new Request(request);
    authenticatedRequest.headers.set("oai-authenticated-user-id", "cloudflare-owner");
    return app.fetch(authenticatedRequest, env);
  }
};
