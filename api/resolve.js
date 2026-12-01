import { parseLink } from "../web/links.js";
import { resolvePublicMedia } from "../public-media.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const expectedToken = process.env.RESOLVE_PROXY_TOKEN;
  if (expectedToken && req.headers["x-proxy-token"] !== expectedToken) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  const url = typeof body?.url === "string" ? body.url : "";
  const link = url.length <= 5000 ? parseLink(url) : null;
  if (!link || link.platform === "local") {
    return res.status(400).json({ error: "请输入有效的 Instagram 或抖音原帖链接。" });
  }
  try {
    const result = await resolvePublicMedia(link);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(422).json({ error: error?.message || "暂时无法读取平台公开资料。" });
  }
}
