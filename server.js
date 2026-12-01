import { folderName, normalizeDetails, parseLink, tagName } from "./web/links.js";
import { resolvePublicMedia, servePublicAsset } from "./public-media.js";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const itemColumns = "id, url, platform, title, folder, tags, note, starred, created, details";
const itemView = row => ({ ...row, tags: JSON.parse(row.tags), starred: Boolean(row.starred), details: normalizeDetails(JSON.parse(row.details)) });
const json = (data, status = 200) => Response.json(data, { status, headers: privateHeaders });
const fail = (error, status = 400) => json({ error }, status);

async function readBody(request) {
  const content = await request.text();
  if (content.length > 16000) return null;
  const data = JSON.parse(content);
  return data && typeof data === "object" && !Array.isArray(data) ? data : null;
}

async function resolveViaProxy(link, env) {
  const endpoint = typeof env?.RESOLVE_PROXY_URL === "string" ? env.RESOLVE_PROXY_URL.trim() : "";
  if (!endpoint) return null;
  try {
    const base = new URL(endpoint);
    if (base.protocol !== "https:") return null;
    const target = base.pathname.endsWith("/api/resolve") ? base.href : base.origin + base.pathname.replace(/\/+$/, "") + "/api/resolve";
    const headers = { "Content-Type": "application/json" };
    if (env.RESOLVE_PROXY_TOKEN) headers["X-Proxy-Token"] = env.RESOLVE_PROXY_TOKEN;
    const response = await fetch(target, {
      method: "POST",
      headers,
      body: JSON.stringify({ url: link.url }),
      signal: AbortSignal.timeout(9500)
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

async function resolveShortLink(link, env) {
  if (!link.key.includes(":short:")) return link;
  const timeout = AbortSignal.timeout(1600);
  let url = link.url;
  try {
    for (let hop = 0; hop < 3; hop++) {
      const response = await fetch(url, { redirect: "manual", signal: timeout });
      if (!(response.status >= 300 && response.status < 400)) break;
      const location = response.headers.get("Location");
      if (!location) break;
      const redirected = new URL(location, url);
      const next = parseLink(redirected.href) ||
        (redirected.pathname.startsWith("/accounts/login") ? parseLink(new URL(redirected.searchParams.get("next") || "", redirected).href) : null);
      if (!next || next.platform !== link.platform) break;
      if (!next.key.includes(":short:")) return next;
      url = next.url;
    }
  } catch {
    // Save the share link even when the platform cannot be reached.
  }
  if (link.platform === "ig" && env?.RESOLVE_PROXY_URL) {
    const proxied = await resolveViaProxy(link, env);
    const resolved = proxied?.url ? parseLink(proxied.url) : null;
    if (resolved && resolved.platform === link.platform && !resolved.key.includes(":short:")) return resolved;
  }
  return link;
}

async function list(db, owner) {
  const [items, folders] = await Promise.all([
    db.prepare("SELECT " + itemColumns + " FROM items WHERE owner = ? ORDER BY created DESC").bind(owner).all(),
    db.prepare("SELECT id, name FROM folders WHERE owner = ? ORDER BY rowid").bind(owner).all()
  ]);
  return json({ items: items.results.map(itemView), folders: folders.results });
}

async function createFolder(db, owner, input) {
  const name = folderName(input.name);
  if (!name) return fail("请输入 1–40 字的自定义分类名称。");
  const id = crypto.randomUUID();
  const row = await db.prepare("INSERT INTO folders (id, owner, name) VALUES (?, ?, ?) ON CONFLICT(owner, name) DO NOTHING RETURNING id, name")
    .bind(id, owner, name).first();
  return row ? json({ folder: row }, 201) : fail("这个分类已存在。", 409);
}

async function renameFolder(db, owner, id, input) {
  const name = folderName(input.name);
  if (!name) return fail("请输入 1–40 字的自定义分类名称。");
  try {
    const folder = await db.prepare("UPDATE folders SET name = ? WHERE id = ? AND owner = ? RETURNING id, name")
      .bind(name, id, owner).first();
    return folder ? json({ folder }) : fail("找不到该分类。", 404);
  } catch (error) {
    if (/unique constraint/i.test(error.message)) return fail("这个分类已存在。", 409);
    throw error;
  }
}

async function updateTag(db, owner, input) {
  const tag = tagName(input.tag);
  const replacement = input.replacement === null ? null : tagName(input.replacement);
  if (!tag || replacement === "") return fail("请输入 1–32 字的标签名称。");
  const changed = await db.prepare(`WITH changes(old_tag, replacement, owner_id) AS (SELECT ?, ?, ?)
  UPDATE items SET tags = (
    SELECT json_group_array(name) FROM (
      SELECT CASE WHEN value = old_tag THEN replacement ELSE value END AS name
      FROM json_each(items.tags), changes WHERE value <> old_tag OR replacement IS NOT NULL
      GROUP BY name ORDER BY MIN(CAST(key AS INTEGER))
    )
  ) WHERE owner = (SELECT owner_id FROM changes)
    AND EXISTS (SELECT 1 FROM json_each(items.tags), changes WHERE value = old_tag)
  RETURNING id`).bind(tag, replacement, owner).all();
  return json({ affected: changed.results.length });
}

async function saveItem(db, owner, input, id, env) {
  let link = typeof input.url === "string" && input.url.length <= 5000 && parseLink(input.url);
  if (!link) return fail("请输入有效的 Instagram 或抖音视频链接，或添加本地媒体。");
  const { title, note, tags, folder } = input;
  if (typeof title !== "string" || title.length > 120 || typeof note !== "string" || note.length > 2000 ||
    !Array.isArray(tags) || tags.length > 15 || tags.some(tag => typeof tag !== "string" || tag.length > 32)) {
    return fail("请缩短标题、备注或标签。最多可添加 15 个标签。");
  }
  if (folder && (typeof folder !== "string" ||
    !await db.prepare("SELECT id FROM folders WHERE id = ? AND owner = ?").bind(folder, owner).first())) {
    return fail("请重新选择分类。");
  }
  const current = id && await db.prepare("SELECT url, details FROM items WHERE id = ? AND owner = ?").bind(id, owner).first();
  if (id && !current) return fail("找不到该收藏。", 404);
  if (current?.url !== link.url) link = await resolveShortLink(link, env);
  const details = normalizeDetails(input.details ?? (current ? JSON.parse(current.details) : {}));
  const values = [link.key, link.url, link.platform, title.trim(), folder || null, JSON.stringify([...new Set(tags)]), note.trim(), JSON.stringify(details)];
  let row;
  try {
    row = id
      ? await db.prepare("UPDATE items SET link_key = ?, url = ?, platform = ?, title = ?, folder = ?, tags = ?, note = ?, details = ? WHERE id = ? AND owner = ? RETURNING " + itemColumns).bind(...values, id, owner).first()
      : await db.prepare("INSERT INTO items (link_key, url, platform, title, folder, tags, note, details, id, owner, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(owner, link_key) DO NOTHING RETURNING " + itemColumns)
        .bind(...values, crypto.randomUUID(), owner, new Date().toISOString()).first();
  } catch (error) {
    if (/unique constraint/i.test(error.message)) return fail("这条视频已经收藏过了。", 409);
    throw error;
  }
  if (!row) return id ? fail("找不到该收藏。", 404) : fail("这条视频已经收藏过了。", 409);
  return json({ item: itemView(row) }, id ? 200 : 201);
}

async function api(request, db, pathname, owner, env) {
  if (!owner) return fail("请先登录。", 401);
  if (!db) return fail("收藏库暂时不可用。", 503);
  const method = request.method;
  if (!["GET", "HEAD"].includes(method) && request.headers.get("Origin") !== new URL(request.url).origin) {
    return fail("请求来源无效。", 403);
  }
  const match = pathname.match(/^\/api\/library\/items\/([a-f0-9-]{36})$/i);
  const folderMatch = pathname.match(/^\/api\/library\/folders\/([a-f0-9-]{36})$/i);
  if (pathname === "/api/library" && method === "GET") return list(db, owner);
  if (pathname === "/api/library/media" && ["GET", "HEAD"].includes(method)) {
    const url = new URL(request.url).searchParams.get("url");
    return servePublicAsset(url, { method, range: request.headers.get("Range") })
      .catch(() => fail("平台媒体暂时无法读取。", 502));
  }
  if (match && method === "DELETE") {
    const row = await db.prepare("DELETE FROM items WHERE id = ? AND owner = ? RETURNING id").bind(match[1], owner).first();
    return row ? json({ deleted: row.id }) : fail("找不到该收藏。", 404);
  }
  if (folderMatch && method === "DELETE") {
    const row = await db.prepare("DELETE FROM folders WHERE id = ? AND owner = ? RETURNING id").bind(folderMatch[1], owner).first();
    return row ? json({ deleted: row.id }) : fail("找不到该分类。", 404);
  }
  if (["POST", "PUT", "PATCH"].includes(method)) {
    if (!request.headers.get("Content-Type")?.startsWith("application/json")) return fail("请求格式无效。", 415);
    const data = await readBody(request).catch(() => null);
    if (!data) return fail("请求内容无效。");
    if (pathname === "/api/library/resolve" && method === "POST") {
      const link = typeof data.url === "string" && parseLink(data.url);
      if (!link || link.platform === "local") return fail("请输入 Instagram 或抖音原帖链接。");
      if (link.platform === "ig" && env?.RESOLVE_PROXY_URL) {
        const proxied = await resolveViaProxy(link, env);
        if (proxied && (proxied.video || proxied.cover || proxied.title || proxied.author)) return json(proxied);
      }
      return resolvePublicMedia(link).then(result => json(result))
        .catch(error => fail(error?.message || "暂时无法读取平台公开资料。可以打开原帖或附上媒体文件。", 422));
    }
    if (pathname === "/api/library/folders" && method === "POST") return createFolder(db, owner, data);
    if (folderMatch && method === "PATCH") return renameFolder(db, owner, folderMatch[1], data);
    if (pathname === "/api/library/tags" && method === "PATCH") return updateTag(db, owner, data);
    if (pathname === "/api/library/items" && method === "POST") return saveItem(db, owner, data, undefined, env);
    if (match && method === "PUT") return saveItem(db, owner, data, match[1], env);
    if (match && method === "PATCH") {
      if (typeof data.starred !== "boolean") return fail("星标状态无效。");
      const row = await db.prepare("UPDATE items SET starred = ? WHERE id = ? AND owner = ? RETURNING " + itemColumns)
        .bind(Number(data.starred), match[1], owner).first();
      return row ? json({ item: itemView(row) }) : fail("找不到该收藏。", 404);
    }
  }
  return fail("未找到该功能。", 404);
}

export function createSite(assets) {
  return {
    async fetch(request, env) {
      const { pathname } = new URL(request.url);
      if (pathname.startsWith("/api/")) {
        try {
          return await api(request, env.DB, pathname, request.headers.get("oai-authenticated-user-id"), env);
        } catch (error) {
          console.error("Library request failed", error.name);
          return fail("收藏库暂时不可用，请稍后重试。", 503);
        }
      }
      const asset = assets[pathname === "/" ? "/index.html" : pathname];
      if (!asset || !["GET", "HEAD"].includes(request.method)) return new Response("未找到页面", { status: 404 });
      const [contentType, text, base64] = asset;
      const body = base64 ? Uint8Array.from(atob(base64), char => char.charCodeAt(0)) : text;
      if (contentType.startsWith("video/") && request.headers.has("Range")) {
        const match = request.headers.get("Range").match(/^bytes=(\d*)-(\d*)$/);
        const start = match?.[1] ? Number(match[1]) : Math.max(0, body.length - Number(match?.[2]));
        const end = match?.[1] && match[2] ? Math.min(body.length - 1, Number(match[2])) : body.length - 1;
        if (!match || start > end || !Number.isSafeInteger(start) || !Number.isSafeInteger(end)) {
          return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + body.length } });
        }
        return new Response(request.method === "HEAD" ? null : body.subarray(start, end + 1), {
          status: 206, headers: {
            "Content-Type": contentType, "Accept-Ranges": "bytes", "Content-Length": String(end - start + 1),
            "Content-Range": "bytes " + start + "-" + end + "/" + body.length, "Cache-Control": "public, max-age=86400"
          }
        });
      }
      return new Response(request.method === "HEAD" ? null : body, {
        headers: {
          "Content-Type": contentType,
          "Cache-Control": base64 ? "public, max-age=86400" : "no-cache",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
          "Content-Security-Policy": "default-src 'none'; manifest-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/; worker-src 'self' blob:; style-src 'self'; img-src 'self' blob: data: https:; media-src 'self' blob: data: https:; connect-src 'self' https:; base-uri 'none'; form-action 'self'"
        }
      });
    }
  };
}
