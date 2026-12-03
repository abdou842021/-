import { readFileSync, existsSync } from "node:fs";
import { strict as assert } from "node:assert";

const required = [
  "index.html", "app.js", "ai-assistant.js", "worker/index.js",
  "edge-tts-service/server.js", "README.md", "worker/README.md"
];
for (const file of required) {
  assert.ok(existsSync(file), `Missing required project file: ${file}`);
}

const html = readFileSync("index.html", "utf8");
const app = readFileSync("app.js", "utf8");
const assistant = readFileSync("ai-assistant.js", "utf8");
const worker = readFileSync("worker/index.js", "utf8");
const relay = readFileSync("edge-tts-service/server.js", "utf8");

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

console.log("LectureCraft static smoke checks passed.");
