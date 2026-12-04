# LectureCraft AI Worker

This Cloudflare Worker connects the browser app to Gemini and the Render Edge TTS relay. API keys and the relay shared secret stay on the server; never place them in browser code, GitHub source files, or chat messages.

## Deploy and configure

1. Create a Cloudflare Worker and deploy `worker/index.js` as its entry point.
2. In **Settings → Variables and Secrets**, add these values:

| Name | Type | Value |
|---|---|---|
| `GEMINI_API_KEY` | Secret | Your Gemini API key |
| `EDGE_TTS_URL` | Variable | `https://lecturecraft-edge-tts-jo6f.onrender.com` |
| `EDGE_TTS_SHARED_SECRET` | Secret | Copy the generated `LECTURECRAFT_SHARED_SECRET` from the Render service's Environment tab |
| `ALLOWED_ORIGIN` | Variable | `https://lecturecraft-web.onrender.com` |
| `PIXABAY_API_KEY` | Secret | Optional Pixabay API key for stock video and photo search |
| `PEXELS_API_KEY` | Secret | Optional Pexels API key for stock video and photo search |
| `GEMINI_IMAGE_MODEL` | Variable | Optional image model override; default: `gemini-3.1-flash-lite-image` |

The `EDGE_TTS_SHARED_SECRET` value must match the Render `LECTURECRAFT_SHARED_SECRET` exactly. Do not send the value in chat or commit it to GitHub.

3. Optionally set `GEMINI_MODEL` (default: `gemini-3.8-flash`) and `GEMINI_TTS_MODEL` (default: `gemini-3.8-flash-tts`) if your Gemini project supports those models. Add `PIXABAY_API_KEY` to enable Pixabay stock video/photo search. `PEXELS_API_KEY` is optional; Pexels currently reports that new API key issuance may be paused. If neither stock key is configured, the Worker falls back to Wikimedia Commons where available (no API key; individual licenses vary).
4. Save the settings and deploy the Worker again.
5. Copy the Worker HTTPS URL into LectureCraft's AI companion and press **Connect**. The app checks `/health` before enabling AI chat.

## Render services

- Static website: `https://lecturecraft-web.onrender.com`
- Edge TTS relay: `https://lecturecraft-edge-tts-jo6f.onrender.com`

The relay is already deployed from the repository's `render.yaml` blueprint. That blueprint generates `LECTURECRAFT_SHARED_SECRET` on Render. The free Render web service may sleep when idle; its first request after inactivity can take longer.

## API behavior

- `GET /health`: reports Worker readiness and which audio providers are configured. It never returns credentials.
- `POST /chat`: sends the recent conversation and a compact selected lecture excerpt to Gemini.
- `POST /audio`: generates one audio segment (up to 3,200 characters) through Edge TTS first, then Gemini TTS if Edge TTS is unavailable.
- `POST /script-scenes`: asks Gemini to divide a supplied script into a source-faithful storyboard of short narration scenes and stock-media search terms.
- `POST /generate-image`: optionally generates one educational illustration for a scene using Gemini 3.1 Flash Lite Image. It uses the existing `GEMINI_API_KEY`; the browser calls it only after the user presses the scene's Generate AI illustration button. This image model has no free API tier; current published 1K output pricing is approximately USD $0.0336 per image, before any applicable taxes or changes to provider pricing.
- `GET /media-search?q=...&type=video|photo`: searches configured Pexels/Pixabay providers, then Wikimedia Commons as a no-key fallback. The browser lets users review and replace each selected asset before rendering.

The browser processes source files locally. Only chat messages and selected lecture excerpts are sent to the Worker when the user chooses to use the AI companion.

## Security and privacy

- Keep `GEMINI_API_KEY` and `EDGE_TTS_SHARED_SECRET` as Cloudflare secrets.
- `ALLOWED_ORIGIN` is required. The Worker fails closed for chat/audio requests until it is set to the exact published site origin.
- The origin check is a browser access control, not user authentication. Before sharing the Worker publicly, add Cloudflare rate limiting / abuse protection.
- The Worker limits request sizes, message counts, and processing time. It does not intentionally retain lecture files or chat history.
- Gemini text and TTS usage are subject to provider quotas, terms, and possible billing. Free-tier capacity is not unlimited. AI image generation is a separate paid API capability with no free tier for the configured image model; it is opt-in per scene and must never be triggered automatically. Avoid sending confidential material through a free-tier API key.
- Pixabay API usage has request limits and caching/attribution requirements; show the provider and contributor credits and review the current Pixabay API terms. Pexels also requires a prominent provider link and contributor credits. Wikimedia Commons assets have item-specific licenses; the file page is linked so users can inspect the exact license and attribution conditions.

## Troubleshooting

- **AI Connect says the Worker is not configured:** confirm `GEMINI_API_KEY` exists as a Cloudflare secret and `ALLOWED_ORIGIN` equals `https://lecturecraft-web.onrender.com`.
- **Audio says no provider is configured:** check `EDGE_TTS_URL`, `EDGE_TTS_SHARED_SECRET`, and the matching Render `LECTURECRAFT_SHARED_SECRET`; Gemini TTS also requires `GEMINI_API_KEY`.
- **429 or quota response:** wait and retry, or use the device Listen tool for playback.
- **First audio request is slow:** the free Render relay may be waking from idle.
- **Large request:** split the lecture into smaller selections.
