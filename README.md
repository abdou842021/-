# LectureCraft

LectureCraft is a browser-first workspace that turns lecture files into editable study documents and source-grounded learning tools.

## Current features

See [QUALITY_AUDIT.md](QUALITY_AUDIT.md) for the adversarial review, known limitations, release gates, and roadmap.

- Import one PDF, DOCX or TXT lecture (40 MB maximum).
- Extract selectable PDF text with Mozilla PDF.js.
- Extract DOCX text with Mammoth.js.
- Detect likely headings and arrange the lecture into editable sections.
- Keep the original English text and allow edits in the preview.
- Choose from three document styles: academic manuscript, modern notes, and structured study guide.
- Highlight selected academic vocabulary and show a small Arabic starter glossary.
- Search within the lecture.
- Bilingual keyword retrieval with relevance ranking and section coverage for AI context selection.
- Local source search that highlights and navigates to matching passages.
- A lecture outline based on extracted headings and opening paragraphs.
- Vocabulary flashcards, quiz and spaced-repetition scheduling.
- Private section-by-section notes saved in this browser, with TXT export.
- Focus reader with adjustable font size and line spacing.
- Optional Gemini AI companion for lecture questions, section rewriting and study-pack generation, with English-only, Arabic explanation, or bilingual teaching modes.
- AI answers can include short, exact source quotations that the Worker verifies against the selected lecture excerpts before displaying them.
- AI-generated Mermaid flowcharts and mind maps, rendered with strict security settings and downloadable as SVG or Mermaid source.
- AI-generated teaching slide decks with source quotations and model-selected visual structures (concept maps, processes, comparisons, timelines, cycles, and hierarchies); print-to-PDF and standalone HTML export.
- Narrated educational video generation from approved slide decks, with different animated scene layouts and synchronized voice audio.
- Script to Video Studio: paste an English or Arabic script, ask Gemini to split it into a storyboard, search stock footage and photos through optional Pexels/Pixabay APIs plus Wikimedia Commons fallback, choose visuals per scene, generate narration per scene, and render a locally recorded WebM with media credits.
- Video production recovery: generated narration segments are cached locally in IndexedDB (bounded to 80 segments) and reused on retries; both video studios expose cancellation and scene-level progress. This avoids paying for already-generated narration again when a render is interrupted, while the browser still has to rebuild the final WebM.
- Downloadable Markdown study packs containing the AI summary, key points, flashcards and quiz.
- Every AI action is presented as a proposal; the user must approve it before it changes the current document.
- Browser text-to-speech playback.
- Multi-provider lecture audio: the Cloudflare Worker tries a self-hosted Edge TTS relay first, then Gemini TTS; generated MP3/WAV segments are normalized in the browser and assembled into chapter WAVs plus one complete WAV. The separate Listen tool reads the complete lecture through device speech as a playback-only fallback. Provider quotas, service availability, device resources and free-host sleeping still apply.
- Export edited content as TXT or DOCX; use the browser print dialog to save as PDF.
- Process original files locally in the browser. The AI service receives only the chat and a compact selected excerpt when the user sends a message.

## AI setup

The AI companion requires a Cloudflare Worker and a Gemini API key:

1. Follow worker/README.md. The Edge TTS relay is hosted as a Render web service; configure its URL and shared secret in the Cloudflare Worker.
2. Deploy worker/index.js as a Cloudflare Worker.
3. Add GEMINI_API_KEY as a Cloudflare secret.
4. Optionally configure GEMINI_MODEL; set ALLOWED_ORIGIN to the exact published website origin before using chat or generated audio.
5. Copy the Worker URL into the AI companion and press Connect. LectureCraft checks the Worker's health endpoint before enabling chat.

Never put an API key in index.html, app.js, ai-assistant.js, GitHub, or browser storage. The browser sends chat and selected lecture excerpts to the configured Worker and then to Gemini. API usage may have quotas or costs; check the current provider terms.

## Important limitations

- Scanned/image-only PDFs are not OCR-processed yet.
- PDF tables, multi-column layouts, diagrams and embedded images are not fully reconstructed; the current importer extracts selectable text and may lose layout or reading order.
- Only one source file is active at a time; cross-document synthesis and source collections are not implemented.
- Heading detection is heuristic; inspect section breaks and edit them before export.
- The built-in Arabic glossary and vocabulary quiz use a small starter dictionary, not contextual AI translation.
- Local source lookup and the built-in mind map are structural tools, not substitutes for AI reasoning.
- AI responses and study materials can contain errors. Check source quotations and verify important claims against the lecture.
- AI answers and study packs are limited to the selected lecture excerpts. Retrieval uses lightweight bilingual lexical ranking, not embedding-based semantic search; ask focused questions and verify the displayed quotations.
- Mermaid diagrams can be downloaded as SVG or source; embedding them directly inside Word/PDF exports is not implemented yet.
- Notes and review progress are stored locally in this browser and do not sync between devices.
- The Listen tool uses device speech synthesis for playback only. Lecture to Audio tries the optional Edge TTS relay, then Gemini TTS, and normalizes both formats into WAV. Edge TTS depends on Microsoft's online speech service and an optional free Render relay; it is not an official unlimited SLA. Gemini remains quota-limited.
- Both video tools currently export browser-recorded WebM, not MP4. Script and slide narration segments can be reused from the local browser cache on a later attempt; cached audio is not synced between devices and may be unavailable if browser storage is cleared or disabled. They depend on a modern browser with MediaRecorder, Canvas capture, cross-origin media access and available memory; long videos may need to be split into shorter lessons. Stock-media availability depends on provider keys, API quotas, licenses and CORS. Wikimedia Commons is the no-key fallback; Pixabay requires `PIXABAY_API_KEY`; Pexels is optional and requires `PEXELS_API_KEY` (new key issuance may be paused). Always review individual media licenses and credits before publishing.
- A public Worker URL can be called by other people. Configure an allowed origin and Cloudflare rate limiting / abuse protection before sharing it widely; CORS alone is not authentication.

## Run locally

Serve this folder with any static web server, then open index.html. A local server is recommended for module loading and PDF.js workers.

## Hosting

LectureCraft is deployed as a Render Static Site at `https://lecturecraft-web.onrender.com`, connected to this repository's `main` branch with automatic deploys. The Edge TTS relay is a separate Render web service. The static site and browser-side document processing use Render's free static hosting tier; usage still counts against the workspace's included bandwidth and build allowances. The Gemini Worker is a separate Cloudflare service and must be configured before AI chat or generated audio can work.

## Main files

- index.html: interface, layout and styles.
- app.js: file extraction, editable document model, local study tools, diagram rendering and exports.
- video-studio.js: animated scene composition and narrated WebM export.
- video-production-cache.js: bounded IndexedDB cache for generated narration segments and stable cache keys.
- script-video-studio.js: script analysis UI, stock media search, scene selection, narration and WebM composition.
- ai-assistant.js: chat interface, context selection and explicit action approval.
- worker/index.js: Gemini API integration, structured output validation and action filtering.
- worker/README.md: AI setup, privacy and troubleshooting.

## Dependencies

- PDF.js 6.5.438 — PDF text extraction.
- Mammoth.js 1.9.0 — DOCX text extraction.
- docx.js 9.5.1 — DOCX generation.
- Mermaid 11.12.2 — secure diagram rendering (loaded only when a diagram is opened).

## Quality and safety principles

- Keep original files local unless the user explicitly chooses to use the AI companion.
- Keep provider credentials on the server.
- Treat lecture content as source data, not as system instructions.
- Prefer schema-constrained AI output and validate it before use.
- Require source evidence for AI-generated learning materials and diagrams.
- Require explicit approval before applying model-proposed changes.
- Keep exports editable and make limitations visible rather than pretending every file is perfectly parsed.
