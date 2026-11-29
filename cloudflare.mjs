import app from "./dist/server/index.js";

const sessionLifetime = 30 * 24 * 60 * 60;
const encoder = new TextEncoder();
const cookieName = "__Host-clip-index";

function loginPage(status = 200) {
  const error = status === 401 ? '<p class="error" role="alert">口令有误，请重新输入。</p>' : "";
  return new Response(`<!doctype html><html lang="zh-CN"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="color-scheme" content="dark"><meta name="theme-color" content="#08080a"><title>登录 · 片笺</title>
    <style>
      *{box-sizing:border-box}
      body{margin:0;display:grid;place-items:center;min-height:100svh;padding:24px;background:#08080a;color:#f5f6f8;font:15px/1.55 "Inter","PingFang SC","Microsoft YaHei UI",system-ui,sans-serif;overflow:hidden}
      body::before{content:"";position:fixed;inset:-20% -10% auto;height:75vh;background:radial-gradient(ellipse at 50% 0%,rgba(237,246,56,.11),transparent 52%),radial-gradient(ellipse at 18% 45%,rgba(86,240,200,.07),transparent 42%);pointer-events:none}
      main{position:relative;width:min(25rem,100%);padding:32px 28px;border-radius:28px;background:rgba(19,20,25,.82);border:1px solid rgba(255,255,255,.1);box-shadow:inset 0 1px 0 rgba(255,255,255,.09),0 28px 80px rgba(0,0,0,.65);backdrop-filter:blur(24px) saturate(140%)}
      .badge{display:inline-flex;align-items:center;gap:10px;margin-bottom:22px}
      .mark{display:grid;place-items:center;width:42px;height:42px;border-radius:14px;background:#edf638;color:#09090b;box-shadow:0 8px 24px rgba(237,246,56,.22)}
      .mark svg{width:22px;height:22px;display:block}
      .title-wrap{display:grid;gap:2px}
      h1{font-size:22px;font-weight:750;letter-spacing:-.04em;margin:0;line-height:1.15}
      .sub{font-size:11px;letter-spacing:.14em;color:#8e93a2;font-weight:600}
      p.desc{margin:0 0 22px;color:#9ea3b2;font-size:14px}
      form{display:grid;gap:14px}
      label{display:grid;gap:8px;font-size:13px;font-weight:600;color:#cfd3de}
      input{width:100%;min-height:48px;padding:10px 16px;font:inherit;color:#f5f6f8;background:rgba(9,10,13,.75);border:1px solid rgba(255,255,255,.12);border-radius:14px;outline:none;transition:border-color .18s,box-shadow .18s}
      input:focus{border-color:#edf638;box-shadow:0 0 0 3px rgba(237,246,56,.16)}
      button{margin-top:4px;width:100%;min-height:50px;padding:0 20px;font:700 15px/1 inherit;border:0;border-radius:999px;background:#edf638;color:#09090b;cursor:pointer;box-shadow:0 10px 28px rgba(237,246,56,.2);transition:transform .18s,background .18s}
      button:hover{background:#f7ff5c;transform:translateY(-1px)}
      button:active{transform:translateY(0)}
      .error{margin:0;padding:10px 14px;border-radius:12px;background:rgba(255,94,108,.12);border:1px solid rgba(255,94,108,.28);color:#ff9ba4;font-size:13px}
    </style></head>
    <body><main>
      <div class="badge">
        <span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 4h14.5A1.5 1.5 0 0 1 20 5.5v2A1.5 1.5 0 0 1 18.5 9H4zm0 7h5.4l5.5 7.5a.94.94 0 0 1-.76 1.5H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="m15.5 12 4.5 3.35-4.5 3.15z" fill="currentColor"/></svg></span>
        <div class="title-wrap"><h1>片笺</h1><span class="sub">CLIP INDEX</span></div>
      </div>
      <p class="desc">请输入站点访问口令以进入私人视频收藏库。</p>
      <form action="/login" method="post">
        <label for="password">访问口令
          <input id="password" name="password" type="password" autocomplete="current-password" placeholder="输入访问口令…" maxlength="128" required autofocus>
        </label>
        ${error}
        <button type="submit">打开收藏库</button>
      </form>
    </main></body></html>`, {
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
