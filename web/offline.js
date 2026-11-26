const offlineKey = "clip-index-library-v1";

function offlineRequest(path, method, body) {
  const library = JSON.parse(localStorage.getItem(offlineKey) || '{"items":[],"folders":[]}');
  if (method === "GET" && path === "") return library;
  const store = result => {
    localStorage.setItem(offlineKey, JSON.stringify(library));
    return result;
  };
  if (path === "/tags" && method === "PATCH") {
    const tag = tagName(body.tag);
    const replacement = body.replacement === null ? null : tagName(body.replacement);
    if (!tag || replacement === "") throw new Error("请输入 1–32 字的标签名称。");
    const affected = library.items.filter(item => item.tags.includes(tag));
    for (const item of affected) {
      item.tags = [...new Set(item.tags.flatMap(value => value === tag ? replacement ? [replacement] : [] : [value]))];
    }
    return store({ affected: affected.length });
  }
  if (path === "/folders" || path.startsWith("/folders/")) {
    const id = path.split("/")[2];
    const current = library.folders.find(folder => folder.id === id);
    if (id && !current) throw new Error("找不到该分类。");
    if (method === "DELETE" && current) {
      library.folders = library.folders.filter(folder => folder.id !== id);
      library.items.filter(item => item.folder === id).forEach(item => { item.folder = null; });
      return store({ deleted: id });
    }
    const name = folderName(body.name);
    if (!name) throw new Error("请输入 1–40 字的自定义分类名称。");
    if (library.folders.some(folder => folder.name === name && folder.id !== id)) throw new Error("这个分类已存在。");
    if (current) {
      current.name = name;
      return store({ folder: current });
    }
    const folder = { id: crypto.randomUUID(), name };
    library.folders.push(folder);
    return store({ folder });
  }
  const id = path.split("/")[2];
  const previous = library.items.find(item => item.id === id);
  if (id && !previous) throw new Error("找不到该收藏。");
  if (method === "DELETE") {
    library.items = library.items.filter(item => item.id !== id);
    return store({ deleted: id });
  }
  if (method === "PATCH") {
    previous.starred = body.starred;
    return store({ item: previous });
  }
  if (method === "POST" || method === "PUT") {
    const link = parseLink(body.url);
    if (!link) throw new Error("请输入有效的 Instagram 或抖音视频链接。");
    if (body.folder && !library.folders.some(folder => folder.id === body.folder)) throw new Error("请重新选择分类。");
    if (body.tags.length > 15 || body.tags.some(tag => tag.length > 32)) throw new Error("请缩短标签。最多可添加 15 个标签。");
    if (library.items.some(item => item.id !== id && parseLink(item.url)?.key === link.key)) throw new Error("这条视频已经收藏过了。");
    const item = {
      id: id || crypto.randomUUID(), url: link.url, platform: link.platform,
      title: body.title.trim(), folder: body.folder || null, tags: body.tags, note: body.note.trim(),
      starred: previous?.starred ?? false, created: previous?.created ?? new Date().toISOString(),
      details: normalizeDetails(body.details ?? previous?.details)
    };
    library.items = [item, ...library.items.filter(entry => entry.id !== item.id)];
    return store({ item });
  }
  throw new Error("未找到该功能。");
}
