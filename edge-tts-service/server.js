import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { EdgeTTS } from "edge-tts-universal";

const PORT = Number(process.env.PORT || 10000);
const SECRET = process.env.LECTURECRAFT_SHARED_SECRET || "";
const ALLOWED_ORIGIN = (process.env.ALLOWED_ORIGIN || "").trim();
const MAX_BODY = 9000;
const MAX_TEXT = 2200;
const VOICES = new Set([
  "en-US-AriaNeural","en-US-GuyNeural","en-GB-SoniaNeural","en-GB-RyanNeural",
  "ar-SA-ZariyahNeural","ar-EG-SalmaNeural","ar-SA-HamedNeural"
]);
const STYLE_RATE = new Map([
  ["Clear educational narration, measured pace, articulate pronunciation.", "+0%"],
  ["Calm audiobook narration, natural pauses, steady pace.", "-5%"],
  ["Engaging, lively teaching narration, expressive but clear, natural pace.", "+3%"]
]);
const hits = new Map();

function send(res, status, data, origin) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  };
  if (origin && (!ALLOWED_ORIGIN || origin === ALLOWED_ORIGIN)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Vary"] = "Origin";
    headers["Access-Control-Allow-Headers"] = "Content-Type, x-lecturecraft-token";
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
  }
  res.writeHead(status, headers);
  res.end(JSON.stringify(data));
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
}

async function readJson(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk.toString("utf8");
    if (Buffer.byteLength(raw, "utf8") > MAX_BODY) throw new Error("Request is too large.");
  }
  return JSON.parse(raw);
}

function rateLimited(ip) {
  const now = Date.now(), windowMs = 60_000, limit = 12;
  const recent = (hits.get(ip) || []).filter(t => now - t < windowMs);
  if (recent.length >= limit) return true;
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 1000) {
    for (const [key, values] of hits) if (!values.some(t => now - t < windowMs)) hits.delete(key);
  }
  return false;
}

const server = createServer(async (req, res) => {
  const origin = req.headers.origin || "";
  if (ALLOWED_ORIGIN && origin && origin !== ALLOWED_ORIGIN) {
    send(res, 403, { error: "Origin not allowed." }, origin);
    return;
  }
  if (req.method === "OPTIONS") {
    const headers = {};
    if (origin && (!ALLOWED_ORIGIN || origin === ALLOWED_ORIGIN)) {
      headers["Access-Control-Allow-Origin"] = origin;
      headers["Vary"] = "Origin";
      headers["Access-Control-Allow-Headers"] = "Content-Type, x-lecturecraft-token";
      headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    }
    res.writeHead(204, headers);
    res.end();
    return;
  }
  const path = new URL(req.url || "/", "http://localhost").pathname;
  if (req.method === "GET" && path === "/health") {
    send(res, 200, { ok: true, ready: Boolean(SECRET), provider: "Edge TTS relay" }, origin);
    return;
  }
  if (req.method !== "POST" || path !== "/synthesize") {
    send(res, 404, { error: "Not found." }, origin);
    return;
  }
  if (!SECRET || !safeEqual(req.headers["x-lecturecraft-token"] || "", SECRET)) {
    send(res, 401, { error: "Unauthorized." }, origin);
    return;
  }
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
  if (rateLimited(ip)) {
    send(res, 429, { error: "Too many synthesis requests. Try again shortly." }, origin);
    return;
  }
  try {
    if (!req.headers["content-type"]?.toLowerCase().includes("application/json")) {
      send(res, 415, { error: "Content-Type must be application/json." }, origin);
      return;
    }
    const body = await readJson(req);
    const text = typeof body.text === "string" ? body.text.trim() : "";
    const voice = VOICES.has(body.voice) ? body.voice : "en-US-AriaNeural";
    const rate = STYLE_RATE.get(body.style) || "+0%";
    if (text.length < 2 || text.length > MAX_TEXT) {
      send(res, 400, { error: "Text must contain 2 to 2,200 characters." }, origin);
      return;
    }
    const tts = new EdgeTTS(text, voice, { rate, volume: "+0%", pitch: "+0Hz" });
    let timeoutId;
    let result;
    try {
      result = await Promise.race([
        tts.synthesize(),
        new Promise((_, reject) => { timeoutId = setTimeout(() => reject(new Error("Speech synthesis timed out.")), 110_000); })
      ]);
    } finally {
      clearTimeout(timeoutId);
    }
    const audio = Buffer.from(await result.audio.arrayBuffer());
    if (!audio.length || audio.length > 8 * 1024 * 1024) {
      send(res, 502, { error: "The speech provider returned an empty or oversized audio segment." }, origin);
      return;
    }
    send(res, 200, { audioBase64: audio.toString("base64"), mimeType: "audio/mpeg", provider: "Edge TTS" }, origin);
  } catch (error) {
    send(res, 502, { error: error?.message === "Speech synthesis timed out." ? error.message : "Edge TTS could not generate this segment." }, origin);
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("LectureCraft Edge TTS relay listening on port " + PORT);
});
