# LectureCraft AI Worker — Gemini

This Cloudflare Worker provides the private server-side connection between LectureCraft and the Gemini API. The browser never receives the Gemini API key.

## Deploy

1. Create a Cloudflare Worker.
2. Deploy the contents of `worker/index.js` as the Worker entry point.
3. In **Settings → Variables and Secrets**, add a secret named `GEMINI_API_KEY`.
4. Optionally add a plain-text variable named `GEMINI_MODEL` (default: `gemini-3.8-flash`).
5. Optionally add `GEMINI_TTS_MODEL` (default: `gemini-3.8-flash-tts`) if your project has access to another supported Gemini TTS model.
6. Optionally add `ALLOWED_ORIGIN` with the exact origin of your published site, for example `https://YOUR-USERNAME.github.io`. Do not include a page path or trailing slash.
7. Deploy, then copy the Worker HTTPS URL into LectureCraft and press **Connect**. The app checks the Worker's `/health` endpoint before marking it connected.

With Wrangler, from the repository root:

```sh
npx wrangler deploy worker/index.js --name lecturecraft-ai
npx wrangler secret put GEMINI_API_KEY
```

To use a different model, configure `GEMINI_MODEL` as a Worker variable. Keep all API keys in Cloudflare Secrets; never put them in `index.html`, `app.js`, GitHub, or browser storage.

## API behavior

- `GET /health`: reports whether the Worker is reachable and whether its Gemini secret is configured. It never returns the secret.
- `POST /chat`: sends the conversation and a compact, relevance-selected lecture excerpt to Gemini.
- `POST /audio`: converts a short transcript segment into a complete WAV file using the Gemini Interactions API and `GEMINI_TTS_MODEL` (defaults to `gemini-3.8-flash-tts`). Accepts one segment of up to 3,200 characters and an allowlisted voice/style; returns base64 WAV data. The browser combines the segments into chapter and full-lecture files.
- Uses Gemini structured JSON output so the browser receives a predictable response shape.
- Validates supported actions before returning them to the browser.
- Requires exact source quotations for factual AI answers, section rewrites, diagrams, flashcards and quiz questions; the Worker verifies each quotation against the supplied excerpt.
- Limits request size, message count, per-message length, and lecture context size; applies a request timeout.
- Supports approved actions only: document design changes, rewriting a selected section, creating a study pack, and creating a Mermaid diagram.
- The browser verifies the Worker URL before sending lecture excerpts and applies a client-side request timeout.
- The browser must display each proposed change and wait for the user's explicit **Approve and apply** action.

The Worker does not commit source-code changes or deploy the website.

## Privacy and cost

When the AI companion is used, the recent chat and selected lecture excerpts are sent to this Worker and then to Google Gemini. The original file is processed in the browser and is not uploaded as a file by this app. The Worker has no database and does not intentionally retain chat history.

Gemini text and TTS API usage may be subject to quotas, account eligibility, data-use terms, and billing. Google states that free-tier content may be used to improve its products, while paid-tier content is not; avoid sending confidential or personal material through a free-tier key. TTS free access is subject to availability and limits, not unlimited generation. Check current terms and pricing for your Google AI Studio project. A public Worker URL can be called by other people; configure `ALLOWED_ORIGIN` for browser-origin control and add Cloudflare rate limiting / abuse protection before sharing the site widely. CORS is not authentication and does not prevent direct non-browser requests.

## Troubleshooting

- **Connection failed:** check the exact Worker URL and confirm that `GET /health` returns `configured: true`.
- **Missing key:** add `GEMINI_API_KEY` as a Cloudflare secret, then redeploy.
- **429 / quota response:** wait and retry later; check Gemini project quotas.
- **Large request:** ask a narrower question or use a smaller lecture section.
- **Diagram not rendered:** ask the AI to simplify the diagram; Mermaid rendering is restricted to supported flowcharts and mind maps.
