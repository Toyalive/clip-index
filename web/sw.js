// Only handle navigation. Library responses and personal media stay out of the cache.
self.addEventListener("fetch", event => {
  if (event.request.mode !== "navigate" || event.request.method !== "GET") return;
  if (new URL(event.request.url).pathname !== "/") return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>片笺 · 离线</title><main><h1>当前离线</h1><p>连接网络后即可打开收藏库。</p><a href="/">重新连接</a></main></html>',
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  )));
});
