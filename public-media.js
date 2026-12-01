const platformHosts = new Set([
  "instagram.com", "www.instagram.com", "m.instagram.com",
  "douyin.com", "www.douyin.com", "m.douyin.com", "v.douyin.com", "www.iesdouyin.com"
]);
const mediaDomains = ["cdninstagram.com", "fbcdn.net", "douyinvod.com", "douyinpic.com", "byteimg.com",
  "douyinstatic.com", "bytecdn.cn", "pstatp.com", "douyin.com", "iesdouyin.com", "zjcdn.com"];

function safeHttps(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port ? url : null;
  } catch {
    return null;
  }
}

function mediaUrl(value, base) {
  try {
    if (typeof value !== "string" || !value.trim()) return null;
    const url = safeHttps(new URL(value, base));
    if (!url || !mediaDomains.some(domain => url.hostname === domain || url.hostname.endsWith("." + domain))) return null;
    return url;
  } catch {
    return null;
  }
}

async function follow(url, allow, init, observe = () => {}) {
  for (let hop = 0; hop < 5; hop++) {
    if (!allow(url)) throw new Error("未能确认媒体来源。");
    observe(url);
    const response = await fetch(url, { ...init, redirect: "manual" });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get("Location");
    if (!location) break;
    url = safeHttps(new URL(location, url));
    if (!url) break;
  }
  throw new Error("平台链接无法打开。");
}

function decode(value) {
  const named = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
  return value.replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (entity, key) => {
    if (key[0] !== "#") return named[key.toLowerCase()] ?? entity;
    const number = /^#x/i.test(key) ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : entity;
  }).trim();
}

export function advertisedMedia(html, base) {
  const tags = new Map();
  for (const tag of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = Object.fromEntries([...tag[0].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)]
      .map(match => [match[1].toLowerCase(), decode(match[2] ?? match[3] ?? match[4])]));
    const key = (attrs.property || attrs.name || "").toLowerCase();
    if (key && attrs.content && !tags.has(key)) tags.set(key, attrs.content);
  }
  const lookup = (...keys) => keys.map(key => tags.get(key)).find(Boolean) || "";
  const checked = (...keys) => {
    const value = lookup(...keys);
    return value ? mediaUrl(value, base)?.href || "" : "";
  };
  let video = checked("og:video:secure_url", "og:video:url", "og:video", "twitter:player:stream");
  let cover = checked("og:image:secure_url", "og:image:url", "og:image", "twitter:image");
  let structuredTitle = "", structuredCaption = "", author = "", authorAvatar = "", authorUrl = "", authorHandle = "";
  let publishedAt = publicationDate(lookup("article:published_time", "video:release_date", "datepublished", "uploaddate"));
  for (const tag of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(tag[1]);
      const objects = Array.isArray(data) ? data : Array.isArray(data?.["@graph"]) ? data["@graph"] : [data];
      const videoObject = objects.find(entry => [entry?.["@type"]].flat().some(type =>
        ["VideoObject", "SocialMediaPosting", "ImageObject"].includes(type) &&
        (type === "VideoObject" || entry.author || entry.datePublished || entry.uploadDate)));
      if (!videoObject) continue;
      publishedAt ||= publicationDate(videoObject.datePublished) || publicationDate(videoObject.uploadDate);
      if (!structuredTitle && typeof videoObject.name === "string") structuredTitle = videoObject.name.trim();
      if (!structuredCaption && typeof videoObject.description === "string") structuredCaption = videoObject.description.trim();
      const creator = [videoObject.author, videoObject.creator].flat().find(entry =>
        typeof entry?.name === "string" && entry.name.trim());
      if (!author && creator) {
        author = creator.name.trim().slice(0, 80);
        const image = [creator.image].flat()[0];
        authorAvatar = mediaUrl(typeof image === "string" ? image : image?.contentUrl || image?.url, base)?.href || "";
        const profile = safeHttps(creator.url);
        if (profile && (profile.hostname === "www.instagram.com" || profile.hostname === "instagram.com")) {
          const handle = profile.pathname.match(/^\/([a-z0-9_.]+)\/?$/i)?.[1];
          if (handle) {
            authorHandle = handle;
            authorUrl = "https://www.instagram.com/" + handle + "/";
          }
        }
      }
      if (!video && typeof videoObject.contentUrl === "string") video = mediaUrl(videoObject.contentUrl, base)?.href || "";
      const thumb = [videoObject.thumbnailUrl].flat().find(entry => typeof entry === "string");
      if (!cover && thumb) cover = mediaUrl(thumb, base)?.href || "";
    } catch {
      // A page may include invalid structured data.
    }
  }
  return {
    title: (structuredTitle || lookup("og:title", "twitter:title")).slice(0, 120),
    caption: (structuredCaption || lookup("og:description", "twitter:description", "description")).slice(0, 3500),
    ...(author ? { author } : {}), ...(authorAvatar ? { authorAvatar } : {}),
    ...(authorUrl ? { authorUrl, authorHandle } : {}), ...(publishedAt ? { publishedAt } : {}), video, cover
  };
}

function instagramPreview(data) {
  const match = (data.caption || "").match(/(?:^|\s[-–]\s)([a-z0-9_.]{1,30}) on ([A-Z][a-z]+ \d{1,2}, \d{4})\s*:\s*([\s\S]+)/i);
  if (!match) return data;
  const [, authorHandle, day, quote] = match;
  const date = new Date(day + " UTC");
  const publishedAt = Number.isNaN(date.valueOf()) ? "" : date.toISOString().slice(0, 10);
  const caption = quote.trim().replace(/^["“]|["”]\s*\.?$/g, "");
  const name = (data.title || "").match(/^(.+?) on Instagram\b/i)?.[1];
  return { ...data, caption, title: caption.slice(0, 120) || data.title,
    author: data.author || name || authorHandle, authorHandle, authorUrl: "https://www.instagram.com/" + authorHandle + "/",
    publishedAt: data.publishedAt || publishedAt };
}

export function instagramPageMedia(html, base, shortcode) {
  const roots = [];
  for (const script of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\btype\s*=\s*["']application\/json["']/i.test(script[1])) {
      try { roots.push(JSON.parse(script[2])); } catch { /* Ignore malformed page data. */ }
    }
    for (const context of script[2].matchAll(/"contextJSON"\s*:\s*("(?:[^"\\]|\\.)*")/g)) {
      try { roots.push(JSON.parse(JSON.parse(context[1]))); } catch { /* Ignore malformed embeds. */ }
    }
  }
  let result = {};
  let checked = 0;
  while (roots.length && checked++ < 30000) {
    const item = roots.pop();
    if (!item || typeof item !== "object") continue;
    if ((item.code === shortcode || item.shortcode === shortcode) &&
        (item.video_versions || item.video_url || item.image_versions2 || item.display_url || item.caption)) {
      const owner = item.user || item.owner || {};
      const handle = typeof owner.username === "string" && /^[a-z0-9_.]{1,30}$/i.test(owner.username) ? owner.username : "";
      const caption = [item.caption?.text, item.edge_media_to_caption?.edges?.[0]?.node?.text]
        .find(value => typeof value === "string" && value.trim())?.trim() || "";
      const readUrls = candidates => candidates.map(value => mediaUrl(value, base)?.href).find(Boolean) || "";
      const versions = Array.isArray(item.video_versions) ? item.video_versions : [];
      const images = Array.isArray(item.image_versions2?.candidates) ? item.image_versions2.candidates : [];
      const video = readUrls([...versions.map(version => version?.url), item.video_url]);
      const title = typeof item.title === "string" && item.title.trim() ? item.title.trim() : caption;
      const metadata = {
        title: title.slice(0, 120), caption: caption.slice(0, 3500),
        author: (typeof owner.full_name === "string" && owner.full_name.trim() || handle).slice(0, 80),
        authorHandle: handle, authorUrl: handle ? "https://www.instagram.com/" + handle + "/" : "",
        authorAvatar: readUrls([owner.profile_pic_url, owner.profile_image_uri]),
        publishedAt: publicationDate(item.taken_at ?? item.taken_at_timestamp),
        video, cover: readUrls([...images.map(image => image?.url), item.display_url, item.display_uri])
      };
      for (const [key, value] of Object.entries(metadata)) {
        if (value && !result[key]) result[key] = value;
      }
      if (result.video && result.caption && result.authorAvatar && result.publishedAt) return result;
    }
    for (const child of Object.values(item)) if (child && typeof child === "object") roots.push(child);
  }
  return result;
}

async function readPublicResponse(response, contentType) {
  if (!response.ok || !response.headers.get("Content-Type")?.includes(contentType) || !response.body) {
    throw new Error("平台没有返回可读取的公开资料。");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let body = "";
  let bytes = 0;
  try {
    while (bytes < 1500000) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.length;
      body += decoder.decode(part.value, { stream: true });
    }
    return body + decoder.decode();
  } finally {
    reader.cancel().catch(() => {});
  }
}

function douyinItemMedia(item, base) {
  const video = item.video ?? {};
  const approved = (...sources) => {
    for (const source of sources) {
      const values = Array.isArray(source) ? source : source?.url_list ?? source?.urlList ??
        (typeof source === "string" ? [source] : []);
      for (const value of values) {
        if (typeof value !== "string") continue;
        const url = mediaUrl(value, base);
        if (url) return url.href;
      }
    }
    return "";
  };
  const caption = typeof item.desc === "string" ? item.desc.trim() : "";
  const title = [item.item_title, item.preview_title, caption].find(value => typeof value === "string" && value.trim()) || "";
  const author = typeof item.author?.nickname === "string" ? item.author.nickname.trim() : "";
  const handle = item.author?.unique_id ?? item.author?.uniqueId;
  const authorAvatar = approved(item.author?.avatar_thumb, item.author?.avatar_medium, item.author?.avatar_larger);
  const publishedAt = publicationDate(item.create_time ?? item.createTime);
  const profile = item.author?.sec_uid ?? item.author?.secUid;
  const authorUrl = typeof profile === "string" && /^[\w-]{1,160}$/.test(profile) ?
    "https://www.douyin.com/user/" + profile : "";
  return {
    title: title.trim().slice(0, 120), caption: caption.slice(0, 3500), author: author.slice(0, 80),
    ...(authorUrl ? { authorUrl } : {}),
    ...(authorAvatar ? { authorAvatar } : {}),
    ...(publishedAt ? { publishedAt } : {}),
    ...(typeof handle === "string" && handle.trim() ? { authorHandle: handle.trim().slice(0, 80) } : {}),
    video: approved(video.play_addr, video.playAddr),
    cover: approved(video.cover, video.origin_cover, video.originCover, video.dynamic_cover, video.dynamicCover)
  };
}

async function douyinPublicDetail(itemId) {
  const url = new URL("https://api.amemv.com/aweme/v1/aweme/detail/");
  url.search = new URLSearchParams({
    aweme_id: itemId, aid: "6383", device_platform: "web", version_code: "190500", version_name: "19.5.0"
  });
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36"
    },
    // Workers supports manual redirects. readPublicResponse rejects 3xx responses.
    redirect: "manual", signal: AbortSignal.timeout(5000)
  });
  const data = JSON.parse(await readPublicResponse(response, "application/json"));
  const item = data?.aweme_detail;
  if (data?.status_code !== 0 || String(item?.aweme_id ?? "") !== itemId) return {};
  return douyinItemMedia(item, url);
}

export function douyinPageMedia(html, base, itemId) {
  if (!itemId) return {};
  const roots = [];
  for (const script of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    try {
      if (/\bid=["']RENDER_DATA["']/i.test(script[1])) {
        roots.push(JSON.parse(decodeURIComponent(script[2].trim())));
      } else {
        const route = script[2].match(/^\s*window\._ROUTER_DATA\s*=\s*([\s\S]+?)\s*;?\s*$/);
        if (route) roots.push(JSON.parse(route[1]));
      }
    } catch {
      // Public page state can be withheld or encoded differently.
    }
  }
  let seen = 0;
  while (roots.length && seen++ < 15000) {
    const item = roots.pop();
    if (!item || typeof item !== "object") continue;
    if (String(item.aweme_id ?? item.awemeId ?? item.itemId ?? "") === itemId &&
        (item.video || typeof item.desc === "string" || typeof item.author?.nickname === "string")) {
      return douyinItemMedia(item, base);
    }
    Object.values(item).forEach(value => { if (value && typeof value === "object") roots.push(value); });
  }
  return {};
}

export async function resolvePublicMedia(link) {
  const initial = safeHttps(link.url);
  const douyin = link.platform === "dy";
  const instagram = link.platform === "ig";
  let canonical = link;
  let landed = initial;
  let blocked = false;
  const observe = url => {
    landed = url;
    if (url.pathname.startsWith("/accounts/login")) blocked = true;
    const discovered = parseLink(url.href) ||
      (url.pathname.startsWith("/accounts/login") ? parseLink(new URL(url.searchParams.get("next") || "", url).href) : null);
    if (discovered?.platform === link.platform && !discovered.key.includes(":short:")) canonical = discovered;
  };
  const lookup = async (url, timeout, extraHeaders = {}) => {
    const response = await follow(url, target => platformHosts.has(target?.hostname), {
      headers: { Accept: "text/html", ...extraHeaders }, signal: AbortSignal.timeout(timeout)
    }, observe);
    if ([401, 403, 429].includes(response.status)) blocked = true;
    const base = response.url || landed;
    const html = await readPublicResponse(response, "text/html");
    const og = parseLink(String(base)) ? advertisedMedia(html, base) : {};
    const itemId = douyin && canonical.key.match(/^dy:(\d+)$/)?.[1];
    if (instagram) {
      const shortcode = canonical.key.match(/^ig:(?!short:)([A-Za-z0-9_-]+)$/)?.[1];
      return shortcode ? { ...instagramPreview(og), ...instagramPageMedia(html, base, shortcode) } : instagramPreview(og);
    }
    const body = itemId ? douyinPageMedia(html, base, itemId) : {};
    return { ...og, ...body, author: body.author || og.author, video: body.video || og.video, cover: body.cover || og.cover,
      title: body.title || og.title, caption: body.caption || og.caption };
  };
  const directId = douyin && !link.url.includes("/note/") && link.key.match(/^dy:(\d{16,20})$/)?.[1];
  const direct = directId ? await douyinPublicDetail(directId).catch(() => ({})) : {};
  if (direct.video && direct.cover && direct.caption && direct.author) return { ...direct, url: link.url };
  const first = await lookup(initial, douyin ? 6500 : 5500).catch(() => ({}));
  const shortcode = instagram && canonical.key.match(/^ig:(?!short:)([A-Za-z0-9_-]+)$/)?.[1];
  if (instagram) {
    let data = first;
    if (shortcode && !data.video && (!canonical.url.includes("/p/") || !data.cover)) {
      const embed = await lookup(new URL("embed/captioned/", canonical.url), 3500).catch(() => ({}));
      data = { ...data, ...Object.fromEntries(Object.entries(embed).filter(([, value]) => value)) };
    }
    if (!data.video && !data.cover) {
      const crawler = await lookup(canonical.url, 3500, { "User-Agent": "facebookexternalhit/1.1" }).catch(() => ({}));
      data = { ...data, ...Object.fromEntries(Object.entries(crawler).filter(([, value]) => value)) };
    }
    if (blocked && !data.video && !data.cover && !data.title && !data.author) {
      throw new Error("Instagram 拦截了当前云端服务器的公开读取（需登录验证），仍可直接保存链接或手动上传视频。");
    }
    return { ...data, url: canonical.url };
  }
  const itemId = douyin && canonical.key.match(/^dy:(\d+)$/)?.[1];
  let data = { ...first, ...direct };
  if (itemId && (!first.video || !first.cover || !first.caption || !first.author)) {
    const kind = canonical.url.includes("/note/") ? "note" : "video";
    const page = new URL("https://www.iesdouyin.com/share/" + kind + "/" + itemId + "/");
    const detail = directId === itemId ? direct : kind === "video" && /^\d{16,20}$/.test(itemId) ?
      await douyinPublicDetail(itemId).catch(() => ({})) : {};
    const alternate = detail.video && detail.cover && detail.caption && detail.author ? {} :
      await lookup(page, 3500).catch(() => ({}));
    data = Object.fromEntries(Object.keys({ ...alternate, ...first, ...detail })
      .map(key => [key, detail[key] || first[key] || alternate[key]]));
  }
  return { ...data, url: canonical.url };
}

export async function servePublicAsset(url, options = {}) {
  const safe = mediaUrl(url);
  if (!safe) return new Response("不支持此媒体来源。", { status: 400 });
  const abort = new AbortController();
  const init = { method: options.method || "GET", signal: abort.signal, headers: {} };
  if (options.range && /^bytes=\d*-\d*$/.test(options.range)) init.headers.Range = options.range;
  const deadline = setTimeout(() => abort.abort(), 20000);
  const response = await follow(safe, candidate => !!mediaUrl(candidate?.href), init)
    .finally(() => clearTimeout(deadline));
  const type = response.headers.get("Content-Type") || "";
  if (!response.ok || !/^(video\/[^;]+|image\/(?:jpeg|png|webp|gif|avif|bmp))\b/i.test(type)) {
    response.body?.cancel().catch(() => {});
    return new Response("未能读取视频或图片文件。", { status: 422 });
  }
  const headers = new Headers({ "Content-Type": type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
  for (const header of ["Content-Length", "Content-Range", "Accept-Ranges"]) {
    if (response.headers.has(header)) headers.set(header, response.headers.get(header));
  }
  return new Response(response.body, { status: response.status, headers });
}
import { parseLink, publicationDate } from "./web/links.js";

