const browserMedia = new Map();
const sessionMedia = new Map();
let mediaDb;

function database() {
  if (mediaDb) return mediaDb;
  mediaDb = new Promise((resolve, reject) => {
    const request = indexedDB.open("clip-index-media", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("assets");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return mediaDb;
}

async function transaction(mode, run) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("assets", mode);
    const result = run(tx.objectStore("assets"));
    tx.oncomplete = () => resolve(result.result);
    tx.onabort = tx.onerror = () => reject(tx.error);
  });
}

function remember(id, record) {
  const old = browserMedia.get(id);
  if (old?.url) URL.revokeObjectURL(old.url);
  if (old?.posterUrl) URL.revokeObjectURL(old.posterUrl);
  if (!record?.file && !record?.poster) {
    browserMedia.delete(id);
    return;
  }
  browserMedia.set(id, {
    ...record, url: record.file ? URL.createObjectURL(record.file) : "",
    posterUrl: record.poster ? URL.createObjectURL(record.poster) : ""
  });
}

export async function loadMedia() {
  const db = await database();
  const entries = await new Promise((resolve, reject) => {
    const tx = db.transaction("assets", "readonly");
    const cursor = tx.objectStore("assets").openCursor();
    const list = [];
    cursor.onsuccess = () => {
      if (!cursor.result) return resolve(list);
      list.push([cursor.result.key, cursor.result.value]);
      cursor.result.continue();
    };
    cursor.onerror = () => reject(cursor.error);
  });
  entries.forEach(([id, record]) => remember(id, record));
}

export function mediaFor(item) {
  const local = browserMedia.get(item.id);
  const type = item.details?.mediaType || "video";
  const discovered = sessionMedia.get(item.id);
  const direct = item.details?.platformMedia ? discovered?.video || item.details.mediaUrl :
    item.details?.mediaUrl || discovered?.video;
  const viaPlatform = direct && (item.details?.platformMedia || discovered?.video === direct) && typeof offlineRequest === "undefined";
  const src = local?.url || (viaPlatform ? "./api/library/media?url=" + encodeURIComponent(direct) : direct) || "";
  const poster = local?.posterUrl || (type === "image" ? src : "") ||
    (item.details?.platformMedia ? discovered?.cover : "") || item.details?.coverUrl || discovered?.cover || "";
  return { ...local, type, src, poster, playable: type === "video" && Boolean(src) };
}

export function addSessionMedia(id, media) {
  sessionMedia.set(id, media);
}

export async function saveMedia(id, changes) {
  const old = browserMedia.get(id);
  const { file, poster } = { file: old?.file, poster: old?.poster, ...changes };
  if (!file && !poster) await transaction("readwrite", store => store.delete(id));
  else await transaction("readwrite", store => store.put({ file, poster }, id));
  remember(id, { file, poster });
}

function mediaEvent(media, name, delay = 4500) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => done(new Error("读取媒体超时。")), delay);
    const success = () => done();
    const failed = () => done(new Error("浏览器无法读取此媒体。"));
    function done(error) {
      clearTimeout(timer);
      media.removeEventListener(name, success);
      media.removeEventListener("error", failed);
      if (error) reject(error);
      else resolve();
    }
    media.addEventListener(name, success, { once: true });
    media.addEventListener("error", failed, { once: true });
  });
}

export async function seekMedia(video, position) {
  if (!Number.isFinite(video.duration)) throw new Error("视频进度暂不可用。");
  const time = Math.min(Math.max(0, video.duration - 0.025), Math.max(0, position));
  if (Math.abs(time - video.currentTime) < 0.009) return;
  const sought = mediaEvent(video, "seeked");
  video.currentTime = time;
  await sought;
}

export function frameBlob(video, maxWidth = video.videoWidth, format = "image/png") {
  if (!video.videoWidth || video.readyState < 2) return Promise.reject(new Error("请等待画面加载。"));
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(maxWidth, video.videoWidth);
  canvas.height = Math.round(video.videoHeight * canvas.width / video.videoWidth);
  return new Promise((resolve, reject) => {
    try {
      canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("无法生成画面。")), format, 0.85);
    } catch {
      reject(new Error("此媒体地址未允许跨站读取画面。可附上本地视频文件后再试。"));
    }
  });
}

async function readVideoFrames(file, positions, width) {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;
  try {
    const loaded = mediaEvent(video, "loadeddata");
    video.src = url;
    await loaded;
    const frames = [];
    for (const position of positions(video.duration)) {
      if (video.duration > 0.025) await seekMedia(video, position);
      frames.push(await frameBlob(video, width, "image/jpeg"));
    }
    return frames;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

export async function inspectVideo(file) {
  return (await readVideoFrames(file, duration => [Math.min(0.7, duration / 3)], 680))[0];
}

export function sampleVideoFrames(file) {
  return readVideoFrames(file, duration => duration > 0.5 ? [.12, .5, .86].map(ratio => duration * ratio) : [0], 384);
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
