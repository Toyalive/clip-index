import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { createSite } from "../server.js";
import { advertisedMedia, douyinPageMedia, instagramPageMedia, resolvePublicMedia, servePublicAsset } from "../public-media.js";
import { normalizeDetails, parseLink, platformVideoQueue, publicationDate, shareDetails } from "../web/links.js";
import { suggestFromText } from "../web/suggestions.js";
import { collectionLinks, importedMediaType } from "../web/batch-import.js";

const origin = "https://local.example";
const draft = { title: "", note: "", tags: [], folder: "" };

test("imports the Saved section and deduplicates original post links", () => {
  const instagram = collectionLinks(JSON.stringify({
    saved_saved_media: [
      { string_map_data: { "Saved on": { href: "https://instagram.com/reel/Test123/?igsh=123", timestamp: 1704067200 } } },
      { string_map_data: { "Saved on": { href: "https://www.instagram.com/reels/Test123/" } } }
    ],
    unrelated: ["https://www.instagram.com/p/IgnoreThis/"]
  }));
  assert.deepEqual(instagram.map(link => link.url), ["https://www.instagram.com/reel/Test123/"]);
  const mixed = collectionLinks('标题,链接\na,"https://www.douyin.com/video/7708419734886239507?source=test"\n' +
    '<a href="https://www.douyin.com/note/7708419734886239508">图集</a>\n' +
    'instagram.com/p/Test456/\nhttps://www.instagram.com.example.org/reel/BadExample/');
  assert.deepEqual(mixed.map(link => link.key), ["dy:7708419734886239507", "dy:7708419734886239508", "ig:Test456"]);
  assert.deepEqual(mixed.map(link => importedMediaType(link)), ["video", "image", "link"]);
  assert.equal(importedMediaType(mixed[2], { video: "https://cdninstagram.com/one.mp4" }), "video");
  const douyin = collectionLinks(JSON.stringify({ records: {
    watch_history: [{ url: "https://www.douyin.com/video/7708419734886239509" }],
    favorite_videos: [{ videoId: "7708419734886239508", title: "收藏图集", author: "作者",
      mediaType: "image", occurredAt: "2026-11-23", publishedAt: "2026-11-16", topics: ["#设计", "设计"] }]
  } }));
  assert.deepEqual(douyin.map(link => link.url), ["https://www.douyin.com/note/7708419734886239508"]);
  assert.equal(douyin[0].exportData.publishedAt, "2026-11-16");
  assert.deepEqual(douyin[0].exportData.tags, ["设计"]);
});

test("migrates existing collections and keeps metadata scoped to the owner", async () => {
  const sqlite = new DatabaseSync(":memory:");
  try {
    sqlite.exec(readFileSync(new URL("../drizzle/0000_library.sql", import.meta.url), "utf8"));
    sqlite.prepare("INSERT INTO items (id, owner, link_key, url, platform, title, tags, note, starred, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run("legacy", "owner", "ig:LEGACY", "https://www.instagram.com/reel/LEGACY/", "ig", "Old reel", "[]", "", 1, new Date().toISOString());
    sqlite.exec(readFileSync(new URL("../drizzle/0001_details.sql", import.meta.url), "utf8"));
    sqlite.exec(readFileSync(new URL("../drizzle/0002_folder_removal.sql", import.meta.url), "utf8"));
    const DB = { prepare: sql => ({ bind: (...values) => ({
      first: async () => sqlite.prepare(sql).get(...values),
      all: async () => ({ results: sqlite.prepare(sql).all(...values) })
    }) }) };
    const worker = createSite({});
    const call = async (path, { method = "GET", body, owner = "owner" } = {}) => {
      const response = await worker.fetch(new Request(origin + "/api/library" + path, {
        method, body: body ? JSON.stringify(body) : undefined,
        headers: { Origin: origin, "Content-Type": "application/json", "oai-authenticated-user-id": owner }
      }), { DB });
      return [response.status, await response.json()];
    };
    const [, previous] = await call("");
    assert.equal(previous.items[0].details.mediaType, "video");
    assert.equal(previous.items[0].starred, true);
    const douyin = "https://www.douyin.com/note/7000000000000000001";
    const [status, created] = await call("/items", { method: "POST", body: {
      ...draft, url: douyin, details: { mediaType: "image", author: "@作者", kinds: ["MV", "invalid"], caption: "caption" }
    } });
    assert.equal(status, 201);
    assert.equal(created.item.url, douyin);
    assert.deepEqual(created.item.details.kinds, ["MV"]);
    assert.equal(created.item.details.author, "作者");
    assert.equal((await call("/items", { method: "POST", body: { ...draft, url: douyin + "?share=1" } }))[0], 409);
    const id = created.item.id;
    const [, updated] = await call("/items/" + id, { method: "PUT", body: { ...draft, url: douyin, title: "更新" } });
    assert.equal(updated.item.details.caption, "caption");
    assert.equal(updated.item.title, "更新");
    assert.equal((await call("/items/" + id, { method: "PATCH", owner: "other", body: { starred: true } }))[0], 404);
    assert.equal((await call("/items/" + id, { method: "DELETE", owner: "other" }))[0], 404);
    assert.deepEqual((await call("", { owner: "other" }))[1].items, []);
    const [deleted, removed] = await call("/items/" + id, { method: "DELETE" });
    assert.equal(deleted, 200);
    assert.equal(removed.deleted, id);
    assert.deepEqual((await call(""))[1].items.map(item => item.id), ["legacy"]);
    const [, category] = await call("/folders", { method: "POST", body: { name: "剪辑" } });
    const folderId = category.folder.id;
    const folderPath = "/folders/" + folderId;
    const [localStatus, local] = await call("/items", { method: "POST", body: {
      ...draft, url: "clip-local:" + crypto.randomUUID(), folder: folderId, tags: ["旧名称", "新名称", "保留"]
    } });
    assert.equal(localStatus, 201);
    assert.equal(local.item.platform, "local");
    assert.equal((await call(folderPath, { method: "PATCH", owner: "other", body: { name: "越权" } }))[0], 404);
    assert.equal((await call(folderPath, { method: "PATCH", body: { name: "剪辑灵感" } }))[1].folder.name, "剪辑灵感");
    assert.equal((await call("/tags", { method: "PATCH", owner: "other", body: { tag: "旧名称", replacement: null } }))[1].affected, 0);
    assert.equal((await call("/tags", { method: "PATCH", body: { tag: "旧名称", replacement: "新名称" } }))[1].affected, 1);
    assert.equal((await call("/tags", { method: "PATCH", body: { tag: "保留", replacement: null } }))[1].affected, 1);
    assert.equal((await call(folderPath, { method: "DELETE", owner: "other" }))[0], 404);
    assert.equal((await call(folderPath, { method: "DELETE" }))[0], 200);
    const remaining = (await call(""))[1].items.find(item => item.id === local.item.id);
    assert.equal(remaining.folder, null);
    assert.deepEqual(remaining.tags, ["新名称"]);
    const [publicationUpdated, dated] = await call("/items/" + remaining.id, { method: "PUT", body: {
      ...draft, url: remaining.url, tags: remaining.tags, details: { ...remaining.details, publishedAt: "2026-11-16" }
    } });
    assert.equal(publicationUpdated, 200);
    assert.equal(dated.item.details.publishedAt, "2026-11-16");
    const [, undated] = await call("/items/" + remaining.id, { method: "PUT", body: {
      ...draft, url: remaining.url, tags: remaining.tags, details: { ...remaining.details, publishedAt: "" }
    } });
    assert.equal(undated.item.details.publishedAt, "");
    assert.equal(undated.item.created, local.item.created);
  } finally {
    sqlite.close();
  }
});

test("suggests categories and tags only when the supplied text gives a relevant signal", () => {
  assert.deepEqual(suggestFromText("项目剪辑 001.mp4"), null);
  assert.deepEqual(suggestFromText("这是一条 GitHub 编程入门教程"), {
    folder: "教程与工具", kind: "教程", tags: ["教程", "工具"]
  });
  assert.equal(suggestFromText("Music video on a soundstage")?.kind, "MV");
});

test("normalizes publication dates without using the saved date as a fallback", () => {
  assert.equal(publicationDate(1704067200), "2024-01-01T00:00:00.000Z");
  assert.equal(publicationDate("1704067200000"), "2024-01-01T00:00:00.000Z");
  assert.equal(publicationDate("2024-01-01T08:00:00+08:00"), "2024-01-01T00:00:00.000Z");
  assert.equal(publicationDate("2024-02-30"), "");
  assert.equal(normalizeDetails({ created: "2024-01-01" }).publishedAt, "");
});

test("normalizes both platforms and rejects unsafe direct URLs", () => {
  assert.equal(parseLink("抖音分享 https://v.douyin.com/shortCode/ 快来看看").platform, "dy");
  assert.equal(parseLink("https://instagram.com/reels/AbCd/?tracking=1").url, "https://www.instagram.com/reel/AbCd/");
  assert.equal(parseLink("https://www.instagram.com/share/EIPwGfLXm")?.key, "ig:short:EIPwGfLXm");
  assert.equal(parseLink("https://www.instagram.com/share/reel/EIPwGfLXm/")?.url, "https://www.instagram.com/share/reel/EIPwGfLXm");
  assert.equal(parseLink("https://www.instagram.com/some.creator/reel/AbCd/")?.url, "https://www.instagram.com/reel/AbCd/");
  assert.equal(parseLink("https://instagram.com.example.org/reel/AbCd/"), null);
  assert.equal(normalizeDetails({ mediaUrl: "javascript:alert(1)", coverUrl: "http://example.org/a.jpg" }).mediaUrl, "");
  assert.equal(normalizeDetails({ coverUrl: "http://example.org/a.jpg" }).coverUrl, "");
});

test("platform queues include all saved videos past the gallery page and keep link-only records", () => {
  const ig = Array.from({ length: 71 }, (_, i) => ({
    id: "ig-" + i, platform: "ig", created: new Date(i * 60000).toISOString(),
    details: i % 2 ? { mediaType: "video", mediaUrl: "https://example.com/file.mp4" } : { mediaType: "video" }
  }));
  const fixtures = [
    { id: "not-video", platform: "ig", created: "2026-01-02", details: { mediaType: "image" } },
    { id: "douyin", platform: "dy", created: "2026-01-01" },
    ...ig
  ];
  assert.deepEqual(platformVideoQueue(fixtures, "ig").map(item => item.id), ig.map(item => item.id).reverse());
  assert.deepEqual(platformVideoQueue(fixtures, "dy").map(item => item.id), ["douyin"]);
  assert.deepEqual(platformVideoQueue([], "ig"), []);
  assert.deepEqual(platformVideoQueue(fixtures.slice(0, 2), "ig"), []);
});

test("reads declared public media and refuses media outside the supported hosts", async () => {
  const html = '<meta content="Film &amp; light" property="og:title">' +
    '<meta property="og:video" content="https://s.cdninstagram.com/f.mp4?i=1&amp;j=2">' +
    '<meta property="og:image" content="https://cdninstagram.com.evil.invalid/f.jpg">';
  assert.deepEqual(advertisedMedia(html, "https://www.instagram.com/reel/AbCd/"), {
    title: "Film & light", caption: "", video: "https://s.cdninstagram.com/f.mp4?i=1&j=2", cover: ""
  });
  const structured = '<script type="application/ld+json">{"@type":"VideoObject","contentUrl":"https://v.douyinvod.com/a.mp4","thumbnailUrl":["https://i.douyinpic.com/a.jpg"]}</script>';
  assert.equal(advertisedMedia(structured, "https://www.douyin.com/video/1000001").video, "https://v.douyinvod.com/a.mp4");
  const metadata = '<script type="application/ld+json">{"@type":"VideoObject","name":"作品名","description":"原帖正文 #标签","author":{"name":"FredTalk"}}</script>';
  assert.deepEqual(advertisedMedia(metadata, "https://www.douyin.com/video/1000001"), {
    title: "作品名", caption: "原帖正文 #标签", author: "FredTalk", video: "", cover: ""
  });
  const instagram = '<script type="application/ld+json">{"@type":"VideoObject","uploadDate":"2026-11-10","author":{"name":"Creator Name","url":"https://www.instagram.com/creator_handle/","image":{"url":"https://profile.cdninstagram.com/avatar.jpg"}}}</script>';
  assert.deepEqual(advertisedMedia(instagram, "https://www.instagram.com/reel/Aaa/"), {
    author: "Creator Name", authorHandle: "creator_handle", authorUrl: "https://www.instagram.com/creator_handle/",
    authorAvatar: "https://profile.cdninstagram.com/avatar.jpg", publishedAt: "2026-11-10", title: "", caption: "", video: "", cover: ""
  });
  assert.equal((await servePublicAsset("https://127.0.0.1/example.mp4")).status, 400);
  assert.equal((await servePublicAsset("https://cdninstagram.com.evil.invalid/a.mp4")).status, 400);
});

test("reads only the requested Instagram Reel from the public page and embed", async t => {
  const code = "DT5zTG9D1nW";
  const url = "https://www.instagram.com/reel/" + code + "/";
  const video = "https://scontent.cdninstagram.com/reel.mp4";
  const item = {
    code, taken_at: 1769278688, caption: { text: "Reel caption" },
    user: { username: "creator", full_name: "Creator Name", profile_pic_url: "https://scontent.cdninstagram.com/avatar.jpg" },
    video_versions: [{ url: "https://untrusted.example/reel.mp4" }, { url: video }],
    image_versions2: { candidates: [{ url: "https://scontent.cdninstagram.com/cover.jpg" }] }
  };
  const html = '<script type="application/json" data-sjs>' +
    JSON.stringify({ result: [item, { ...item, code: "OTHER", caption: { text: "Unrelated" } }] }) + '</script>';
  assert.equal(instagramPageMedia(html, url, "MISSING").video, undefined);
  assert.deepEqual(instagramPageMedia(html, url, code), {
    title: "Reel caption", caption: "Reel caption", author: "Creator Name", authorHandle: "creator",
    authorUrl: "https://www.instagram.com/creator/", authorAvatar: "https://scontent.cdninstagram.com/avatar.jpg",
    publishedAt: "2026-01-24T18:18:08.000Z", video, cover: "https://scontent.cdninstagram.com/cover.jpg"
  });
  t.mock.method(globalThis, "fetch", async target => {
    const page = target.href.endsWith("embed/captioned/")
      ? '<script>boot({"contextJSON":' + JSON.stringify(JSON.stringify({ node: { shortcode: code, video_url: video } })) + '})</script>'
      : '<meta property="og:title" content="Creator Name on Instagram"><meta property="og:description" ' +
        'content="1 like, 0 comments - creator on January 24, 2026: &quot;Reel caption&quot;.">';
    return new Response(page, { headers: { "Content-Type": "text/html" } });
  });
  const post = await resolvePublicMedia(parseLink(url));
  assert.equal(post.video, video);
  assert.equal(post.author, "Creator Name");
  assert.equal(post.authorHandle, "creator");
  assert.equal(post.publishedAt, "2026-01-24");
  assert.equal(post.caption, "Reel caption");
});

test("reads Douyin share captions and only the matching public video", () => {
  const share = "0.79 复制打开抖音，看看【FredTalk的作品】本月GitHub十大神级项目，这三个在治AI审美 这... https://v.douyin.com/ai2MnT-zXko/";
  assert.deepEqual(shareDetails(share, "dy"), { author: "FredTalk", title: "本月GitHub十大神级项目，这三个在治AI审美" });
  const item = { aweme_id: "7708419734886239507", desc: "公开作品", author: { nickname: "FredTalk" }, video: {
    play_addr: { url_list: ["https://unrelated.example/video.mp4", "https://v.douyinvod.com/video.mp4"] },
    cover: { url_list: ["https://i.douyinpic.com/cover.jpg"] }
  } };
  const html = "<head></head><body><script>window._ROUTER_DATA = " +
    JSON.stringify({ loaderData: { public: { item_list: [item] } } }) + ";</script></body>";
  assert.deepEqual(douyinPageMedia(html, "https://www.douyin.com/video/" + item.aweme_id, item.aweme_id), {
    title: "公开作品", caption: "公开作品", author: "FredTalk",
    video: "https://v.douyinvod.com/video.mp4", cover: "https://i.douyinpic.com/cover.jpg"
  });
  assert.deepEqual(douyinPageMedia(html, "https://www.douyin.com/video/1234567", "1234567"), {});
  const textOnly = "<script>window._ROUTER_DATA = " + JSON.stringify({ ...item, video: undefined }) + ";</script>";
  assert.deepEqual(douyinPageMedia(textOnly, "https://www.douyin.com/video/" + item.aweme_id, item.aweme_id), {
    title: "公开作品", caption: "公开作品", author: "FredTalk", video: "", cover: ""
  });
});

test("retains the official work URL after the short link even when no media is advertised", async t => {
  const itemId = "7708419734886239507";
  const origin = "https://www.douyin.com/video/" + itemId;
  t.mock.method(globalThis, "fetch", async url => {
    if (url.hostname === "v.douyin.com") {
      return Response.redirect("https://www.iesdouyin.com/share/video/" + itemId + "/?tracking=1");
    }
    if (url.hostname === "www.iesdouyin.com") return Response.redirect(origin);
    return new Response("<html><head></head><body>打开抖音</body></html>", { headers: { "Content-Type": "text/html" } });
  });
  const post = await resolvePublicMedia(parseLink("https://v.douyin.com/ai2MnT-zXko/"));
  assert.equal(post.url, origin);
  assert.ok(!post.video);
});

test("imports Douyin work details and CDN media without a key from a public short link", async t => {
  const id = "7708419734886239507";
  const url = "https://www.douyin.com/video/" + id;
  const video = "https://v5-dy-ov-experiment.zjcdn.com/video.mp4";
  const cover = "https://p3-pc-sign.douyinpic.com/cover.jpg";
  t.mock.method(globalThis, "fetch", async (target, init) => {
    if (target.hostname === "v.douyin.com") return Response.redirect(url);
    if (target.href === url) return new Response("<head></head>", { headers: { "Content-Type": "text/html" } });
    if (target.hostname === "api.amemv.com") {
      assert.equal(target.searchParams.get("aweme_id"), id);
      assert.equal(init.redirect, "manual");
      assert.ok(!new Headers(init.headers).has("Authorization"));
      return Response.json({ status_code: 0, aweme_detail: {
        aweme_id: id, item_title: "完整标题", desc: "完整原帖正文 #话题", create_time: 1704067200,
        author: { nickname: "FredTalk", unique_id: "fred123", sec_uid: "public-profile",
          avatar_thumb: { url_list: ["https://p3-pc-sign.douyinpic.com/avatar.jpg"] } },
        video: { play_addr: { url_list: [video] }, cover: { url_list: [cover] } }
      } });
    }
    assert.equal(target.href, video);
    assert.equal(init.headers.Range, "bytes=0-63");
    return new Response(new Uint8Array(64), { status: 206, headers: { "Content-Type": "video/mp4" } });
  });
  assert.deepEqual(await resolvePublicMedia(parseLink("https://v.douyin.com/ai2MnT-zXko/")), {
    title: "完整标题", caption: "完整原帖正文 #话题", author: "FredTalk",
    authorUrl: "https://www.douyin.com/user/public-profile", authorHandle: "fred123",
    authorAvatar: "https://p3-pc-sign.douyinpic.com/avatar.jpg", publishedAt: "2024-01-01T00:00:00.000Z", url, video, cover
  });
  assert.equal((await servePublicAsset(video, { range: "bytes=0-63" })).status, 206);
});
