import app from "./dist/server/index.js";

const sessionLifetime = 30 * 24 * 60 * 60;
const encoder = new TextEncoder();
const cookieName = "__Host-clip-index";

function loginPage(status = 200) {
  const error = status === 401 ? '<p class="error" role="alert">口令有误，请重新输入。</p>' : "";
  return new Response(`<!doctype html><html lang="zh-CN"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="color-scheme" content="dark"><meta name="theme-color" content="#0a0f14"><title>登录 · 帧库</title>
    <style>
      *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
      body{margin:0;display:grid;place-items:center;min-height:100svh;padding:24px;background:radial-gradient(ellipse 90% 80% at 14% 10%,#103e47 0%,transparent 55%),radial-gradient(ellipse 75% 75% at 86% 24%,#4c2918 0%,transparent 54%),radial-gradient(ellipse 70% 70% at 50% 96%,#1d172a 0%,transparent 58%),#080c11;color:#fff;font:400 14.5px/1.55 "SF Pro Text","Segoe UI Variable","Segoe UI","PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",system-ui,sans-serif;overflow:hidden;-webkit-font-smoothing:antialiased}
      body::before{content:"";position:fixed;inset:0;background:radial-gradient(circle at 20% 18%,rgba(28,154,164,.32),transparent 42%),radial-gradient(circle at 82% 32%,rgba(218,118,50,.26),transparent 40%),radial-gradient(circle at 46% 88%,rgba(164,72,118,.18),transparent 42%);filter:blur(60px);pointer-events:none}
      main{position:relative;width:min(25rem,100%);padding:34px 28px;border-radius:32px;background:radial-gradient(120% 62% at 96% 0%,rgba(214,126,72,.18),transparent 54%),radial-gradient(110% 72% at 4% 100%,rgba(28,152,162,.18),transparent 56%),rgba(22,30,39,.62);border:1px solid rgba(255,255,255,.17);box-shadow:inset 0 1px 0 rgba(255,255,255,.26),0 1px 2px rgba(0,0,0,.32),0 30px 90px rgba(0,0,0,.64);backdrop-filter:blur(40px) saturate(185%);-webkit-backdrop-filter:blur(40px) saturate(185%)}
      .badge{display:inline-flex;align-items:center;gap:12px;margin-bottom:20px}
      .mark{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;background:linear-gradient(145deg,rgba(255,255,255,.14),rgba(255,255,255,.05));border:1px solid rgba(255,255,255,.2);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 10px 26px rgba(0,0,0,.38)}
      .mark svg{width:24px;height:24px;display:block}
      .title-wrap{display:grid;gap:2px}
      h1{font-size:21px;font-weight:600;letter-spacing:.04em;margin:0;line-height:1.15;text-wrap:balance}
      .sub{font-size:10px;letter-spacing:.22em;color:rgba(255,255,255,.52);font-weight:500}
      p.desc{margin:0 0 22px;color:rgba(255,255,255,.72);font-size:14px;text-wrap:pretty}
      form{display:grid;gap:14px}
      label{display:grid;gap:8px;font-size:13px;font-weight:500;color:rgba(255,255,255,.82)}
      input{width:100%;min-height:48px;padding:10px 18px;font:inherit;color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:999px;outline:none;transition:border-color .18s,background .18s,box-shadow .18s}
      input::placeholder{color:rgba(255,255,255,.48)}
      input:focus{border-color:rgba(255,255,255,.44);background:rgba(255,255,255,.12);box-shadow:0 0 0 4px rgba(255,255,255,.09)}
      button{margin-top:4px;width:100%;min-height:48px;padding:0 20px;font:600 14.5px/1 inherit;letter-spacing:.02em;border:0;border-radius:999px;background:#fff;color:#0a0f14;cursor:pointer;box-shadow:0 1px 2px rgba(0,0,0,.22),0 12px 30px -6px rgba(0,0,0,.48),0 0 24px rgba(255,255,255,.2);transition:transform .16s cubic-bezier(.16,1,.3,1),background .18s}
      @media (hover:hover) and (pointer:fine){button:hover{background:#f0f5f8;transform:translateY(-1px)}}
      button:active{transform:scale(.96)}
      .error{margin:0;padding:10px 14px;border-radius:14px;background:rgba(255,94,108,.18);border:1px solid rgba(255,128,139,.34);color:#ffc2c8;font-size:13px}
    </style></head>
    <body><main>
      <div class="badge">
        <span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M7.6 5.4c0-1.05 1.14-1.7 2.04-1.17l9.7 5.7c.9.53.9 1.81 0 2.34l-9.7 5.7c-.9.53-2.04-.12-2.04-1.17V5.4Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/><path d="M10.4 8.3l6.1 3.7-6.1 3.7V8.3Z" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.2" stroke-linejoin="round"/></svg></span>
        <div class="title-wrap"><h1>帧库</h1><span class="sub">VELA</span></div>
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
