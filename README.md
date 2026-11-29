# 片笺

管理 Instagram、抖音和本地短视频。支持批量导入收藏、读取公开原帖资料、分类标签、站内播放和保存画面。

## 在 GitHub 打开网站

1. 在仓库首页打开 **Code → Codespaces → Create codespace on main**。
2. 初始化完成后，在 **Ports** 面板打开 **4173 · 片笺网站预览**。保留端口的 **Private** 可见性。服务运行期间可以从浏览器打开转发的预览地址。
3. 如果预览没有启动，在终端运行 `npm run preview:local`，然后再次打开 4173。

## 在线调试

- 在 Codespaces 的 **Run and Debug** 面板选择 **片笺 · 调试前端和后端**。点击启动后，在 **Ports** 打开 **5173**。修改 `web/` 中的界面代码会触发热更新。可以在 `server.js`、`public-media.js` 或 `preview.mjs` 里设置后端断点。
- 也可以在终端运行 `npm run dev`。测试和构建使用 `npm test` 和 `npm run build`。

## 在电脑上运行

需要 Node.js 24 或以上版本。安装依赖 `npm ci`，运行 `npm run preview:local`，打开 `http://127.0.0.1:4173/`。

收藏数据保存在当前运行环境的 `.local/library.sqlite`，上传的文件由当前浏览器保存。电脑和 Codespaces 各自使用独立收藏库。Codespaces 停止时预览会暂停，重新启动后可以继续。持续对外提供完整网站需要支持 Node.js 或 Worker 的托管服务，GitHub Pages 只能托管静态页面。
## Cloudflare 正式站

首次发布前，在 Cloudflare Workers 免费计划下建立名为 `clip-index` 的 D1 数据库。项目使用 `drizzle/` 下的迁移初始化数据库，PC 网页和手机 PWA 登录同一账号后从同一个 D1 收藏库读写。

1. 完成 Wrangler 登录后运行 `npx wrangler d1 create clip-index --update-config=false`。已有同名数据库时使用现有数据库。
2. 运行 `npm run deploy:cloudflare`，应用迁移并发布 Worker。用 `npx wrangler secret put SITE_PASSWORD` 设置随机生成的长口令。访客需输入口令，认证会话保存在各自浏览器。部署环境缺少口令时站点暂停访问。
3. 要启用自动部署，在 Worker 的 **Settings → Builds** 连接 `Toyalive/clip-index`，仅授权这个私有 GitHub 仓库。生产分支选择 `main`，部署命令填 `npm run deploy:cloudflare`，关闭分支预览构建。

Cloudflare 使用独立数据库。本机的收藏记录和保存在浏览器里的视频文件需要单独迁移。
