import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "vite";
import { fileURLToPath } from "node:url";

export function buildClient() {
  return build({ configFile: fileURLToPath(new URL("./vite.config.js", import.meta.url)), logLevel: "warn" });
}

export async function readAssets(pathname) {
  const files = [
    ["manifest.webmanifest", "application/manifest+json"], ["sw.js", "text/javascript; charset=utf-8"],
    ...[180, 192, 512].map(size => ["icon-" + size + ".png", "image/png"]),
    ["index.html", "text/html; charset=utf-8"], ["style.css", "text/css; charset=utf-8"],
    ["app.js", "text/javascript; charset=utf-8"], ["links.js", "text/javascript; charset=utf-8"],
    ["media.js", "text/javascript; charset=utf-8"]
  ];
  const selected = pathname ? files.filter(([file]) => pathname === "/" + file) : files;
  return Object.fromEntries(await Promise.all(selected.map(async ([file, type]) => {
    const data = await readFile(new URL(file === "app.js" ? "./.local/client/app.js" : "./web/" + file, import.meta.url));
    return ["/" + file, type === "image/png" ? [type, null, data.toString("base64")] : [type, data.toString("utf8")]];
  })));
}

if (process.argv[1] && import.meta.url === (await import("node:url")).pathToFileURL(process.argv[1]).href) {
  await buildClient();
  const [server, links, publicMedia, assets] = await Promise.all([
    readFile(new URL("./server.js", import.meta.url), "utf8"),
    readFile(new URL("./web/links.js", import.meta.url), "utf8"),
    readFile(new URL("./public-media.js", import.meta.url), "utf8"),
    readAssets()
  ]);
  const source = links + "\n" + publicMedia.replace(/^import [^\n]+\n/gm, "") + "\n" + server.replace(/^import [^\n]+\n/gm, "") +
    "\nexport default createSite(" + JSON.stringify(assets) + ");\n";
  await mkdir(new URL("./dist/server/", import.meta.url), { recursive: true });
  await writeFile(new URL("./dist/server/index.js", import.meta.url), source);
}
