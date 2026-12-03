import { materialKinds, normalizeDetails, parseLink, platformVideoQueue, platforms, shareDetails } from "./links.js";
import { addSessionMedia, downloadBlob, frameBlob, inspectVideo, loadMedia, mediaFor, saveMedia, seekMedia } from "./media.js";
import { createGallery, createLibraryNavigation } from "./motion.jsx";
import { suggestFromText, suggestFromVideo } from "./suggestions.js";
import { collectionLinks, importedMediaType } from "./batch-import.js";

const icons = {
  brand: '<path d="M7.6 5.4c0-1.05 1.14-1.7 2.04-1.17l9.7 5.7c.9.53.9 1.81 0 2.34l-9.7 5.7c-.9.53-2.04-.12-2.04-1.17V5.4Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/><path d="M10.4 8.3l6.1 3.7-6.1 3.7V8.3Z" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.2" stroke-linejoin="round"/>',
  library: '<rect x="3.5" y="4.5" width="7" height="7" rx="2"/><rect x="13.5" y="4.5" width="7" height="7" rx="2"/><rect x="3.5" y="14.5" width="7" height="5" rx="1.8"/><rect x="13.5" y="14.5" width="7" height="5" rx="1.8"/>',
  inbox: '<path d="M4.5 12.5h4.2l1.5 2.4a1 1 0 0 0 .85.47h1.9a1 1 0 0 0 .85-.47l1.5-2.4h4.2"/><path d="M5.7 5.5h12.6a2 2 0 0 1 1.94 1.52l1.26 5.1v4.38a2.5 2.5 0 0 1-2.5 2.5H5a2.5 2.5 0 0 1-2.5-2.5v-4.38l1.26-5.1A2 2 0 0 1 5.7 5.5z"/>',
  star: '<path d="M12 3.6l2.45 4.96a.8.8 0 0 0 .6.44l5.48.8-3.96 3.86a.8.8 0 0 0-.23.71l.93 5.45-4.9-2.58a.8.8 0 0 0-.74 0l-4.9 2.58.93-5.45a.8.8 0 0 0-.23-.71L3.47 9.8l5.48-.8a.8.8 0 0 0 .6-.44z"/>',
  folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.48.66l1.04 1.18a2 2 0 0 0 1.48.66h5.1a2 2 0 0 1 2 2v6.5a2.5 2.5 0 0 1-2.5 2.5H6a2.5 2.5 0 0 1-2.5-2.5z"/>',
  plus: '<path d="M12 5.5v13M5.5 12h13"/>',
  backup: '<rect x="3.5" y="4.5" width="17" height="4.5" rx="1.5"/><path d="M5.5 9v8.5a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V9M10 13.5h4"/>',
  download: '<path d="M12 4.5v10.5m0 0-3.75-3.75M12 15l3.75-3.75M4.5 16.5v1.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-1.5"/>',
  search: '<circle cx="11" cy="11" r="6.75"/><path d="m16.2 16.2 4.05 4.05"/>',
  sort: '<path d="M4.5 7h15M7.5 12h9M10.5 17h3"/>',
  chevron: '<path d="m7 9.5 5 5 5-5"/>',
  ig: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.8"/><circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none"/>',
  dy: '<path d="M14.2 3.8v11.1a3.8 3.8 0 1 1-3.4-3.78"/><path d="M14.2 3.8c.55 2.9 2.65 4.8 5.5 5"/>',
  edit: '<path d="M15.2 5.2a2.1 2.1 0 0 1 3 3L8.8 17.6 4.5 19l1.4-4.3z"/><path d="m13.6 6.8 3 3"/>',
  trash: '<path d="M4.5 7h15M9.5 7V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v2M6.5 7l.9 11.2a2 2 0 0 0 2 1.8h5.2a2 2 0 0 0 2-1.8L17.5 7"/>',
  frame: '<path d="M4.5 9V6.5a2 2 0 0 1 2-2H9m6 0h2.5a2 2 0 0 1 2 2V9m0 6v2.5a2 2 0 0 1-2 2H15m-6 0H6.5a2 2 0 0 1-2-2V15"/><circle cx="12" cy="12" r="2.6"/>',
  close: '<path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"/>',
  external: '<path d="M14.5 4.5h5v5m0-5-8.5 8.5M18.5 13.5v4a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2h4"/>',
  menu: '<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  local: '<rect x="3.5" y="5.5" width="17" height="13" rx="3"/><path fill="currentColor" stroke="none" d="M10.5 9.6c0-.46.5-.75.9-.5l3.9 2.4c.38.23.38.77 0 1l-3.9 2.4c-.4.25-.9-.04-.9-.5z"/>',
  play: '<path fill="currentColor" stroke="none" d="M8.5 6.35c0-.88.96-1.42 1.72-.96l8.6 5.25c.73.44.73 1.48 0 1.92l-8.6 5.25c-.76.46-1.72-.08-1.72-.96z"/>',
  pause: '<rect x="6.5" y="5.5" width="3.8" height="13" rx="1.4" fill="currentColor" stroke="none"/><rect x="13.7" y="5.5" width="3.8" height="13" rx="1.4" fill="currentColor" stroke="none"/>',
  volume: '<path d="M4.5 9.5h3.3l4.7-3.8v12.6l-4.7-3.8H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"/><path d="M15.8 9.2a3.8 3.8 0 0 1 0 5.6M18.2 6.8a7 7 0 0 1 0 10.4"/>',
  muted: '<path d="M4.5 9.5h3.3l4.7-3.8v12.6l-4.7-3.8H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"/><path d="m16 9.5 4.5 5m0-5-4.5 5"/>',
  fullscreen: '<path d="M8.5 4.5H6a1.5 1.5 0 0 0-1.5 1.5v2.5m11-4H18A1.5 1.5 0 0 1 19.5 6v2.5m0 7V18a1.5 1.5 0 0 1-1.5 1.5h-2.5m-7 0H6A1.5 1.5 0 0 1 4.5 18v-2.5"/>',
  shuffle: '<path d="M4 7h2.8c2.6 0 4.2 10 8.8 10H20m-2.5-2.5L20 17l-2.5 2.5M4 17h2.8c1.1 0 2-.7 2.8-1.9M12.8 8.9C13.6 7.7 14.5 7 15.6 7H20m-2.5-2.5L20 7l-2.5 2.5"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
  previous: '<path d="m14.5 6.5-5.5 5.5 5.5 5.5"/>',
  next: '<path d="m9.5 6.5 5.5 5.5-5.5 5.5"/>'
};
const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + "</svg>";
const escaped = value => String(value ?? "").replace(/[&<>"']/g, match => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[match]);
const byId = id => document.getElementById(id);
const dialog = byId("dialog");
const removeDialog = byId("remove-dialog");
const organizer = byId("organizer");
const renderGallery = createGallery(byId("directory"));
const renderLibraryNavigation = createLibraryNavigation(byId("library-nav"));
const gallerySymbols = Object.fromEntries(["ig", "dy", "local", "star", "edit", "external", "play", "next", "trash", "menu"].map(name => [name, icon(name)]));
const titleOf = item => item.title || platforms[item.platform] + " 视频";
const mainSections = [
  ["all", "全部收藏", "library"], ["playable", "可播放", "play"], ["inbox", "待整理", "inbox"], ["stars", "星标", "star"]
];
const state = {
  items: [], folders: [], view: "all", platform: "all", sort: "new", tag: "", media: "all", query: "",
  kinds: [], author: "", limit: 36, mode: "", queue: [], artist: "", artistMedia: "all", relatedBack: [],
  ready: false, loadError: false, compact: localStorage.getItem("clip-compact") === "true",
  queueScope: "", detailId: "", visible: []
};
const mediaTypes = { all: "全部素材", video: "视频", image: "图片", link: "链接" };
const playerPrefs = { rate: 1, muted: false, loop: false, volume: 1 };
const compactShortPlayer = matchMedia("(max-width: 720px)");
const authorKey = item => item.details?.author ? item.platform + ":" + item.details.author : "";
const avatarSource = item => {
  const url = item.details?.authorAvatar;
  return url && (typeof offlineRequest === "undefined" ? "./api/library/media?url=" + encodeURIComponent(url) : url);
};
const authorLabel = item => {
  const { author, authorHandle } = item.details;
  const sameHandle = authorHandle && authorHandle.toLowerCase() === author.toLowerCase();
  const legacyInstagramHandle = item.platform === "ig" && !authorHandle && /^[a-z0-9_.]+$/i.test(author);
  return sameHandle || legacyInstagramHandle ? "@" + author : author;
};
function publishedDay(value, platform) {
  if (!value || value.length === 10) return value || "";
  const parts = new Intl.DateTimeFormat("en", { year: "numeric", month: "2-digit", day: "2-digit",
    ...(platform === "dy" ? { timeZone: "Asia/Shanghai" } : {}) }).formatToParts(new Date(value));
  return ["year", "month", "day"].map(kind => parts.find(part => part.type === kind).value).join("-");
}
const formatPublished = (value, platform) => publishedDay(value, platform).replaceAll("-", "/");
const attemptedPlayback = new Set();

function readRoute() {
  const params = new URLSearchParams(location.search);
  const source = { instagram: "ig", douyin: "dy" }[params.get("source")] || params.get("source");
  state.view = params.get("view") || "all";
  state.platform = Object.hasOwn(platforms, source) ? source : "all";
  state.media = Object.hasOwn(mediaTypes, params.get("media")) ? params.get("media") : "all";
  state.query = params.get("q") || "";
  state.sort = ["relevance", "new", "old", "title"].includes(params.get("sort")) ? params.get("sort") : state.query ? "relevance" : "new";
  state.tag = params.get("tag") || "";
  state.kinds = params.getAll("type").filter(kind => materialKinds.includes(kind));
  state.author = params.get("author") || "";
  state.limit = 36;
  state.relatedBack = [];
  byId("query").value = state.query;
  return params;
}

function writeRoute(replace = false) {
  const params = new URLSearchParams();
  const add = (key, value, fallback = "") => { if (value && value !== fallback) params.set(key, value); };
  add("view", state.view, "all");
  add("source", { ig: "instagram", dy: "douyin", local: "local" }[state.platform]);
  add("media", state.media, "all");
  add("q", state.query);
  add("sort", state.sort, state.query ? "relevance" : "new");
  add("tag", state.tag);
  add("author", state.author);
  state.kinds.forEach(kind => params.append("type", kind));
  const parent = state.artist && state.artistTrail;
  add((parent ? parent.mode : state.mode) === "short" ? "short" : "post", parent ? parent.id : state.detailId);
  if ((parent ? parent.mode : state.mode) === "short") add("queue", state.queueScope, "current");
  add("artist", state.artist);
  const url = location.pathname + (params.size ? "?" + params : "");
  if (url === location.pathname + location.search) return;
  try {
    history[replace ? "replaceState" : "pushState"]({ queue: state.queueScope === "current" ? state.queue.map(item => item.id) : [] }, "", url);
  } catch {
    // Some browsers restrict address changes in locally opened files.
  }
}

async function request(path = "", method = "GET", body) {
  if (typeof offlineRequest === "function") return offlineRequest(path, method, body);
  const response = await fetch("./api/library" + path, {
    method, headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined
  }).catch(() => { throw new Error("无法连接收藏服务，请刷新页面后重试。"); });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "连接失败，请重试。");
    error.status = response.status;
    throw error;
  }
  return data;
}

async function load() {
  await loadMedia().catch(() => {});
  try {
    const data = await request();
    state.items = data.items;
    state.folders = data.folders;
    state.ready = true;
    state.loadError = false;
  } catch {
    state.loadError = true;
  }
  render();
  restoreOverlay(new URLSearchParams(location.search));
}

function navItem(id, label, symbol, count) {
  return '<button class="nav-button" data-view="' + escaped(id) + '"' + (state.view === id ? ' aria-current="page"' : "") +
    '><span>' + icon(symbol) + '</span><span>' + escaped(label) + '</span><span class="nav-count">' + count + '</span></button>';
}

function badge(platform) {
  return '<span class="platform-badge ' + platform + '">' + icon(platform) + escaped(platforms[platform]) + '</span>';
}

function cover(item) {
  const poster = mediaFor(item).poster;
  if (poster) return '<span class="cover attached-cover" aria-hidden="true"><img src="' + escaped(poster) + '" alt="" loading="lazy"></span>';
  return '<span class="cover link-cover ' + item.platform + '" aria-hidden="true"><span class="link-cover-orb">' + icon(item.platform) + '</span><span class="link-cover-label">' + escaped(platforms[item.platform]) + '</span></span>';
}

function buttonAttrs(action, id) {
  return ' data-action="' + action + '" data-id="' + escaped(id) + '"';
}

function tags(item) {
  return item.tags.map(tag => '<button class="tag" data-tag="' + escaped(tag) + '" aria-pressed="' +
    (state.tag === tag) + '">#' + escaped(tag) + '</button>').join("");
}

function card(item, folders) {
  const media = mediaFor(item);
  const publishedAt = item.details?.publishedAt;
  return {
    ...item, url: item.platform === "local" ? "" : item.url, title: titleOf(item), platformName: platforms[item.platform], cover: cover(item), activeTag: state.tag,
    author: item.details?.author ? authorLabel(item) : "", avatar: avatarSource(item), authorKey: authorKey(item), playable: media.playable,
    previewUrl: media.playable ? media.src : "",
    mediaKinds: item.details?.kinds ?? [],
    image: media.type === "image",
    dateTime: publishedAt || item.created, date: formatPublished(publishedAt || item.created, publishedAt ? item.platform : ""),
    dateLabel: publishedAt ? "发布日期" : "添加日期",
    folderId: item.folder, folder: folders.find(entry => entry.id === item.folder)?.name || ""
  };
}

function render() {
  const { items, folders } = state;
  const folder = folders.find(entry => entry.id === state.view);
  const heading = mainSections.find(section => section[0] === state.view)?.[1] || folder?.name || "全部收藏";
  const scope = items.filter(item => {
    if (state.view === "inbox") return !item.folder;
    if (state.view === "stars") return item.starred;
    if (state.view === "playable") return mediaFor(item).playable;
    return state.view === "all" || item.folder === state.view;
  });
  byId("directory-title").textContent = heading;
  byId("folder-label").textContent = folder?.name || "分类";
  renderLibraryNavigation({
    active: state.view,
    entries: mainSections.map(([id, label, symbol]) => ({
      id, label, symbol: icon(symbol),
      count: id === "all" ? items.length : items.filter(item => id === "stars" ? item.starred : id === "playable"
        ? mediaFor(item).playable : !item.folder).length
    }))
  });
  byId("folder-nav").innerHTML = folders.map(entry => navItem(entry.id, entry.name, "folder",
    items.filter(item => item.folder === entry.id).length)).join("");
  byId("footer-text").textContent = state.loadError ? "暂时无法连接收藏库" : state.ready
    ? (typeof offlineRequest === "function" ? "收藏保存在当前浏览器" : "私人视频收藏库")
    : "正在连接收藏库";
  byId("platforms").innerHTML = [["all", "全部"], ...Object.entries(platforms)].map(([id, label]) =>
    '<button class="platform-filter" data-platform="' + id + '" aria-pressed="' + (state.platform === id) + '">' +
    (id === "all" ? "" : icon(id)) + escaped(label) + '</button>').join("");
  const words = state.query.toLocaleLowerCase().split(/\s+/).map(word => word.replace(/^[@#]+/, "")).filter(Boolean);
  const searchable = item => [
    titleOf(item), item.note, item.url, item.details?.author, item.details?.authorHandle, item.details?.caption, ...item.tags, ...(item.details?.kinds ?? [])
  ].join(" ").toLocaleLowerCase();
  const score = item => words.reduce((total, word) => total +
    (titleOf(item).toLowerCase().includes(word) ? 5 : 0) +
    (item.tags.some(tag => tag.toLowerCase().includes(word)) ? 4 : 0) +
    (item.details?.author?.toLowerCase().includes(word) ? 3 : 0), 0);
  const filtered = scope.filter(item => {
    const text = searchable(item);
    return (state.platform === "all" || item.platform === state.platform) &&
      (state.media === "all" || mediaFor(item).type === state.media) &&
      (!state.author || authorKey(item) === state.author) &&
      (!state.kinds.length || state.kinds.some(kind => item.details?.kinds?.includes(kind))) &&
      (!state.tag || item.tags.includes(state.tag)) && words.every(word => text.includes(word));
  }).sort((a, b) => state.sort === "title" ? titleOf(a).localeCompare(titleOf(b), "zh-CN")
    : (state.sort === "relevance" ? score(b) - score(a) : 0) || (state.sort === "old" ? 1 : -1) * a.created.localeCompare(b.created));
  state.visible = filtered;
  for (const platform of ["ig", "dy"]) {
    const count = platformVideoQueue(items, platform).length;
    byId("queue-" + platform).textContent = String(count);
  }
  const filteredState = state.view !== "all" || state.query || state.tag || state.platform !== "all" || state.media !== "all" || state.kinds.length || state.author;
  byId("result-count").textContent = String(filtered.length);
  byId("sort").value = state.sort;
  byId("sort").options[0].disabled = !state.query;
  byId("clear-filters").hidden = !filteredState;
  renderCreatorStrip(items);
  renderFilters(items);
  const mobileCollect = document.querySelector('.mobile-navigation [data-view="all"]');
  if (mobileCollect) {
    if (state.mode !== "short") mobileCollect.setAttribute("aria-current", "page");
    else mobileCollect.removeAttribute("aria-current");
  }
  byId("density").setAttribute("aria-pressed", state.compact);
  byId("density").setAttribute("aria-label", state.compact ? "切换舒展网格" : "切换紧凑网格");
  byId("pagination").innerHTML = filtered.length < 2 ? "" :
    '<span class="pagination-count">' + Math.min(state.limit, filtered.length) + ' / ' + filtered.length + '</span>' +
    (filtered.length > state.limit ? '<button class="secondary pagination-more" data-action="more">加载更多</button>' : "");
  renderGallery({
    cards: filtered.slice(0, state.limit).map(item => card(item, folders)), compact: state.compact,
    symbols: gallerySymbols,
    empty: filtered.length ? null : {
      title: filteredState ? "没有匹配结果" : "开始建立你的帧库",
      message: filteredState ? "试试更换搜索关键词，或清除当前筛选条件。" : "粘贴 Instagram、抖音分享链接或添加本地短视频，打造沉浸式视觉收藏库。",
      action: filteredState ? "clear" : "add",
      label: filteredState ? "查看全部收藏" : "添加第一个视频"
    }
  });
}

function renderCreatorStrip(items) {
  const strip = byId("creator-strip");
  if (!strip) return;
  const creators = new Map();
  for (const item of items) {
    const key = authorKey(item);
    if (!key) continue;
    const entry = creators.get(key) || {
      key, label: authorLabel(item), initial: item.details.author.replace(/^@/, "").slice(0, 1).toUpperCase(),
      platform: item.platform, avatar: "", count: 0
    };
    entry.count++;
    if (!entry.avatar) entry.avatar = avatarSource(item) || "";
    creators.set(key, entry);
  }
  const ranked = [...creators.values()].sort((a, b) => b.count - a.count);
  if (!ranked.length) {
    strip.hidden = true;
    strip.innerHTML = "";
    return;
  }
  strip.hidden = false;
  strip.innerHTML = '<div class="creator-strip-head"><span class="creator-strip-title">常看博主</span>' +
    '<span class="count-pill">' + ranked.length + '</span></div>' +
    '<div class="creator-bubbles" role="list">' + ranked.slice(0, 12).map(creator =>
      '<button type="button" class="creator-bubble" role="listitem" data-author-page="' + escaped(creator.key) +
      '" aria-pressed="' + (state.author === creator.key) + '" title="' + escaped(creator.label) + ' · ' + creator.count + ' 条收藏">' +
      '<span class="creator-ring ' + creator.platform + '"><span class="author-monogram ' + creator.platform + '">' +
      escaped(creator.initial) + (creator.avatar ? '<img data-author-avatar src="' + escaped(creator.avatar) + '" alt="" loading="lazy" decoding="async">' : '') +
      '</span></span>' +
      '<span class="creator-bubble-name">' + escaped(creator.label) + '</span></button>'
    ).join("") + '</div>';
}

function renderAuthors(items) {
  const text = byId("author-query").value.trim().replace(/^@/, "").toLowerCase();
  const authors = new Map();
  items.forEach(item => {
    const key = authorKey(item);
    if (key) authors.set(key, { name: item.details.author, platform: item.platform });
  });
  byId("author-filter").innerHTML = '<button class="tag" data-author-filter="all" aria-pressed="' + !state.author + '">全部博主</button>' +
    [...authors].filter(([, value]) => value.name.toLowerCase().includes(text)).slice(0, text ? 40 : 35)
      .map(([key, value]) => '<button class="tag" data-author-filter="' + escaped(key) + '" aria-pressed="' +
        (state.author === key) + '">@' + escaped(value.name) + ' <span>' + escaped(platforms[value.platform]) + '</span></button>').join("");
}

function renderFilters(items) {
  byId("media-filter").innerHTML = Object.entries(mediaTypes).map(([key, name]) =>
    '<button class="tag" data-media="' + key + '" aria-pressed="' + (state.media === key) + '">' + name + '</button>').join("");
  byId("kind-filter").innerHTML = '<button class="tag" data-kind="all" aria-pressed="' + !state.kinds.length + '">全部类型</button>' +
    materialKinds.map(kind => '<button class="tag" data-kind="' + escaped(kind) + '" aria-pressed="' +
      state.kinds.includes(kind) + '">' + escaped(kind) + '</button>').join("");
  const advancedCount = state.kinds.length + (state.author ? 1 : 0);
  const badgeEl = byId("filter-badge");
  if (badgeEl) {
    badgeEl.hidden = !advancedCount;
    badgeEl.textContent = String(advancedCount);
  }
  byId("toggle-filters")?.classList.toggle("has-active", advancedCount > 0);
  const enabled = [];
  if (state.tag) enabled.push('<button class="tag active-chip" data-tag="' + escaped(state.tag) + '">#' + escaped(state.tag) + ' ×</button>');
  if (state.author) enabled.push('<button class="tag active-chip" data-author-filter="all">@' + escaped(state.author.split(":").slice(1).join(":")) + ' ×</button>');
  if (state.platform !== "all") enabled.push('<button class="tag active-chip" data-platform="all">' + escaped(platforms[state.platform]) + ' ×</button>');
  if (state.media !== "all") enabled.push('<button class="tag active-chip" data-media="all">' + escaped(mediaTypes[state.media]) + ' ×</button>');
  state.kinds.forEach(kind => enabled.push('<button class="tag active-chip" data-kind="' + escaped(kind) + '">' + escaped(kind) + ' ×</button>'));
  byId("active-filters").innerHTML = enabled.join("");
  byId("clear-search").hidden = !byId("query").value;
  renderAuthors(items);
}

function openDialog(title, body, headerAction = "") {
  byId("video")?.pause();
  byId("dialog-toast").hidden = true;
  dialog.classList.remove("viewer", "screening", "short-viewer", "artist-viewer");
  state.detailId = "";
  state.artist = "";
  state.mode = "";
  byId("dialog-content").innerHTML = '<div class="dialog-head"><h2 id="dialog-title">' + escaped(title) +
    '</h2><div class="dialog-head-actions">' + headerAction +
    '<button class="icon-button dialog-close" data-action="close" aria-label="关闭">' + icon("close") + '</button></div></div>' + body;
  if (!dialog.open) dialog.showModal();
  (dialog.querySelector("[autofocus]") || dialog.querySelector("button"))?.focus();
}

function mediaLabel(item) {
  const media = mediaFor(item);
  return media.type === "image" ? "图片" : media.playable ? "站内视频" : media.type === "video" ? "视频原帖" : "链接";
}

function original(item, label = "查看原帖") {
  return item.url && item.platform !== "local" ? '<a class="secondary" href="' + escaped(item.url) +
    '" target="_blank" rel="noopener noreferrer">' + icon("external") + escaped(label) + '</a>' : "";
}

function authorProfile(key) {
  const records = state.items.filter(record => authorKey(record) === key);
  const item = records.find(record => record.details.authorUrl) || records[0];
  if (!item) return "";
  const handle = item.details.authorHandle || item.details.author;
  if (item.details.authorUrl) return item.details.authorUrl;
  if (item.platform === "ig" && /^[a-z0-9_.]+$/i.test(handle)) {
    return "https://www.instagram.com/" + encodeURIComponent(handle) + "/";
  }
  return "";
}

function player(item, index, count, short = false) {
  const media = mediaFor(item);
  const stage = media.playable
    ? '<video id="video" tabindex="0" playsinline preload="metadata" aria-label="' + escaped(titleOf(item)) +
      '"' + (media.poster ? ' poster="' + escaped(media.poster) + '"' : '') + '></video>'
    : '<div class="still-stage">' + cover(item) + (media.type === "video"
      ? '<div class="no-media"><span id="link-playback-status">' +
        (item.platform === "local" ? "此浏览器没有保存这条视频的文件。" : "此条暂时只有原帖链接") +
        '</span><div class="detail-actions">' +
        (item.url && item.platform !== "local" && typeof offlineRequest === "undefined" ? '<button class="secondary" data-action="resolve-playback">读取媒体</button>' : '') +
        original(item) + '</div></div>' : '') + '</div>';
  const controls = media.playable ? '<button class="icon-button transport-play" id="toggle-play" aria-label="播放">' +
    icon("play") + '</button><output id="play-time">0:00 / —</output>' : "";
  const options = media.playable ? '<button class="secondary loop-control" id="loop">循环</button><label class="speed-control" title="播放速度"><select id="speed" aria-label="播放速度">' +
    [0.5, 0.75, 1, 1.25, 1.5, 2].map(rate => '<option value="' + rate + '">' + rate + '×</option>').join("") +
    '</select>' + icon("chevron") + '</label><div class="audio-tools"><button class="icon-button" id="mute" aria-label="静音">' +
    icon("volume") + '</button><input type="range" id="volume" aria-label="音量" min="0" max="1" step="0.01" value="1"></div>' +
    '<button class="icon-button fullscreen-control" id="fullscreen" aria-label="全屏" title="全屏">' + icon("fullscreen") + '</button>' : "";
  const closeLabel = short ? "返回收藏" : "关闭";
  const shortHeading = short ? '<span class="short-mobile short-heading">' +
    (platforms[state.queueScope] ? '连续播放' : '随机看') + '</span>' : "";
  const reshuffle = short && state.queueScope === "current" ?
    '<button class="short-mobile short-reshuffle" data-action="reshuffle">' + icon("shuffle") + '<span>换一批</span></button>' : "";
  return '<div class="screening-main"><header class="screening-bar"><button class="icon-button screening-close" data-action="close" aria-label="' + closeLabel + '">' +
    icon("close") + (short ? '<span class="short-mobile">收藏</span>' : '') +
    '</button><span class="screening-media-label">' + escaped(media.type === "video" ? "视频" : mediaLabel(item)) + '</span>' + shortHeading +
    (count > 1 ? '<span class="screening-count" aria-label="队列进度" aria-live="polite">' + (index + 1) + ' / ' + count + '</span>' : '') +
    reshuffle + '</header>' +
    '<div class="player-stage">' + stage + (media.playable ? '<p id="media-notice" class="media-notice" role="status"></p>' +
      '<div class="screening-timeline">' + (short ? '<span class="short-mobile" id="short-elapsed">0:00</span>' : '') +
      '<div class="screening-scrubber"><progress id="played" max="1" value="0" aria-hidden="true"></progress>' +
      '<input type="range" id="progress" aria-label="视频进度" min="0" max="1" value="0" step="0.01" disabled></div>' +
      (short ? '<span class="short-mobile" id="short-duration">—</span>' : '') + '</div>' : '') +
    '</div>' + (short ? shortSummary(item) : "") +
    '<div class="screening-deck"><div class="player-tools">' + controls + navigatorHtml(index, count, short) + options + '</div></div></div>';
}

function bindPlayer(item) {
  const video = byId("video");
  if (!video) return;
  const media = mediaFor(item);
  const progress = byId("progress");
  const played = byId("played");
  const playButton = byId("toggle-play");
  const muteButton = byId("mute");
  const elapsed = byId("short-elapsed");
  const duration = byId("short-duration");
  const isCompactFeed = state.mode === "short" && compactShortPlayer.matches;
  const notice = byId("media-notice");
  const time = value => Number.isFinite(value) ? Math.floor(value / 60) + ":" + String(Math.floor(value % 60)).padStart(2, "0") : "—";
  const update = () => {
    if (byId("video") !== video) return;
    progress.disabled = !Number.isFinite(video.duration);
    progress.max = Number.isFinite(video.duration) ? video.duration : 1;
    progress.value = video.currentTime;
    played.max = Number(progress.max);
    played.value = video.currentTime;
    byId("play-time").textContent = time(video.currentTime) + " / " + time(video.duration);
    if (elapsed) elapsed.textContent = time(video.currentTime);
    if (duration) duration.textContent = time(video.duration);
    const playbackLabel = video.paused ? "播放" : "暂停";
    if (playButton.getAttribute("aria-label") !== playbackLabel) {
      playButton.setAttribute("aria-label", playbackLabel);
      playButton.title = playbackLabel;
      playButton.innerHTML = icon(video.paused ? "play" : "pause");
    }
    const muteLabel = video.muted ? "开启声音" : "静音";
    if (muteButton.title !== muteLabel) {
      muteButton.setAttribute("aria-label", muteLabel);
      muteButton.title = muteLabel;
      muteButton.innerHTML = icon(video.muted ? "muted" : "volume");
    }
    muteButton.setAttribute("aria-pressed", video.muted);
    byId("volume").value = video.muted ? 0 : video.volume;
    byId("loop")?.setAttribute("aria-pressed", video.loop);
  };
  ["loadedmetadata", "timeupdate", "seeked", "play", "pause", "durationchange", "volumechange"].forEach(name => video.addEventListener(name, update));
  video.addEventListener("waiting", () => { notice.textContent = "正在加载…"; });
  video.addEventListener("playing", () => { notice.textContent = ""; });
  video.addEventListener("ended", () => {
    if (byId("video") === video && state.mode === "short") stepDetail(1);
  });
  let refreshed = false;
  video.addEventListener("error", async () => {
    if (video.crossOrigin) {
      video.removeAttribute("crossorigin");
      video.src = media.src;
      video.load();
      video.play().catch(() => {});
      return;
    }
    if (!refreshed && item.url && media.src.startsWith("./api/library/media?")) {
      refreshed = true;
      notice.textContent = "正在刷新视频地址…";
      const post = await request("/resolve", "POST", { url: item.url }).catch(() => null);
      if (byId("video") !== video) return;
      if (post?.video) {
        addSessionMedia(item.id, post);
        const fresh = mediaFor(item);
        video.src = fresh.src;
        if (fresh.poster) video.poster = fresh.poster;
        video.play().catch(() => {});
        return;
      }
    }
    notice.textContent = "播放失败。请打开原帖，或编辑收藏并替换媒体。";
  });
  const toggle = () => video.paused ? video.play().catch(() => { notice.textContent = "无法播放，请检查素材文件。"; }) : video.pause();
  byId("toggle-play").addEventListener("click", toggle);
  video.addEventListener("click", toggle);
  progress.addEventListener("input", () => { if (!progress.disabled) video.currentTime = Number(progress.value); });
  byId("mute").addEventListener("click", () => { playerPrefs.muted = video.muted = !video.muted; });
  byId("volume").addEventListener("input", event => {
    playerPrefs.volume = video.volume = Number(event.target.value);
    playerPrefs.muted = video.muted = !video.volume;
  });
  byId("loop")?.addEventListener("click", () => { playerPrefs.loop = video.loop = !video.loop; update(); });
  if (byId("speed")) byId("speed").value = playerPrefs.rate;
  byId("speed")?.addEventListener("change", event => {
    playerPrefs.rate = video.defaultPlaybackRate = video.playbackRate = Number(event.target.value);
  });
  byId("fullscreen")?.addEventListener("click", async () => {
    try {
      if (video.requestFullscreen) await video.requestFullscreen();
      else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
      else toast("这个浏览器没有提供视频全屏。");
    } catch {
      toast("当前窗口无法进入全屏。");
    }
  });
  video.muted = playerPrefs.muted;
  video.volume = playerPrefs.volume;
  video.loop = playerPrefs.loop;
  video.defaultPlaybackRate = video.playbackRate = playerPrefs.rate;
  if (media.src.startsWith("https://")) video.crossOrigin = "anonymous";
  video.src = media.src;
  update();
  if (!isCompactFeed) playButton.focus({ preventScroll: true });
  video.play().catch(error => {
    if (isCompactFeed && error.name === "NotAllowedError" && byId("video") === video && !video.muted) {
      video.muted = true;
      video.play().catch(() => {});
    }
  });
}

function detail(item, options = {}) {
  const folder = state.folders.find(entry => entry.id === item.folder)?.name || "待整理";
  const sequence = detailSequence(item);
  const index = sequence.findIndex(entry => entry.id === item.id);
  const media = mediaFor(item);
  const author = authorKey(item);
  const profile = authorProfile(author);
  const related = state.items.filter(other => other.id !== item.id && (other.tags.some(tag => item.tags.includes(tag)) ||
    (item.folder && item.folder === other.folder) || (author && author === authorKey(other)))).slice(0, 6);
  const previous = state.relatedBack.length ? '<button class="text-button" data-action="related-back">返回上一条详情</button>' :
    options.returnShort ? '<button class="text-button" data-action="return-short">返回短视频</button>' :
      options.returnArtist ? '<button class="text-button" data-action="return-artist">返回艺术家</button>' : "";
  const caption = item.details?.caption;
  openDialog(titleOf(item), '<div class="screening-layout">' + screeningAtmosphere(item) + player(item, index, sequence.length) +
    '<aside class="detail-copy screening-info">' + previous + screeningLabel(item, folder) +
    '<h2 id="screening-title">' + escaped(titleOf(item)) + '</h2>' +
    screeningTags(item) + screeningAuthor(item, author, profile) +
    '<div class="detail-actions screening-actions">' + original(item) +
    (media.src ? '<button class="secondary"' + buttonAttrs("download-item", item.id) + '>' + icon("download") +
      (media.type === "image" ? "下载图片" : "下载视频") + '</button>' : '') +
    (media.playable ? '<button class="secondary" data-action="frame">' + icon("frame") + '保存画面</button>' : '') + '</div>' +
    screeningManagement(item) +
    (caption ? '<details class="caption screening-extra"><summary>原帖文字</summary><p class="detail-notes">' + escaped(caption) + '</p></details>' : '') +
    (related.length ? '<details class="related screening-extra"><summary>相似内容 <span>' + related.length + '</span></summary>' + related.map(entry =>
      '<button class="related-item"' + buttonAttrs("related", entry.id) + '>' + cover(entry) +
      '<span>' + escaped(titleOf(entry)) + '</span></button>').join("") + '</details>' : '') +
    (item.note ? '<details class="screening-extra"><summary>备注</summary><p class="detail-notes">' + escaped(item.note) + '</p></details>' : '') + '</aside></div>');
  activateScreening();
  state.detailId = item.id;
  state.mode = "detail";
  state.returnShort = options.returnShort || "";
  state.returnArtist = options.returnArtist || "";
  bindPlayer(item);
  if (!options.restore) writeRoute(Boolean(options.replace));
}

function screeningLabel(item, context = "") {
  const publishedAt = item.details?.publishedAt;
  const dateTime = publishedAt || item.created;
  return '<div class="screening-label"><span>' + icon(item.platform) + escaped(platforms[item.platform]) + '</span>' +
    (context ? '<span class="screening-context">' + escaped(context) + '</span>' : '') +
    (dateTime ? '<time class="screening-context" datetime="' + escaped(dateTime) + '" title="' +
      (publishedAt ? "发布日期" : "添加日期") + '">' +
      escaped(formatPublished(dateTime, publishedAt ? item.platform : "")) + '</time>' : '') + '</div>';
}

function screeningAtmosphere(item) {
  return '<div class="screening-atmosphere" aria-hidden="true">' + cover(item) + '</div>';
}

function screeningTags(item) {
  const kinds = item.details?.kinds || [];
  return kinds.length || item.tags.length ? '<div class="tags screening-tags">' +
    kinds.map(kind => '<span class="screening-kind">' + escaped(kind) + '</span>').join("") + tags(item) + '</div>' : "";
}

function screeningAuthor(item, author, profile) {
  if (!author) return "";
  const handle = item.details.authorHandle;
  const profileLabel = handle && handle.toLowerCase() !== item.details.author.toLowerCase() ? "@" + handle :
    platforms[item.platform] + " 主页";
  return '<div class="detail-author screening-author">' + authorAvatar(item) + '<div class="screening-author-meta"><button class="author-link" data-author-page="' +
    escaped(author) + '">' + escaped(authorLabel(item)) + '</button>' + (profile ? '<a href="' + escaped(profile) +
    '" target="_blank" rel="noopener noreferrer">' + escaped(profileLabel) + '</a>' : '') + '</div><button class="icon-button author-goto" data-author-page="' +
    escaped(author) + '" aria-label="查看博主全部收藏" title="查看博主全部收藏">' + icon("next") + '</button></div>';
}

function authorAvatar(item) {
  const avatar = avatarSource(item);
  return '<span class="author-monogram ' + item.platform + '" aria-hidden="true">' +
    escaped(item.details.author.slice(0, 1).toUpperCase()) +
    (avatar ? '<img data-author-avatar src="' + escaped(avatar) + '" alt="" decoding="async">' : '') + '</span>';
}

function screeningManagement(item) {
  return '<div class="screening-management" aria-label="管理收藏">' +
    '<button class="text-button"' + buttonAttrs("edit", item.id) + '>' + icon("edit") + '编辑收藏</button>' +
    '<button class="text-button"' + buttonAttrs("remove", item.id) + '>' + icon("trash") + '取消收藏</button></div>';
}

async function resolvePlayback(item, force = false) {
  if (!item?.url || item.platform === "local" || typeof offlineRequest !== "undefined" || mediaFor(item).playable) return;
  if (!force && attemptedPlayback.has(item.id)) return;
  attemptedPlayback.add(item.id);
  const status = byId("link-playback-status");
  const button = dialog.querySelector('[data-action="resolve-playback"]');
  if (!status) return;
  if (button) button.disabled = true;
  status.textContent = "正在读取平台公开媒体…";
  try {
    const resolved = await request("/resolve", "POST", { url: item.url });
    if (resolved.video || resolved.cover) {
      addSessionMedia(item.id, resolved);
      render();
    }
    if (byId("link-playback-status") !== status) return;
    if (!resolved.video) {
      status.textContent = "平台未提供可读取的视频文件。";
      return;
    }
    if (state.mode === "short") shortVideo(item, true);
    else detail(item, { replace: true, returnShort: state.returnShort, returnArtist: state.returnArtist });
  } catch {
    if (byId("link-playback-status") === status) status.textContent = "暂时无法取得媒体，可查看原帖或继续下一条。";
  } finally {
    if (button) button.disabled = false;
  }
}

function activateScreening(short = false) {
  dialog.classList.add("viewer", "screening");
  if (short) dialog.classList.add("short-viewer");
  dialog.querySelector(".screening-bar button").focus({ preventScroll: true });
}

function detailSequence(item) {
  return state.visible.some(entry => entry.id === item.id) ? state.visible : state.items;
}

function stepDetail(offset, control) {
  const current = state.items.find(item => item.id === state.detailId);
  if (!current) return;
  const sequence = state.mode === "short" ? state.queue : detailSequence(current);
  const index = sequence.findIndex(item => item.id === current.id);
  if (!sequence[index + offset]) return;
  if (state.mode === "short") shortVideo(sequence[index + offset], true);
  else detail(sequence[index + offset], { replace: true, returnShort: state.returnShort, returnArtist: state.returnArtist });
  if (control) dialog.querySelector('[data-action="' + control + '"]')?.focus();
}

function navigatorHtml(index, count, short) {
  if (count < 2) return "";
  const kind = short ? "短视频" : "";
  return '<div class="viewer-nav"><button class="icon-button" data-action="previous" aria-label="上一条' + kind + '"' +
    (index <= 0 ? " disabled" : "") + '>' + icon("previous") +
    '</button><button class="icon-button" data-action="next" aria-label="下一条' + kind + '"' +
    (index >= count - 1 ? " disabled" : "") + '>' + icon("next") + '</button></div>';
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function startShort(previous, scope = "current") {
  const fixed = Object.hasOwn(platforms, scope);
  const pool = fixed ? platformVideoQueue(state.items, scope) : state.visible.filter(item => mediaFor(item).playable);
  if (!pool.length) return toast(fixed ? platforms[scope] + " 还没有收藏视频。" : "当前条件下没有可播放的视频，调整筛选后再试。");
  state.queueScope = scope;
  state.queue = fixed && !previous ? pool : shuffle(pool);
  if (previous && state.queue.length > 1 && state.queue[0].id === previous) {
    [state.queue[0], state.queue[1]] = [state.queue[1], state.queue[0]];
  }
  shortVideo(state.queue[0], Boolean(previous));
}

function shortSummary(item) {
  const author = authorKey(item);
  const labels = [...(item.details?.kinds ?? []), ...item.tags.map(tag => "#" + tag)];
  const byline = author ? authorAvatar(item) + '<button class="short-author-name" data-author-page="' +
    escaped(author) + '">' + escaped(authorLabel(item)) + '</button>' : "";
  return '<section class="short-mobile short-summary" aria-labelledby="short-title"><div class="short-byline">' +
    byline + '<span class="short-platform">' + icon(item.platform) + escaped(platforms[item.platform]) + '</span>' +
    '<button class="short-details"' + buttonAttrs("short-detail", item.id) + '>' + icon("menu") + '详情</button></div>' +
    '<h2 id="short-title">' + escaped(titleOf(item)) + '</h2>' +
    (labels.length ? '<p class="short-tags">' + labels.map(escaped).join(" · ") + '</p>' : '') + '</section>';
}

function shortVideo(item, replace = false, restore = false) {
  const index = state.queue.findIndex(entry => entry.id === item.id);
  const filtered = state.query || state.tag || state.kinds.length || state.author || state.platform !== "all" ||
    state.media !== "all" || !["all", "playable"].includes(state.view);
  const author = authorKey(item);
  const media = mediaFor(item);
  const scope = platforms[state.queueScope];
  openDialog("短视频", '<div class="screening-layout">' + screeningAtmosphere(item) + player(item, index, state.queue.length, true) +
    '<aside class="detail-copy screening-info"><div class="short-info"><span>' + (scope ? "全部 " + escaped(scope) + " 视频" : "随机播放 · " + (filtered ? "当前筛选" : "全部收藏")) +
    '</span>' + (scope ? "" : '<button class="text-button" data-action="reshuffle">换一批</button>') +
    '<button class="text-button" data-action="close">返回收藏</button></div>' + screeningLabel(item) +
    '<h2 id="screening-title">' + escaped(titleOf(item)) + '</h2>' + screeningTags(item) +
    screeningAuthor(item, author, authorProfile(author)) +
    '<div class="detail-actions screening-actions">' + original(item) +
    (media.playable ? '<button class="secondary"' + buttonAttrs("download-item", item.id) + '>' + icon("download") +
      '下载视频</button><button class="secondary" data-action="frame">' + icon("frame") + '保存画面</button>' : '') +
    '<button class="secondary"' + buttonAttrs("short-detail", item.id) + '>查看详情</button></div>' +
    screeningManagement(item) +
    '<p class="muted">滚轮、滑动或方向键切换，空格暂停</p></aside></div>');
  activateScreening(true);
  state.detailId = item.id;
  state.mode = "short";
  bindPlayer(item);
  if (!media.playable) resolvePlayback(item);
  if (!restore) writeRoute(replace);
}

function artistPage(key, mode = "all", options = {}) {
  const items = state.items.filter(item => authorKey(item) === key);
  if (!items.length) return;
  const item = items.find(entry => entry.details.authorAvatar) || items[0];
  const types = ["all", "video", "image"];
  const profile = authorProfile(key);
  const videoCount = items.filter(entry => mediaFor(entry).type === "video").length;
  const imageCount = items.filter(entry => mediaFor(entry).type === "image").length;
  const scoped = mode === "all" ? items : items.filter(entry => mediaFor(entry).type === mode);
  const trail = options.trail ?? { mode: state.mode, id: state.detailId, artist: state.artist };
  openDialog(authorLabel(item), '<div class="artist-head">' +
    '<div class="artist-identity">' + authorAvatar(item) +
    '<div class="artist-stats">' + badge(item.platform) +
    '<div class="artist-metrics"><span><strong>' + items.length + '</strong> 收藏</span><span><strong>' + videoCount +
    '</strong> 视频</span><span><strong>' + imageCount + '</strong> 图片</span></div></div></div>' +
    '<div class="artist-actions">' +
    (profile ? '<a class="secondary" href="' + escaped(profile) + '" target="_blank" rel="noopener noreferrer">' + icon("external") + '平台主页</a>' : '') +
    '<button class="secondary" data-action="artist-back">返回</button></div></div>' +
    '<div class="artist-tabs kind-options">' +
    types.map(type => '<button class="tag" data-artist-media="' + type + '" aria-pressed="' + (mode === type) + '">' +
      mediaTypes[type] + ' <span class="tab-count">' + (type === "all" ? items.length : type === "video" ? videoCount : imageCount) + '</span></button>').join("") +
    '</div>' + (scoped.length ? '<div class="artist-grid">' + scoped.map(entry =>
      '<button class="related-item artist-card"' + buttonAttrs("artist-item", entry.id) + '>' + cover(entry) +
      '<span class="artist-card-title">' + escaped(titleOf(entry)) + '</span></button>').join("") + '</div>' : '<p class="empty">还没有这类收藏</p>'));
  dialog.classList.add("viewer", "artist-viewer");
  state.artist = key;
  state.artistMedia = mode;
  state.artistTrail = trail;
  if (!options.restore) writeRoute(Boolean(options.replace));
}

function restoreOverlay(params) {
  const short = params.get("short");
  const item = state.items.find(entry => entry.id === (short || params.get("post")));
  const artist = params.get("artist");
  const scope = params.get("queue");
  const fixed = Object.hasOwn(platforms, scope);
  if (short && item && (fixed || mediaFor(item).playable)) {
    state.queueScope = fixed ? scope : "current";
    const pool = fixed ? platformVideoQueue(state.items, scope) : state.visible.filter(entry => mediaFor(entry).playable);
    const remembered = new Map((history.state?.queue || []).map((id, i) => [id, i]));
    state.queue = fixed ? pool : remembered.size ? [...pool].sort((a, b) =>
      (remembered.get(a.id) ?? Infinity) - (remembered.get(b.id) ?? Infinity)) :
      [item, ...shuffle(pool.filter(entry => entry.id !== item.id))];
    if (!state.queue.some(entry => entry.id === item.id)) state.queue.unshift(item);
    shortVideo(item, false, true);
  } else if (item) detail(item, { restore: true });
  if (artist) artistPage(artist, "all", { restore: true });
  if (!item && !artist && dialog.open) closeOverlay(true);
}

function closeOverlay(restore = false) {
  const video = byId("video");
  video?.pause();
  if (frameDialog.open) frameDialog.close();
  if (dialog.open) dialog.close();
  state.detailId = "";
  state.mode = "";
  state.artist = "";
  state.relatedBack = [];
  if (!restore) writeRoute();
}

function folderOptions(selected) {
  return '<option value="">待整理</option>' + state.folders.map(folder => '<option value="' + escaped(folder.id) + '"' +
    (selected === folder.id ? ' selected' : '') + '>' + escaped(folder.name) + '</option>').join("");
}

function enteredTags(value) {
  return [...new Set(value.split(/[，,、]/).map(tag => tag.trim().replace(/^#+/, "")).filter(Boolean))];
}

function libraryTags() {
  const counts = new Map();
  state.items.forEach(item => item.tags.forEach(tag => counts.set(tag, (counts.get(tag) ?? 0) + 1)));
  return [...counts].sort(([a], [b]) => a.localeCompare(b, "zh-CN"));
}

function bindSuggestions(entry, existingFile) {
  const button = byId("suggest-entry");
  const status = byId("entry-suggestions");
  const asset = entry.elements.asset;
  const file = () => asset.files[0] || existingFile;
  let generation = 0;
  asset.addEventListener("change", () => {
    generation++;
    button.disabled = false;
    byId("suggest-file").textContent = file()?.name || "";
    status.hidden = true;
  });
  button.addEventListener("click", async () => {
    const job = ++generation;
    const video = file();
    const current = () => entry.isConnected && job === generation;
    const show = message => { if (current()) status.textContent = message; };
    const text = [entry.elements.title.value, entry.elements.caption.value,
      entry.elements.note.value, video?.name].filter(Boolean).join(" ");
    const fallback = suggestFromText(text);
    button.disabled = true;
    status.hidden = false;
    let visual = null;
    let failed = false;
    try {
      if (video?.type.startsWith("video/")) {
        show("正在从视频取样…");
        try { visual = await suggestFromVideo(video, show); }
        catch { failed = true; }
      }
      if (!current()) return;
      const suggestion = visual || fallback;
      if (!suggestion) {
        show(failed ? "画面识别未完成，请联网重试或手动整理。" :
          video ? "这段素材没有得出明确建议，可以手动整理。" : "请添加视频文件，或填写标题和原帖文字后重试。");
        return;
      }
      const tags = [...new Set([...suggestion.tags, ...(fallback?.tags ?? [])])].slice(0, 5);
      show((visual ? "画面建议" : failed ? "画面识别未完成，以下来自文字" : "文字建议") + " · " +
        [suggestion.folder, suggestion.kind, ...tags.map(tag => "#" + tag)].join(" · "));
      const apply = document.createElement("button");
      apply.type = "button";
      apply.className = "secondary";
      apply.textContent = "采用建议";
      status.append(" ", apply);
      apply.onclick = async () => {
        if (!current()) return;
        apply.disabled = true;
        try {
          let folder = state.folders.find(item => item.name === suggestion.folder);
          if (!folder) {
            ({ folder } = await request("/folders", "POST", { name: suggestion.folder }));
            state.folders.push(folder);
          }
          if (!current()) return;
          updateFolderSelect(folder.id);
          entry.elements.tags.value = [...new Set([...enteredTags(entry.elements.tags.value), ...tags])].slice(0, 15).join("，");
          const kind = [...entry.querySelectorAll('input[name="kinds"]')].find(input => input.value === suggestion.kind);
          if (kind) kind.checked = true;
          render();
          show("建议已填入，可继续修改后保存。");
        } catch (error) {
          if (current()) status.append(" " + error.message);
          apply.disabled = false;
        }
      };
    } finally {
      if (current()) button.disabled = false;
    }
  });
}

function edit(item) {
  if (!state.ready) {
    toast("收藏库连接失败，请刷新后重试。");
    return;
  }
  const selectedFolder = item ? item.folder : state.folders.find(folder => folder.id === state.view)?.id;
  const data = item?.details || {};
  const media = item ? mediaFor(item) : {};
  const mediaOptions = Object.entries(mediaTypes).slice(1).map(([key, name]) =>
    '<option value="' + key + '"' + ((data.mediaType || "video") === key ? " selected" : "") + ">" + name + "</option>").join("");
  const headerAction = item ? "" :
    '<button class="secondary dialog-head-btn" type="button" data-action="import-collection">' + icon("library") + '<span>批量导入</span></button>';
  openDialog(item ? "编辑收藏" : "添加视频", '<form class="entry-form" id="entry-form">' +
    '<label>分享内容或视频链接<textarea autofocus name="link" maxlength="5000" placeholder="粘贴 Instagram 或抖音链接，或者添加本地文件…">' +
    escaped(item?.platform === "local" ? "" : item?.url) + '</textarea></label>' +
    '<div class="entry-quickbar">' +
    (typeof offlineRequest === "undefined"
      ? '<button type="button" class="secondary" id="read-post">' + icon("search") + '<span>读取原帖资料</span></button>' +
        '<button type="button" class="secondary" id="attach-post-video" hidden>补充视频文件</button>' : '') +
    '<button type="button" class="secondary" id="choose-entry-video">' + icon("plus") + '<span>本地文件</span></button>' +
    '<button type="button" class="secondary" id="suggest-entry">' + icon("sort") + '<span>智能分类</span></button>' +
    '</div>' +
    '<div class="entry-status-row"><span id="post-status" class="muted" role="status"></span><small id="suggest-file" class="muted">' +
    escaped(media.file?.name) + '</small></div>' +
    '<div id="entry-suggestions" class="suggestions" aria-live="polite" hidden></div>' +
    '<div class="fields"><label>标题<input name="title" maxlength="120" placeholder="选填，可自动读取" value="' +
    escaped(item?.title) + '"></label><label>发布日期<input type="date" name="publishedDate" value="' +
    escaped(publishedDay(data.publishedAt, item?.platform)) + '"><small class="field-hint">留空时显示添加日期</small></label></div>' +
    '<div class="fields"><div class="field-col"><div class="entry-label-action"><label for="entry-folder">分类</label>' +
    '<button class="text-button" data-organize="folders" type="button">新建或管理</button></div><select name="folder" id="entry-folder">' +
    folderOptions(selectedFolder) + '</select></div><div class="field-col"><div class="entry-label-action"><label for="entry-tags">标签</label>' +
    '<button class="text-button" data-organize="tags" type="button">管理</button></div>' +
    '<input id="entry-tags" name="tags" maxlength="494" placeholder="用逗号分隔" value="' +
    escaped(item?.tags.join("，")) + '"></div></div><div class="fields"><label>媒体类型<select name="mediaType">' +
    mediaOptions + '</select></label><label>博主<input name="author" maxlength="80" placeholder="@账号" value="' + escaped(data.author) +
    '"></label></div><details class="entry-extra"><summary><span>内容类型</span></summary>' +
    '<fieldset class="edit-kinds"><legend class="visually-hidden">内容类型</legend>' + materialKinds.map(kind =>
      '<label class="inline-check"><input type="checkbox" name="kinds" value="' + escaped(kind) + '"' +
      (data.kinds?.includes(kind) ? " checked" : "") + '>' + escaped(kind) + '</label>').join("") + '</fieldset></details>' +
    '<details class="entry-extra"><summary><span>素材文件、封面与原帖资料</span></summary><div class="entry-form">' +
    '<label>媒体文件<input name="asset" type="file" accept="video/mp4,video/webm,video/ogg,image/jpeg,image/png,image/webp,image/gif,image/avif">' +
    (media.file ? '<span class="muted">当前文件 ' + escaped(media.file.name) + '</span>' : "") + '</label>' +
    '<label>封面文件<input name="poster" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif"></label>' +
    (media.file || media.posterUrl ? '<label class="inline-check"><input name="clearMedia" type="checkbox">移除之前附上的文件</label>' : "") +
    '<label>媒体直链<input type="url" name="mediaUrl" placeholder="可选，HTTPS 视频或图片文件地址" value="' + escaped(data.mediaUrl) + '"></label>' +
    '<label>封面直链<input type="url" name="coverUrl" value="' + escaped(data.coverUrl) + '"></label>' +
    '<label>博主主页<input type="url" name="authorUrl" value="' + escaped(data.authorUrl) + '"></label>' +
    '<div class="fields"><label>账号<input name="authorHandle" maxlength="80" value="' + escaped(data.authorHandle) +
    '"></label><label>头像地址<input type="url" name="authorAvatar" value="' + escaped(data.authorAvatar) + '"></label></div>' +
    '<label>原帖文字<textarea name="caption" maxlength="3500">' + escaped(data.caption) + '</textarea></label>' +
    '<p class="field-hint">上传的文件存于当前浏览器。单独粘贴原帖链接可保存收藏，附上媒体后可在站内播放与下载。</p></div></details>' +
    '<label>备注<textarea name="note" maxlength="2000" placeholder="记下你想留住的片段…">' +
    escaped(item?.note) + '</textarea></label><p class="form-error" role="alert" hidden></p><div class="dialog-actions">' +
    (item ? '<button class="text-button danger" type="button"' + buttonAttrs("remove", item.id) + '>取消收藏</button>' : '') +
    '<button class="secondary" type="button" data-action="close">取消</button>' +
    '<button class="primary" type="submit">保存收藏</button></div></form>', headerAction);
  const entry = byId("entry-form");
  const attach = byId("attach-post-video");
  const chooseVideo = () => {
    entry.elements.asset.closest("details").open = true;
    entry.elements.asset.focus();
    entry.elements.asset.click();
  };
  byId("choose-entry-video").addEventListener("click", chooseVideo);
  attach?.addEventListener("click", chooseVideo);
  bindSuggestions(entry, media.file);
  let platformMedia = data.platformMedia ? data.mediaUrl : "";
  let lookup;
  let publicationEdited = false;
  entry.elements.publishedDate.addEventListener("input", () => { publicationEdited = true; });
  let lastKey = parseLink(entry.elements.link.value)?.key;
  const autofilled = new Map();
  const prefill = (key, value) => {
    const field = entry.elements[key];
    if (!value || (field.value && field.value !== autofilled.get(key))) return;
    field.value = value;
    autofilled.set(key, field.value);
  };
  entry.elements.link.addEventListener("input", () => {
    const key = parseLink(entry.elements.link.value)?.key;
    if (key === lastKey) return;
    lastKey = key;
    for (const [field, old] of autofilled) {
      if (entry.elements[field].value === old) entry.elements[field].value = "";
    }
    autofilled.clear();
    if (platformMedia !== data.mediaUrl) platformMedia = "";
    const status = byId("post-status");
    if (status) status.textContent = "";
    if (attach) attach.hidden = true;
  });
  function getPost(link) {
    if (lookup?.key !== link.key) {
      lookup = { key: link.key, result: request("/resolve", "POST", { url: link.url }).catch(error => ({ lookupError: error.message })) };
    }
    return lookup.result;
  }
  byId("read-post")?.addEventListener("click", async event => {
    const button = event.currentTarget;
    const status = byId("post-status");
    const link = parseLink(entry.elements.link.value);
    if (!link || link.platform === "local") {
      status.textContent = "请先输入有效的原帖链接。";
      return;
    }
    lookup = undefined;
    button.disabled = true;
    const shared = shareDetails(entry.elements.link.value, link.platform);
    for (const key of ["title", "author"]) prefill(key, shared[key]);
    status.textContent = shared.title || shared.author ? "已识别分享文案，正在读取原帖…" : "正在读取平台公开资料…";
    try {
      const post = await getPost(link);
      if (!entry.isConnected || parseLink(entry.elements.link.value)?.key !== link.key) return;
      for (const [key, value] of [["title", post.title], ["author", post.author], ["authorUrl", post.authorUrl],
        ["authorAvatar", post.authorAvatar], ["authorHandle", post.authorHandle],
        ["caption", post.caption], ["coverUrl", post.cover]]) prefill(key, value);
      if (!publicationEdited) prefill("publishedDate", publishedDay(post.publishedAt, link.platform));
      if (post.video && !entry.elements.mediaUrl.value) {
        prefill("mediaUrl", post.video);
        platformMedia = post.video;
        entry.elements.mediaType.value = "video";
      }
      const missing = [["标题", post.title], ["博主", post.author], ["头像", post.authorAvatar],
        ["原帖正文", post.caption], ["封面", post.cover], ["可播放视频", post.video]]
        .filter(([, value]) => !value).map(([label]) => label);
      const fromShare = (shared.title && !post.title) || (shared.author && !post.author);
      status.textContent = post.lookupError ?
        (fromShare ? "已从分享文案填入可用资料。" + post.lookupError : post.lookupError) :
        missing.length ? (fromShare ? "已从分享文案填入可用资料。" : "") +
          "此次读取未返回" + missing.join("、") + "。可保存已取得的资料。" : "已读取原帖资料、博主头像和视频。";
      attach.hidden = Boolean(entry.elements.mediaUrl.value || entry.elements.asset.files.length || media.playable);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
  entry.addEventListener("submit", event => {
    preparedSubmit(event, async fields => {
      const asset = fields.get("asset");
      const poster = fields.get("poster");
      const raw = fields.get("link").trim();
      const link = raw ? parseLink(raw) : item?.platform === "local" ? parseLink(item.url) :
        asset.size ? parseLink("clip-local:" + crypto.randomUUID()) : null;
      if (!link || (raw && link.platform === "local")) throw new Error("请输入有效的原帖链接，或添加本地文件。");
      if (link.platform === "local" && !asset.size && fields.has("clearMedia")) throw new Error("请添加替换文件，或取消收藏以移除本地素材。");
      const changes = fields.has("clearMedia") ? { file: null, poster: null } : {};
      let mediaType = fields.get("mediaType");
      if (!item && mediaType === "video" && link.url.includes("/note/")) mediaType = "image";
      if (!asset.size && media.file && !fields.has("clearMedia")) {
        mediaType = media.file.type.startsWith("video/") ? "video" : "image";
      }
      if (asset.size) {
        if (!/^(video\/(mp4|webm|ogg)|image\/(jpeg|png|webp|gif|avif))$/.test(asset.type)) throw new Error("请选择支持的视频或图片格式。");
        if (asset.size > 200 * 1024 * 1024) throw new Error("素材文件最大支持 200 MB。");
        mediaType = asset.type.startsWith("video/") ? "video" : "image";
        changes.file = asset;
        changes.poster = mediaType === "video" && !poster.size ? await inspectVideo(asset) : null;
      }
      if (poster.size) {
        if (poster.size > 12 * 1024 * 1024 || !/^image\/(jpeg|png|webp|gif|avif)$/.test(poster.type)) throw new Error("请选择 12 MB 以内的图片封面。");
        changes.poster = poster;
      }
      const shared = shareDetails(fields.get("link"), link.platform);
      const canResolve = link.platform !== "local" && typeof offlineRequest === "undefined" && !asset.size && !media.src &&
        !fields.get("mediaUrl").trim() && mediaType === "video" && (!item || lookup?.key === link.key);
      if (canResolve && !lookup) byId("post-status").textContent = "正在检查原帖资料…";
      const post = lookup?.key === link.key ? await lookup.result : canResolve ? await getPost(link) : null;
      if (post?.video) platformMedia = post.video;
      const title = fields.get("title").trim() || post?.title || shared.title ||
        (link.platform === "local" ? asset.name.replace(/\.[^.]+$/, "").slice(0, 120) : "");
      const tags = enteredTags(fields.get("tags"));
      const folderId = fields.get("folder");
      const mediaUrl = fields.get("mediaUrl").trim() || post?.video || "";
      const day = fields.get("publishedDate");
      const originalPublication = [post?.publishedAt, data.publishedAt].find(value => value && publishedDay(value, link.platform) === day);
      const details = normalizeDetails({ ...Object.fromEntries(fields), mediaType, kinds: fields.getAll("kinds"),
        author: fields.get("author").trim() || post?.author || shared.author,
        authorUrl: fields.get("authorUrl").trim() || post?.authorUrl || "",
        authorAvatar: fields.get("authorAvatar").trim() || post?.authorAvatar || "",
        authorHandle: fields.get("authorHandle").trim() || post?.authorHandle || "",
        caption: fields.get("caption").trim() || post?.caption || "",
        coverUrl: fields.get("coverUrl").trim() || post?.cover || "",
        publishedAt: originalPublication || day || (publicationEdited ? "" : post?.publishedAt),
        mediaUrl, platformMedia: Boolean(platformMedia && mediaUrl === platformMedia) });
      for (const key of ["mediaUrl", "coverUrl", "authorUrl", "authorAvatar"]) {
        if (fields.get(key).trim() && !details[key]) throw new Error("素材和主页地址须使用 HTTPS。");
      }
      const body = { url: post?.url || link.url, title, folder: folderId, tags, note: fields.get("note"), details };
      const { item: saved } = await request(item ? "/items/" + item.id : "/items", item ? "PUT" : "POST", body);
      state.items = [saved, ...state.items.filter(entry => entry.id !== saved.id)];
      let assetError = false;
      if (Object.keys(changes).length) {
        try { await saveMedia(saved.id, changes); }
        catch {
          if (link.platform === "local" && !item) {
            const reverted = await request("/items/" + saved.id, "DELETE").then(() => true, () => false);
            if (reverted) {
              state.items = state.items.filter(entry => entry.id !== saved.id);
              throw new Error("文件写入失败，本次未保存。请检查浏览器存储空间后重试。");
            }
          }
          assetError = true;
        }
      }
      if (!item) {
        state.view = saved.folder || "inbox";
        clearFilters();
      }
      closeOverlay();
      render();
      writeRoute(true);
      toast(assetError ? "收藏已保存。文件写入失败，可在编辑处重试。" : item ? "收藏已更新" :
        mediaType === "video" && !mediaFor(saved).playable ? "原帖已收藏。可在编辑中补充视频文件。" : "素材已收藏");
    });
  });
}

function importCollection() {
  if (!state.ready) return toast("收藏库暂时不可用。");
  const online = typeof offlineRequest === "undefined";
  const selected = state.folders.find(folder => folder.id === state.view)?.id;
  openDialog("批量导入收藏", '<form class="entry-form" id="batch-form">' +
    '<label>收藏清单<input type="file" name="source" accept=".json,.txt,.csv,.html,.htm"></label>' +
    '<label>或粘贴链接<textarea name="urls" rows="5" placeholder="支持 Instagram 和抖音，每行一个原帖链接"></textarea></label>' +
    '<label>导入到分类<select name="folder">' + folderOptions(selected) + '</select></label>' +
    (online ? '<label class="inline-check"><input type="checkbox" name="readPosts" checked>尝试补全原帖资料与视频地址</label>' : '') +
    '<p class="muted"><small>Instagram 可使用解压后的 saved_posts.json。选择只包含收藏的文件。</small></p>' +
    '<p class="muted" id="batch-progress" role="status" hidden></p>' +
    '<label id="batch-failed" hidden>未保存的链接<textarea readonly rows="3"></textarea></label>' +
    '<p class="form-error" role="alert" hidden></p><div class="dialog-actions">' +
    '<button type="button" class="secondary" id="pause-batch" hidden>暂停</button>' +
    '<button type="button" class="secondary" id="view-batch" hidden>查看收藏</button>' +
    '<button type="submit" class="primary">开始导入</button></div></form>');
  const form = byId("batch-form");
  const progress = byId("batch-progress");
  const pause = byId("pause-batch");
  const result = byId("batch-failed");
  const view = byId("view-batch");
  form.addEventListener("submit", event => preparedSubmit(event, async fields => {
    const source = fields.get("source");
    if (source.size > 5 * 1024 * 1024 || fields.get("urls").length > 5 * 1024 * 1024) {
      throw new Error("请选择 5 MB 以内的收藏清单，或分批粘贴链接。");
    }
    const sources = [...collectionLinks(fields.get("urls")), ...collectionLinks(await source.text())];
    const links = [...new Map(sources.map(link => [link.key, link])).values()];
    if (!links.length) throw new Error("未找到有效的 Instagram 或抖音原帖链接。");
    const folder = fields.get("folder");
    const seen = new Set(state.items.map(item => parseLink(item.url)?.key));
    const readPosts = online && fields.has("readPosts");
    const failed = [];
    const counts = { checked: 0, saved: 0, skipped: 0, video: 0 };
    let paused = false;
    const active = () => form.isConnected && dialog.open;
    const update = () => {
      progress.textContent = "已处理 " + counts.checked + " / " + links.length +
        " · 新增 " + counts.saved + " · 跳过重复 " + counts.skipped +
        " · 取得视频地址 " + counts.video + (failed.length ? " · 保存失败 " + failed.length : "");
    };
    progress.hidden = false;
    result.hidden = true;
    view.hidden = true;
    pause.hidden = false;
    pause.disabled = false;
    pause.onclick = () => {
      paused = true;
      pause.disabled = true;
      progress.textContent += " · 正在暂停";
    };
    update();
    try {
      for (const link of links) {
        if (paused || !active()) break;
        if (seen.has(link.key)) {
          counts.checked++;
          counts.skipped++;
          update();
          continue;
        }
        const post = readPosts ? await request("/resolve", "POST", { url: link.url }).catch(() => null) : null;
        if (paused || !active()) break;
        const canonical = post?.url ? parseLink(post.url) || link : link;
        try {
          if (seen.has(canonical.key)) {
            counts.skipped++;
          } else {
            const savedData = link.exportData;
            const { item } = await request("/items", "POST", {
              url: canonical.url, title: post?.title || savedData?.title || "", note: "", tags: savedData?.tags || [], folder,
              details: normalizeDetails({ ...post, mediaType: importedMediaType(link, post),
                author: post?.author || savedData?.author, authorAvatar: post?.authorAvatar || savedData?.authorAvatar,
                publishedAt: post?.publishedAt || savedData?.publishedAt, mediaUrl: post?.video,
                coverUrl: post?.cover || savedData?.coverUrl, platformMedia: Boolean(post?.video) })
            });
            state.items.unshift(item);
            seen.add(parseLink(item.url)?.key);
            counts.saved++;
            if (post?.video) counts.video++;
          }
        } catch (error) {
          if (error.status === 409 || error.message === "这条视频已经收藏过了。") counts.skipped++;
          else failed.push(link.url);
        }
        seen.add(link.key);
        counts.checked++;
        update();
      }
    } finally {
      render();
      if (active()) {
        pause.hidden = true;
        update();
        if (paused) progress.textContent += " · 已暂停，重新开始会跳过已导入的收藏。";
        if (failed.length) {
          result.querySelector("textarea").value = failed.join("\n");
          result.hidden = false;
        }
        view.hidden = !(counts.saved || counts.skipped);
        view.onclick = () => { closeOverlay(true); go(folder || "inbox"); };
      }
    }
  }));
}

async function preparedSubmit(event, save, form = event.currentTarget) {
  event.preventDefault();
  const error = form.querySelector(".form-error");
  const buttons = [...form.querySelectorAll('[type="submit"]')];
  if (buttons.some(button => button.disabled)) return;
  error.hidden = true;
  buttons.forEach(button => { button.disabled = true; });
  try {
    await save(new FormData(form));
  } catch (reason) {
    error.textContent = reason.message;
    error.hidden = false;
  } finally {
    buttons.forEach(button => { button.disabled = false; });
  }
}

function updateFolderSelect(selected) {
  const select = byId("entry-folder");
  if (select) select.innerHTML = folderOptions(selected ?? select.value);
}

function openOrganizer(mode) {
  if (!state.ready) return toast("收藏库暂时不可用。");
  const folders = mode === "folders";
  organizer.querySelectorAll("[data-organize]").forEach(button =>
    button.setAttribute("aria-pressed", String(button.dataset.organize === mode)));
  const rows = folders ? state.folders.map(folder => ({ id: folder.id, name: folder.name,
    count: state.items.filter(item => item.folder === folder.id).length })) :
    libraryTags().map(([name, count]) => ({ id: name, name, count }));
  const noun = folders ? "分类" : "标签";
  const formError = '<p class="form-error" role="alert" hidden></p>';
  const existing = rows.map(row => '<form class="entry-form organizer-row" data-organizer-id="' + escaped(row.id) + '">' +
    '<label><span>' + row.count + ' 条收藏</span><input name="name" aria-label="' + noun + ' ' + escaped(row.name) +
    '" required maxlength="' + (folders ? 40 : 32) + '" value="' + escaped(row.name) + '"></label>' +
    '<button class="secondary" type="submit" value="rename">改名</button>' +
    '<button class="text-button" type="submit" value="remove" formnovalidate>移除</button>' + formError + '</form>').join("");
  const content = byId("organizer-content");
  content.innerHTML = '<div class="organizer-list">' + (folders ?
    '<form class="entry-form organizer-row"><label>新分类<input name="name" required maxlength="40" placeholder="例如：剪辑灵感"></label>' +
    '<button class="primary" type="submit">新建分类</button>' + formError + '</form>' :
    '<p class="muted">在收藏的编辑表单添加标签。这里的改名和移除会更新所有使用该标签的收藏。</p>') +
    (existing || '<p class="muted">还没有' + noun + '</p>') + '</div>';
  content.onsubmit = event => {
    const form = event.target;
    if (!form.matches("form")) return;
    const id = form.dataset.organizerId;
    const remove = event.submitter?.value === "remove";
    if (remove && !window.confirm(folders ? "移除这个分类？其中的收藏会移到「待整理」。" :
      "从所有使用此标签的收藏中移除它？")) {
      event.preventDefault();
      return;
    }
    preparedSubmit(event, async fields => {
      const name = fields.get("name").trim();
      let selected;
      if (folders) {
        const path = "/folders" + (id ? "/" + id : "");
        const result = await request(path, remove ? "DELETE" : id ? "PATCH" : "POST", remove ? undefined : { name });
        if (!id) selected = result.folder.id;
        if (remove && state.view === id) state.view = "inbox";
      } else {
        const replacement = remove ? null : name.replace(/^#+/, "").trim();
        await request("/tags", "PATCH", { tag: id, replacement });
        if (state.tag === id) state.tag = replacement || "";
        const tags = byId("entry-tags");
        if (tags) tags.value = [...new Set(enteredTags(tags.value).map(tag => tag === id ? replacement : tag).filter(Boolean))].join("，");
      }
      const library = await request();
      state.items = library.items;
      state.folders = library.folders;
      updateFolderSelect(selected);
      render();
      writeRoute(true);
      openOrganizer(mode);
    }, form);
  };
  if (!organizer.open) organizer.showModal();
}

function removeItem(item) {
  if (removeDialog.open) return;
  const video = byId("video");
  const resume = Boolean(video && !video.paused);
  const index = state.mode === "short" ? state.queue.findIndex(entry => entry.id === item.id) : -1;
  const form = byId("remove-form");
  const pending = () => form.querySelector('[type="submit"]').disabled;
  let removed = false;
  if (resume) video.pause();
  byId("remove-item-title").textContent = titleOf(item);
  form.querySelector(".form-error").hidden = true;
  byId("keep-collection").onclick = () => { if (!pending()) removeDialog.close(); };
  removeDialog.oncancel = event => { if (pending()) event.preventDefault(); };
  removeDialog.onclose = () => {
    if (resume && !removed && byId("video") === video) video.play().catch(() => {});
  };
  form.onsubmit = event => preparedSubmit(event, async () => {
    await request("/items/" + item.id, "DELETE");
    await saveMedia(item.id, { file: null, poster: null }).catch(() => {});
    state.items = state.items.filter(entry => entry.id !== item.id);
    state.queue = state.queue.filter(entry => entry.id !== item.id);
    attemptedPlayback.delete(item.id);
    removed = true;
    removeDialog.close();
    render();
    if (index !== -1 && state.queue.length) shortVideo(state.queue[Math.min(index, state.queue.length - 1)], true);
    else {
      closeOverlay(true);
      writeRoute(true);
    }
    toast("已取消收藏");
  });
  removeDialog.showModal();
}

let toastTimer;
function toast(message) {
  const target = byId(dialog.open ? "dialog-toast" : "toast");
  byId(dialog.open ? "toast" : "dialog-toast").hidden = true;
  target.textContent = message;
  target.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { target.hidden = true; }, 3400);
}

function clearFilters() {
  state.platform = "all";
  state.tag = "";
  state.media = "all";
  state.author = "";
  state.kinds = [];
  state.query = "";
  state.sort = "new";
  state.limit = 36;
  byId("query").value = "";
}

function go(view) {
  if (["all", "playable"].includes(view) && ["all", "playable"].includes(state.view)) state.limit = 36;
  else clearFilters();
  state.view = view;
  byId("folder-control").open = false;
  render();
  writeRoute();
}

function refreshFilters() {
  state.limit = 36;
  render();
  writeRoute();
}

function runSearch(text) {
  state.query = text.trim();
  state.sort = state.query ? "relevance" : "new";
  state.tag = "";
  byId("query").value = state.query;
  refreshFilters();
}

const frameDialog = byId("frame-dialog");
let frameSession;
async function updateFrame(position) {
  const session = frameSession;
  if (!session || session.busy) return;
  session.busy = true;
  const controls = ["frame-back", "frame-forward", "frame-save"].map(byId);
  controls.forEach(control => { control.disabled = true; });
  byId("frame-status").textContent = "正在读取画面…";
  try {
    await seekMedia(session.video, position);
    const blob = await frameBlob(session.video);
    if (frameSession !== session) return;
    if (session.url) URL.revokeObjectURL(session.url);
    session.url = URL.createObjectURL(blob);
    session.blob = blob;
    byId("frame-image").src = session.url;
    byId("frame-status").textContent = session.video.currentTime.toFixed(2) + " 秒 · " +
      session.video.videoWidth + " × " + session.video.videoHeight;
  } catch (error) {
    if (frameSession === session) byId("frame-status").textContent = error.message;
  } finally {
    session.busy = false;
    if (frameSession === session) {
      controls.forEach(control => { control.disabled = false; });
      byId("frame-save").disabled = !session.blob;
    }
  }
}

function showFrame() {
  const video = byId("video");
  if (!video || video.readyState < 2) return toast("请等待视频画面加载。");
  const wasPlaying = !video.paused;
  video.pause();
  frameSession = { video, wasPlaying };
  byId("frame-image").removeAttribute("src");
  frameDialog.showModal();
  updateFrame(video.currentTime);
}

function frameClosed() {
  const session = frameSession;
  if (!session) return;
  if (session.url) URL.revokeObjectURL(session.url);
  frameSession = null;
  if (session.wasPlaying && session.video.isConnected) session.video.play().catch(() => {});
}

function fileName(item, blob) {
  const type = new Map([
    ["video/mp4", "mp4"], ["video/webm", "webm"], ["video/ogg", "ogv"], ["image/jpeg", "jpg"],
    ["image/png", "png"], ["image/webp", "webp"], ["image/gif", "gif"], ["image/avif", "avif"]
  ]);
  return (titleOf(item).replace(/[\\/:*?"<>|]/g, "-").slice(0, 100) || "帧库素材") +
    "." + (type.get(blob.type.split(";")[0]) || "bin");
}

async function downloadItem(item, report = toast) {
  const media = mediaFor(item);
  if (!media.src) throw new Error("这条收藏尚未附上可下载的媒体。");
  let blob = media.file;
  if (!blob) {
    report("正在读取媒体…");
    const response = await fetch(media.src, { signal: AbortSignal.timeout(45000) });
    if (!response.ok) throw new Error("读取媒体失败，请检查地址后重试。");
    const type = response.headers.get("Content-Type") || "";
    if (!/^(video|image)\//.test(type) || !response.body) {
      response.body?.cancel().catch(() => {});
      throw new Error("这个地址没有返回视频或图片文件。");
    }
    const mb = 1024 * 1024;
    const total = Number(response.headers.get("Content-Length")) || 0;
    const reader = response.body.getReader();
    let received = 0;
    const parts = [];
    try {
      if (total > mb * 200) throw new Error("媒体文件超过 200 MB。");
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > mb * 200) throw new Error("媒体文件超过 200 MB。");
        parts.push(value);
        report("正在下载 " + (received / mb).toFixed(1) + (total ? " / " + (total / mb).toFixed(1) : "") + " MB");
      }
    } finally {
      reader.cancel().catch(() => {});
    }
    blob = new Blob(parts, { type });
  }
  downloadBlob(blob, fileName(item, blob));
  report("已交给浏览器保存。");
  return blob;
}

function downloads() {
  openDialog("下载素材", '<form class="entry-form" id="download-form">' +
    '<label>分享链接或媒体直链<textarea name="value" required autofocus maxlength="5000" placeholder="粘贴 Instagram、抖音分享文本或 HTTPS 媒体直链…"></textarea></label>' +
    '<p class="field-hint">已附上媒体的收藏可直接下载；仅有原帖链接时，可打开原帖或在收藏中补充文件。</p>' +
    '<p class="form-error" role="alert" hidden></p><p id="download-status" class="dialog-status" role="status"></p><div id="download-result" class="detail-actions"></div>' +
    '<div class="dialog-actions"><button type="button" class="secondary" data-action="close">取消</button>' +
    '<button type="submit" class="primary">' + icon("download") + '<span>开始下载</span></button></div></form>');
  byId("download-form").addEventListener("submit", event => preparedSubmit(event, async fields => {
    const status = byId("download-status");
    const result = byId("download-result");
    status.textContent = "";
    result.replaceChildren();
    const value = fields.get("value").trim();
    const link = parseLink(value);
    const saved = link && state.items.find(entry => parseLink(entry.url)?.key === link.key);
    let item = saved;
    if (link && !mediaFor(item || { id: "" }).src && typeof offlineRequest === "undefined") {
      status.textContent = "正在读取平台公开资料…";
      const post = await request("/resolve", "POST", { url: link.url }).catch(() => null);
      if (post?.video) item = { id: "", title: post.title, details: { mediaType: "video", mediaUrl: post.video, platformMedia: true } };
    }
    if (link && (!item || !mediaFor(item).src)) {
      status.textContent = "原帖未返回本站可读取的媒体文件。";
      result.innerHTML = original({ url: link.url }) + (item
        ? '<button class="secondary"' + buttonAttrs("edit", item.id) + '>补充媒体</button>'
        : '<button class="secondary" data-action="save-resolved">保存到收藏</button>');
      result.dataset.url = link.url;
      return;
    }
    const direct = normalizeDetails({ mediaUrl: value }).mediaUrl;
    if (!item && !direct) throw new Error("请粘贴 Instagram、抖音分享链接或有效的 HTTPS 媒体文件地址。");
    try {
      const blob = await downloadItem(item || {
        id: "", title: "帧库素材", details: { mediaType: "video", mediaUrl: direct }
      }, message => { status.textContent = message; });
      const again = document.createElement("button");
      again.type = "button";
      again.className = "secondary";
      again.textContent = "再次保存";
      again.addEventListener("click", () => downloadBlob(blob, fileName(item || { title: "帧库素材" }, blob)));
      result.append(again);
    } catch (error) {
      status.textContent = "";
      if (link) result.innerHTML = original({ url: link.url });
      else if (direct && !item) result.innerHTML = original({ url: direct }, "打开媒体地址");
      throw new Error(error.message === "Failed to fetch" ? "浏览器无法从此地址读取文件，请打开媒体地址或附上本地文件。" : error.message);
    }
  }));
}

async function setStar(item, button) {
  button.disabled = true;
  try {
    const { item: saved } = await request("/items/" + item.id, "PATCH", { starred: !item.starred });
    state.items = state.items.map(entry => entry.id === saved.id ? saved : entry);
    render();
    document.querySelector('[data-action="star"][data-id="' + saved.id + '"]')?.focus({ preventScroll: true });
    toast(saved.starred ? "已添加星标" : "已取消星标");
  } catch (error) {
    toast(error.message);
    button.disabled = false;
  }
}

document.querySelectorAll("[data-icon]").forEach(element => { element.innerHTML = icon(element.dataset.icon); });
byId("add").addEventListener("click", () => edit());
byId("close-organizer").addEventListener("click", () => organizer.close());
byId("density").addEventListener("click", () => {
  state.compact = !state.compact;
  localStorage.setItem("clip-compact", String(state.compact));
  render();
});
byId("random").addEventListener("click", () => startShort());
byId("query").addEventListener("input", event => { byId("clear-search").hidden = !event.target.value; });
byId("search-form").addEventListener("submit", event => { event.preventDefault(); runSearch(byId("query").value); });
byId("clear-search").addEventListener("click", () => { runSearch(""); byId("query").focus(); });
byId("sort").addEventListener("change", event => { state.sort = event.target.value; refreshFilters(); });
byId("clear-filters").addEventListener("click", () => { state.view = "all"; clearFilters(); refreshFilters(); });
byId("toggle-filters").addEventListener("click", event => {
  const panel = byId("advanced-filters");
  panel.hidden = !panel.hidden;
  event.currentTarget.setAttribute("aria-expanded", !panel.hidden);
});
byId("author-query").addEventListener("input", () => renderAuthors(state.items));
byId("downloads").addEventListener("click", downloads);
byId("close-frame").addEventListener("click", () => frameDialog.close());
byId("frame-back").addEventListener("click", () => updateFrame(frameSession.video.currentTime - 0.1));
byId("frame-forward").addEventListener("click", () => updateFrame(frameSession.video.currentTime + 0.1));
byId("frame-save").addEventListener("click", () => {
  if (!frameSession?.blob) return;
  downloadBlob(frameSession.blob, "帧库画面-" + frameSession.video.currentTime.toFixed(2) + "s.png");
  byId("frame-status").textContent += " · 已交给浏览器保存 PNG";
});
frameDialog.addEventListener("close", frameClosed);
dialog.addEventListener("cancel", event => { event.preventDefault(); closeOverlay(); });
window.addEventListener("popstate", () => { const params = readRoute(); render(); restoreOverlay(params); });
byId("export").addEventListener("click", async () => {
  try {
    const { items, folders } = await request();
    const payload = JSON.stringify({ version: 1, exported: new Date().toISOString(), items, folders }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "帧库-收藏备份-" + new Date().toISOString().slice(0, 10) + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("已导出收藏资料。附加的本地媒体需另存。");
  } catch (error) {
    toast(error.message);
  }
});
document.addEventListener("keydown", event => {
  if (removeDialog.open || organizer.open) return;
  const inField = event.target.matches("input, textarea, select, [contenteditable]");
  if (event.key === "/" && !dialog.open && !inField && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    byId("query").focus();
  }
  if (event.key === "Escape" && byId("folder-control").open && !dialog.open) {
    byId("folder-control").open = false;
    byId("folder-control").querySelector("summary").focus();
  }
  if (dialog.open && !frameDialog.open && state.detailId && !inField &&
    (["ArrowLeft", "ArrowRight"].includes(event.key) || state.mode === "short" && ["ArrowUp", "ArrowDown"].includes(event.key))) {
    event.preventDefault();
    stepDetail(["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1);
  }
  if (dialog.open && !frameDialog.open && state.detailId && !inField &&
    !event.target.closest("button, a") && event.key === " " && byId("toggle-play")) {
    event.preventDefault();
    byId("toggle-play").click();
  }
});
let lastWheel = 0;
let touchStart;
dialog.addEventListener("wheel", event => {
  if (state.mode !== "short" || frameDialog.open || Math.abs(event.deltaY) < 31 || event.ctrlKey) return;
  event.preventDefault();
  if (performance.now() - lastWheel < 600) return;
  lastWheel = performance.now();
  stepDetail(event.deltaY > 0 ? 1 : -1);
}, { passive: false });
dialog.addEventListener("touchstart", event => {
  touchStart = state.mode === "short" && event.touches.length === 1 &&
    !event.target.closest("button, a, input, select, summary") ? event.changedTouches[0] : null;
}, { passive: true });
dialog.addEventListener("touchend", event => {
  const start = touchStart;
  touchStart = null;
  if (!start || state.mode !== "short") return;
  const end = event.changedTouches[0];
  const delta = start.clientY - end.clientY;
  if (Math.abs(delta) > 54 && Math.abs(delta) > Math.abs(start.clientX - end.clientX) * 1.3) {
    if (event.cancelable) event.preventDefault();
    stepDetail(delta > 0 ? 1 : -1);
  }
}, { passive: false });
dialog.addEventListener("touchcancel", () => {
  touchStart = null;
}, { passive: true });
document.addEventListener("error", event => {
  if (event.target.matches?.("img[data-author-avatar]")) event.target.hidden = true;
}, true);
document.addEventListener("click", event => {
  if (!event.target.closest("#folder-control")) byId("folder-control").open = false;
  const clickedMenu = event.target.closest(".card-menu, .cover-label-more");
  for (const menu of document.querySelectorAll(".card-menu[open], .cover-label-more[open]")) {
    if (menu !== clickedMenu || event.target.closest(".card-menu-panel, .cover-label-panel")) menu.open = false;
  }
  const organization = event.target.closest("[data-organize]");
  if (organization) {
    openOrganizer(organization.dataset.organize);
    return;
  }
  const control = event.target.closest("[data-view], [data-platform], [data-tag], [data-action], [data-queue], [data-media], [data-kind], [data-author-filter], [data-author-page], [data-artist-media]");
  if (!control) return;
  const { view, platform, tag, action, id, queue, media, kind, authorFilter, authorPage, artistMedia } = control.dataset;
  if (view) go(view);
  if (queue) startShort(null, queue);
  if (platform) {
    state.platform = platform;
    refreshFilters();
    byId("platforms").querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }
  if (media) { state.media = media; refreshFilters(); }
  if (kind) {
    state.kinds = kind === "all" ? [] : state.kinds.includes(kind) ? state.kinds.filter(value => value !== kind) : [...state.kinds, kind];
    refreshFilters();
  }
  if (authorFilter) { state.author = authorFilter === "all" ? "" : authorFilter; refreshFilters(); }
  if (authorPage) artistPage(authorPage);
  if (artistMedia) artistPage(state.artist, artistMedia, { trail: state.artistTrail, replace: true });
  if (tag) {
    if (dialog.open) {
      const inShort = state.mode === "short" || state.returnShort;
      closeOverlay(true);
      runSearch(tag);
      if (inShort) startShort();
    } else {
      state.tag = state.tag === tag ? "" : tag;
      refreshFilters();
    }
  }
  if (action === "close") closeOverlay();
  if (action === "add") edit();
  if (action === "import-collection") importCollection();
  if (action === "clear") { state.view = "all"; clearFilters(); refreshFilters(); }
  if (action === "more") { state.limit += 36; render(); }
  if (action === "search-focus") byId("query").focus();
  if (action === "random") startShort();
  if (action === "reshuffle") startShort(state.detailId);
  if (action === "frame") showFrame();
  if (action === "resolve-playback") resolvePlayback(state.items.find(entry => entry.id === state.detailId), true);
  if (action === "return-short") {
    const item = state.queue.find(entry => entry.id === state.returnShort);
    if (item) shortVideo(item);
  }
  if (action === "return-artist") artistPage(state.returnArtist, "all", { trail: state.artistTrail });
  if (action === "related-back") {
    const previous = state.relatedBack.pop();
    const item = state.items.find(entry => entry.id === previous);
    if (item) detail(item, { returnShort: state.returnShort, returnArtist: state.returnArtist });
  }
  if (action === "artist-back") {
    const trail = state.artistTrail;
    const item = state.items.find(entry => entry.id === trail?.id);
    if (item && trail.mode === "short") shortVideo(item);
    else if (item) detail(item);
    else closeOverlay();
  }
  if (action === "save-resolved") {
    const url = byId("download-result").dataset.url;
    edit();
    const field = byId("entry-form")?.elements.link;
    if (field) field.value = url;
  }
  if (action === "previous" || action === "next") stepDetail(action === "next" ? 1 : -1, action);
  const item = id && state.items.find(entry => entry.id === id);
  if (!item) return;
  if (action === "detail") { state.relatedBack = []; detail(item); }
  if (action === "short-detail") detail(item, { returnShort: state.detailId });
  if (action === "artist-item") detail(item, { returnArtist: state.artist });
  if (action === "related") {
    state.relatedBack.push(state.detailId);
    detail(item, { returnShort: state.returnShort, returnArtist: state.returnArtist });
  }
  if (action === "download-item") {
    control.disabled = true;
    downloadItem(item).catch(error => toast(error.message)).finally(() => { control.disabled = false; });
  }
  if (action === "edit") edit(item);
  if (action === "star") setStar(item, control);
  if (action === "remove") removeItem(item);
});

readRoute();
render();
load();
if (location.protocol !== "file:" && window.isSecureContext && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(error => console.warn("帧库安装服务启动失败", error));
  });
}
