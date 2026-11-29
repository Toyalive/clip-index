import { mkdir, readFile, writeFile } from "node:fs/promises";
import { buildClient } from "./build.mjs";

const read = file => readFile(new URL("./web/" + file, import.meta.url), "utf8");
await buildClient();
const [html, css, links, offline, app] = await Promise.all([
  read("index.html"), read("style.css"), read("links.js"), read("offline.js"),
  readFile(new URL("./.local/client/app.js", import.meta.url), "utf8")
]);
const bridge = [links, offline].join("\n").replace(/^export /gm, "");
const script = (bridge + "\n" + app).replace(/<\/script/gi, "<\\/script");
const result = html
  .replace(/\s*<link rel="(?:manifest|apple-touch-icon)"[^>]*>/g, "")
  .replace('<link rel="stylesheet" href="./style.css">', () => "<style>\n" + css + "</style>")
  .replace('<script src="./app.js" type="module"></script>', "")
  .replace("</body>", () => "<script>\n" + script + "</script>\n</body>");
const folder = new URL("./outputs/", import.meta.url);
await mkdir(folder, { recursive: true });
await writeFile(new URL("片笺.html", folder), result);
