import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  root: fileURLToPath(new URL("./web/", import.meta.url)),
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  server: { host: "127.0.0.1" },
  build: {
    outDir: fileURLToPath(new URL("./.local/client/", import.meta.url)),
    emptyOutDir: true,
    lib: {
      entry: fileURLToPath(new URL("./web/app.js", import.meta.url)),
      name: "ClipIndex",
      formats: ["iife"],
      fileName: () => "app.js"
    }
  }
});
