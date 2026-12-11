import { readFileSync, existsSync } from "node:fs";
import { strict as assert } from "node:assert";

const required = [
  "index.html", "app.js", "ai-assistant.js", "worker/index.js", "video-studio.js", "script-video-studio.js",
  "edge-tts-service/server.js", "video-production-cache.js", "README.md", "worker/README.md"
];
for (const file of required) {
  assert.ok(existsSync(file), `Missing required project file: ${file}`);
}

const html = readFileSync("index.html", "utf8");
const app = readFileSync("app.js", "utf8");
const assistant = readFileSync("ai-assistant.js", "utf8");
const worker = readFileSync("worker/index.js", "utf8");
const relay = readFileSync("edge-tts-service/server.js", "utf8");
const video = readFileSync("video-studio.js", "utf8");
const scriptVideo = readFileSync("script-video-studio.js", "utf8");
const productionCache = readFileSync("video-production-cache.js", "utf8");

assert.ok(html.includes("LectureCraft"), "The main page must identify the product.");
assert.ok(html.includes("app.js"), "The main page must load the application module.");
assert.ok(html.toLowerCase().includes(".pdf"), "The upload control must advertise PDF import support.");
assert.ok(html.toLowerCase().includes(".docx"), "The upload control must advertise DOCX import support.");
assert.ok(app.includes("30000"), "The lecture-audio character safety limit must be explicit.");
assert.ok(app.includes("24"), "The lecture-audio segment safety limit must be explicit.");
assert.ok(assistant.includes("/health"), "The AI assistant must verify its Worker.");
assert.ok(assistant.includes("originConfigured"), "The AI assistant must detect missing origin configuration.");
assert.ok(worker.includes("/chat"), "The Worker must expose the chat endpoint.");
assert.ok(worker.includes("/audio"), "The Worker must expose the audio endpoint.");
assert.ok(worker.includes("ALLOWED_ORIGIN"), "The Worker must enforce an origin allowlist.");
assert.ok(relay.includes("LECTURECRAFT_SHARED_SECRET"), "The audio relay must require its server-side shared secret.");
assert.ok(relay.includes("rateLimited"), "The audio relay must retain request throttling.");
assert.ok(worker.includes('"visualType"') || worker.includes("visualType:"), "AI slide output must include a visual scene type.");
assert.ok(video.includes('type==="comparison"') && video.includes('type==="timeline"') && video.includes('type==="cycle"'), "Video scenes must support multiple educational layouts.");

console.log("LectureCraft static smoke checks passed.");

assert.ok(html.includes("data-tool=\"scriptVideo\""), "Script to Video must appear in the studio.");
assert.ok(app.includes("renderScriptVideoStudio"), "The app must connect the Script to Video module.");
assert.ok(worker.includes("/script-scenes") && worker.includes("/media-search"), "The Worker must expose storyboard and media search endpoints.");
assert.ok(scriptVideo.includes("MediaRecorder") && scriptVideo.includes("/audio"), "Script video export must combine browser recording and narration.");

assert.ok(productionCache.includes("indexedDB.open") && productionCache.includes("MAX_CACHE_ENTRIES"), "Narration checkpoints must use bounded browser-local IndexedDB storage.");
assert.ok(scriptVideo.includes("getCachedAudioSegment") && scriptVideo.includes("saveCachedAudioSegment"), "Script video export must reuse completed narration segments.");
assert.ok(video.includes("getCachedAudioSegment") && video.includes("saveCachedAudioSegment"), "Slide video export must reuse completed narration segments.");
assert.ok(scriptVideo.includes("cancelScriptVideo") && scriptVideo.includes("AbortController"), "Script video production must be cancellable.");
assert.ok(video.includes("cancelLectureVideo") && video.includes("AbortController"), "Slide video production must be cancellable.");
assert.ok(scriptVideo.includes("scriptRenderProgress") && video.includes("videoRenderProgress"), "Both video studios must expose production progress.");
