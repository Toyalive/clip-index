import { sampleVideoFrames } from "./media.js";

const topics = [
  { label: "a concert performance with a singer on stage", folder: "音乐与演出", kind: "现场表演",
    tags: ["音乐", "演出"], terms: /\bmusic video\b|\bmv\b|mv制作|演唱会|音乐现场|现场演出|音乐视频/i },
  { label: "a computer screen showing software or source code", folder: "教程与工具", kind: "教程",
    tags: ["教程", "工具"], terms: /教程|入门|教学|怎么用|github|编程|tutorial|workflow/i },
  { label: "film crew and camera equipment on a movie set", folder: "拍摄与剪辑", kind: "拍摄幕后",
    tags: ["拍摄", "幕后"], terms: /幕后|片场|运镜|摄影|后期剪辑|vfx|filmmaking/i },
  { label: "a movie still with dramatic cinematic lighting", folder: "视觉短片", kind: "视觉短片",
    tags: ["短片", "构图"], terms: /短片|电影感|cinematic|short film/i },
  { label: "a product on a studio display for advertising", folder: "品牌与广告", kind: "品牌广告",
    tags: ["品牌", "广告"], terms: /广告|品牌片|宣传片|commercial/i },
  { label: "a plate of food or cooking in a kitchen", folder: "美食", kind: "生活记录",
    tags: ["美食", "料理"], terms: /菜谱|料理|美食|探店|烘焙|cooking|recipe/i },
  { label: "a travel photograph of a landscape or a famous landmark", folder: "旅行与城市", kind: "生活记录",
    tags: ["旅行", "城市"], terms: /旅行|旅游|街拍|城市漫步|travel|road trip/i },
  { label: "a casual snapshot of everyday life", folder: "生活记录", kind: "生活记录",
    tags: ["日常"], terms: /vlog|日常|生活记录/i }
];
const unknown = "an abstract test pattern with stripes and solid colors";
const runtimeUrl = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js";
const model = "Xenova/mobileclip_s0";
const revision = "757d59c9c6870a76a4b0306f05f5061bca15c39f";
let classifier;

export async function createFrameClassifier(runtime, device = "wasm") {
  const { env, AutoTokenizer, AutoProcessor, CLIPTextModelWithProjection, CLIPVisionModelWithProjection, dot, softmax } = runtime;
  env.allowLocalModels = false;
  if (device === "wasm") env.backends.onnx.wasm.numThreads = 1;
  const options = { revision, device, dtype: "q8" };
  const [tokenize, processImage, textModel, visionModel] = await Promise.all([
    AutoTokenizer.from_pretrained(model, { revision }),
    AutoProcessor.from_pretrained(model, { revision }),
    CLIPTextModelWithProjection.from_pretrained(model, options),
    CLIPVisionModelWithProjection.from_pretrained(model, { ...options, dtype: "fp32" })
  ]);
  const labels = [...topics.map(topic => topic.label), unknown];
  const text = await textModel(tokenize(labels, { padding: "max_length", truncation: true }));
  const vectors = text.text_embeds.normalize().tolist();
  return async image => {
    const result = await visionModel(await processImage(image));
    const [embedding] = result.image_embeds.normalize().tolist();
    const probabilities = softmax(vectors.map(vector => 100 * dot(embedding, vector)));
    return labels.map((label, index) => ({ label, score: probabilities[index] }));
  };
}

function loadClassifier() {
  classifier ??= import(/* @vite-ignore */ runtimeUrl).then(runtime => createFrameClassifier(runtime)).catch(error => {
    classifier = undefined;
    throw error;
  });
  return classifier;
}

export function suggestFromText(text) {
  const matches = topics.filter(topic => topic.terms.test(text));
  if (!matches.length) return null;
  const match = matches[0];
  return {
    folder: match.folder,
    kind: /\bmv\b|音乐视频|music video/i.test(text) && match.folder === "音乐与演出" ? "MV" : match.kind,
    tags: [...new Set(matches.flatMap(topic => topic.tags))].slice(0, 4)
  };
}

export async function suggestFromVideo(file, progress) {
  const frames = await sampleVideoFrames(file);
  progress("正在加载免费识别模型，首次使用需联网下载约 90 MB…");
  const classify = await loadClassifier();
  const labels = [...topics.map(topic => topic.label), unknown];
  const scores = new Map(labels.map(label => [label, 0]));
  for (let index = 0; index < frames.length; index++) {
    progress("正在识别画面 " + (index + 1) + " / " + frames.length + "…");
    const results = await classify(frames[index]);
    results.forEach(({ label, score }) => scores.set(label, scores.get(label) + score / frames.length));
  }
  const [[label, score], [, runnerUp]] = [...scores].sort((a, b) => b[1] - a[1]);
  const topic = topics.find(entry => entry.label === label);
  return topic && score >= .22 && score - runnerUp >= .04 ?
    { folder: topic.folder, kind: topic.kind, tags: topic.tags } : null;
}
