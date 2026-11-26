import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { mkdir, readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { createServer as createViteServer } from "vite";
import { readAssets } from "./build.mjs";
import { createSite } from "./server.js";

const dataDir = new URL("./.local/", import.meta.url);
await mkdir(dataDir, { recursive: true });
const disk = new DatabaseSync(new URL("./library.sqlite", dataDir));
disk.exec("PRAGMA busy_timeout = 5000");
const initial = await readFile(new URL("./drizzle/0000_library.sql", import.meta.url), "utf8");
const details = await readFile(new URL("./drizzle/0001_details.sql", import.meta.url), "utf8");
const folderRemoval = await readFile(new URL("./drizzle/0002_folder_removal.sql", import.meta.url), "utf8");
disk.exec("BEGIN IMMEDIATE");
try {
if (!disk.prepare("SELECT name FROM sqlite_master WHERE name = 'items'").get()) {
  disk.exec(initial);
}
if (!disk.prepare("PRAGMA table_info(items)").all().some(column => column.name === "details")) disk.exec(details);
disk.exec(folderRemoval);
disk.exec("COMMIT");
} catch (error) {
  disk.exec("ROLLBACK");
  throw error;
}
const DB = {
  prepare(sql) {
    return {
      bind(...values) {
        const statement = disk.prepare(sql);
        return {
          first: async () => statement.get(...values) ?? null,
          all: async () => ({ results: statement.all(...values) })
        };
      }
    };
  }
};
const api = createSite({});
const useVite = process.argv.includes("--vite");
const port = Number(process.env.CLIP_INDEX_PORT || (useVite ? 5173 : 4173));
const previewOwner = process.env.CLIP_INDEX_PREVIEW_OWNER || "local-preview";
const origin = "http://127.0.0.1:" + port;
const codespaceName = process.env.CODESPACE_NAME;
const codespaceDomain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN;
const forwardedHost = process.env.CODESPACES === "true" &&
  /^[a-z0-9-]+$/.test(codespaceName ?? "") && /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(codespaceDomain ?? "")
  ? codespaceName + "-" + port + "." + codespaceDomain : "";
const forwardedOrigin = forwardedHost ? "https://" + forwardedHost : "";
const server = createServer(async (incoming, outgoing) => {
  try {
    const headers = new Headers(incoming.headers);
    headers.set("oai-authenticated-user-id", previewOwner);
    const requestOrigin = forwardedOrigin && headers.get("origin") === forwardedOrigin ? forwardedOrigin : origin;
    const url = new URL(incoming.url, requestOrigin);
    if (vite && !url.pathname.startsWith("/api/")) return vite.middlewares(incoming, outgoing);
    const request = new Request(url, {
      method: incoming.method, headers,
      ...(incoming.method === "GET" || incoming.method === "HEAD" ? {} : { body: Readable.toWeb(incoming), duplex: "half" })
    });
    const assetPath = url.pathname === "/" ? "/index.html" : url.pathname;
    const site = url.pathname.startsWith("/api/") ? api : createSite(await readAssets(assetPath));
    const response = await site.fetch(request, { DB });
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) await pipeline(Readable.fromWeb(response.body), outgoing);
    else outgoing.end();
  } catch {
    if (!outgoing.destroyed) {
      if (outgoing.headersSent) outgoing.destroy();
      else outgoing.writeHead(500).end();
    }
  }
});
const vite = useVite ? await createViteServer({
  configFile: fileURLToPath(new URL("./vite.config.js", import.meta.url)),
  server: {
    middlewareMode: true,
    allowedHosts: forwardedHost ? [forwardedHost] : [],
    hmr: forwardedHost ? { server, protocol: "wss", host: forwardedHost, clientPort: 443 } : { server }
  }
}) : null;
server.listen(port, "127.0.0.1", () => console.log("片笺本机预览 " + origin));
