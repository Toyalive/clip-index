import { parseLink, tagName } from "./links.js";

function exportedDouyinRecords(records) {
  return records.flatMap(record => {
    const direct = typeof record?.url === "string" ? parseLink(record.url) : null;
    const id = typeof record?.videoId === "string" && /^\d{16,20}$/.test(record.videoId) ? record.videoId : "";
    const link = direct?.platform === "dy" ? direct :
      id ? parseLink("https://www.douyin.com/" + (record.mediaType === "image" ? "note" : "video") + "/" + id) : null;
    if (!link) return [];
    const topics = Array.isArray(record.topics) ? record.topics : [];
    return [{ ...link, exportData: {
      title: typeof record.title === "string" ? record.title.trim().slice(0, 120) : "",
      author: record.author, authorAvatar: record.authorAvatarUrl, coverUrl: record.coverUrl,
      publishedAt: record.publishedAt, mediaType: record.mediaType,
      tags: [...new Set(topics.map(tagName).filter(Boolean))].slice(0, 15)
    } }];
  });
}

export function collectionLinks(input) {
  let text = input.replaceAll("\\/", "/").replaceAll("&amp;", "&");
  if (input.trimStart().startsWith("{")) {
    try {
      const data = JSON.parse(input);
      if (Array.isArray(data?.records?.favorite_videos)) {
        return [...new Map(exportedDouyinRecords(data.records.favorite_videos).map(link => [link.key, link])).values()];
      }
      if (Array.isArray(data?.saved_saved_media)) text = JSON.stringify(data.saved_saved_media).replaceAll("&amp;", "&");
    } catch {
      // Pasted share text can also begin with an opening bracket.
    }
  }
  const urls = text.match(/\b(?:https?:\/\/)?(?:[a-z]+\.)?(?:instagram|douyin|iesdouyin)\.com\/[^\s<>"'\\,;，。；！】）]+/gi) || [];
  const links = new Map();
  for (const url of urls) {
    const link = parseLink(/^https?:\/\//i.test(url) ? url : "https://" + url);
    if (link && !links.has(link.key)) links.set(link.key, link);
  }
  return [...links.values()];
}

export function importedMediaType(link, post) {
  if (post?.video) return "video";
  if (["image", "video"].includes(link.exportData?.mediaType)) return link.exportData.mediaType;
  if (link.platform === "dy") return link.url.includes("/note/") ? "image" : "video";
  return link.url.includes("/p/") ? "link" : "video";
}
