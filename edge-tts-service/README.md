# LectureCraft Edge TTS relay

This small Node.js service keeps Microsoft Edge TTS protocol details on the server. The browser never receives the relay secret.

## Deploy on Render

1. In Render, create a new Blueprint from this repository and select the included root `render.yaml`.
2. Render creates the `lecturecraft-edge-tts` web service from `edge-tts-service/` on the free plan.
3. Wait until `/health` responds with `{"ok":true,"ready":true,...}`.
4. In the Render service's Environment page, copy the generated `LECTURECRAFT_SHARED_SECRET` value.
5. In the Cloudflare Worker, add:
   - Variable `EDGE_TTS_URL`: the Render service's HTTPS origin, without a trailing slash.
   - Secret `EDGE_TTS_SHARED_SECRET`: the exact value copied from Render.
6. Redeploy the Cloudflare Worker.

## API

- `GET /health`: basic readiness status; does not expose secrets.
- `POST /synthesize`: accepts JSON `text`, `voice`, and `style`; requires the `x-lecturecraft-token` header; returns base64 MP3.

The service allows only a short allowlist of English and Arabic voices, limits text to 2,200 characters, caps requests per IP, and returns no-store responses. Browser CORS is disabled by default because LectureCraft calls this service only from its Worker; set `ALLOWED_ORIGIN` only if you intentionally need a direct browser client.

## Important limitations

Edge TTS uses Microsoft's online speech service through an unofficial community implementation. It is not an official Microsoft API, carries no uptime guarantee, and must not be described as unlimited. Microsoft may change or restrict the upstream service. Render's free service may sleep when idle, so the first request after inactivity can be slower. When the relay fails, the Cloudflare Worker tries Gemini TTS if its API key is configured. If both are unavailable, LectureCraft's device Listen tool can still play the lecture but cannot export an audio file.

Do not send confidential lecture material through this service. Text is transmitted to the relay and then to Microsoft's online speech endpoint.
