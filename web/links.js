export const platforms = { ig: "Instagram", dy: "抖音", local: "本地素材" };
export const materialKinds = ["MV", "视觉短片", "品牌广告", "对镜演唱", "对嘴视频", "现场表演", "教程", "拍摄幕后", "工具资源", "AI 作品", "生活记录"];

export function folderName(value) {
  const name = typeof value === "string" ? value.trim() : "";
  return name && name.length <= 40 && !["全部收藏", "可播放", "星标", "待整理"].includes(name) ? name : "";
}

export function tagName(value) {
  const name = typeof value === "string" ? value.trim().replace(/^#+/, "") : "";
  return name && name.length <= 32 && !/[,，、]/.test(name) ? name : "";
}

export function publicationDate(value) {
  if (typeof value === "number" || typeof value === "string" && /^\d{10,13}$/.test(value)) {
    const timestamp = Number(value);
    if (timestamp < 1000000000 || timestamp > 9999999999999) return "";
    const date = new Date(timestamp < 100000000000 ? timestamp * 1000 : timestamp);
    return Number.isNaN(date.valueOf()) ? "" : date.toISOString();
  }
  if (typeof value !== "string") return "";
  const input = value.trim();
  const day = input.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (!day || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2}))?$/.test(input)) return "";
  const checkedDay = new Date(day);
  if (Number.isNaN(checkedDay.valueOf()) || checkedDay.toISOString().slice(0, 10) !== day) return "";
  if (input === day) return day;
  const date = new Date(input);
  return Number.isNaN(date.valueOf()) ? "" : date.toISOString();
}

export function shareDetails(text, platform) {
  if (platform !== "dy") return { author: "", title: "" };
  const copy = text.match(/【([^】\r\n]{1,90})的作品】\s*([\s\S]*?)(?=https?:\/\/|(?:www\.|v\.)douyin\.com|$)/i);
  return copy ? {
    author: copy[1].trim().replace(/^@+/, "").slice(0, 80),
    title: copy[2].replace(/\s+/g, " ").trim().replace(/\s*这(?:…+|\.{2,})$/, "").slice(0, 120)
  } : { author: "", title: "" };
}

export function platformVideoQueue(items, platform) {
  return items.filter(item => item.platform === platform && (item.details?.mediaType ?? "video") === "video")
    .sort((a, b) => b.created.localeCompare(a.created));
}

export function normalizeDetails(input = {}) {
  const text = (value, max) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const mediaType = ["video", "image", "link"].includes(input.mediaType) ? input.mediaType : "video";
  const kinds = Array.isArray(input.kinds) ? materialKinds.filter(kind => input.kinds.includes(kind)) : [];
  const author = text(input.author, 80).replace(/^@+/, "");
  const caption = text(input.caption, 3500);
  const safeUrl = value => {
    try {
      const url = new URL(text(value, 2200));
      return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
    } catch {
      return "";
    }
  };
  return { mediaType, author, caption, kinds, mediaUrl: safeUrl(input.mediaUrl), coverUrl: safeUrl(input.coverUrl),
    authorUrl: safeUrl(input.authorUrl), authorAvatar: safeUrl(input.authorAvatar),
    authorHandle: text(input.authorHandle, 80).replace(/^@+/, ""), publishedAt: publicationDate(input.publishedAt),
    platformMedia: input.platformMedia === true };
}

export function parseLink(text) {
  const local = text.trim().match(/^clip-local:([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/);
  if (local) return { platform: "local", key: "local:" + local[1], url: local[0] };
  const candidates = text.match(/(?:https?:\/\/|(?:www\.|v\.)(?=(?:instagram|douyin)\.com\b))[^\s<>"，。；！】）]+/gi) ?? [];
  for (const raw of candidates) {
    let url;
    try {
      const clean = raw.replace(/[),.!\]…]+$/, "");
      url = new URL(/^https?:/i.test(clean) ? clean : "https://" + clean);
    } catch {
      continue;
    }
    if (url.username || url.password || url.port) continue;
    const host = url.hostname.toLowerCase();
    if (["instagram.com", "www.instagram.com", "m.instagram.com"].includes(host)) {
      const share = url.pathname.match(/^\/share\/(?:(reels?|p|tv)\/)?([A-Za-z0-9_-]{3,80})\/?$/);
      if (share) {
        const kind = share[1] ? (share[1] === "reels" ? "reel" : share[1]) + "/" : "";
        return { platform: "ig", key: "ig:short:" + share[2], url: "https://www.instagram.com/share/" + kind + share[2] };
      }
      const match = url.pathname.match(/^\/(?:[A-Za-z0-9_.]{1,30}\/)?(reels?|p|tv)\/([A-Za-z0-9_-]{3,80})\/?$/);
      if (match) {
        const kind = match[1] === "reels" ? "reel" : match[1];
        return { platform: "ig", key: "ig:" + match[2], url: "https://www.instagram.com/" + kind + "/" + match[2] + "/" };
      }
    }
    if (["douyin.com", "www.douyin.com", "m.douyin.com", "v.douyin.com", "www.iesdouyin.com"].includes(host)) {
      const video = url.pathname.match(/^\/(?:share\/)?(?:video|note)\/(\d{6,30})\/?$/)?.[1] ??
        (url.pathname === "/" ? url.searchParams.get("modal_id") : null);
      if (video && /^\d{6,30}$/.test(video)) {
        const kind = url.pathname.includes("/note/") ? "note" : "video";
        return { platform: "dy", key: "dy:" + video, url: "https://www.douyin.com/" + kind + "/" + video };
      }
      const code = host === "v.douyin.com" && url.pathname.match(/^\/([A-Za-z0-9_-]{3,80})\/?$/)?.[1];
      if (code) return { platform: "dy", key: "dy:short:" + code, url: "https://v.douyin.com/" + code + "/" };
    }
  }
  return null;
}
