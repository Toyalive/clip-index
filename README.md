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
