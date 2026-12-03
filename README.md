# LectureCraft

LectureCraft is a lightweight, browser-first lecture formatting workspace.

## Current features
- Import one PDF, DOCX or TXT lecture (40 MB maximum).
- Extract selectable PDF text with Mozilla PDF.js.
- Extract DOCX text with Mammoth.js.
- Detect likely headings and arrange the lecture into editable sections.
- Keep the original English text and allow edits in the preview.
- Highlight selected academic vocabulary and show a small Arabic starter glossary.
- Ask-the-lecture retrieval: match a question to relevant source passages and show the source section.
- Structural mind map, vocabulary flashcards, a small vocabulary quiz, and a study outline.
- Browser text-to-speech playback for the lecture.
- Export edited text as TXT or DOCX; use the browser print dialog to save as PDF.
- Process files locally in the browser. No upload endpoint or account is used by this static version.

## Important limitations
- Scanned/image-only PDFs are not OCR-processed yet.
- Heading detection is heuristic; review the section breaks and edit them before export.
- The Arabic glossary and vocabulary quiz use a small dictionary, not contextual AI translation. Confirm each meaning against the lecture.
- The Q&A tool retrieves matching passages by keyword; it is not an AI answer engine. The mind map and study guide reflect extracted document structure rather than inferred ideas.
- Browser read-aloud uses device speech synthesis; it is not a generated podcast.
- This repository currently contains a static browser application. AI explanations require a separately configured secure backend. Never put an API key in `app.js` or any browser-delivered file.

## Run locally
Serve this folder with any static web server, then open `index.html`. A local server is recommended for module loading and PDF.js workers.

## Hosting
The app can be hosted as a static site on GitHub Pages. In the repository, open Settings → Pages and set the build/deployment source to GitHub Actions. The included workflow deploys the root folder after each push to main. No paid server is required for the current local-processing features.

## Main files
- `index.html`: interface and styles.
- `app.js`: import, extraction, structuring, glossary and export logic.

## Dependencies (loaded from pinned CDN versions)
- PDF.js 6.5.438 — PDF text extraction.
- Mammoth.js 1.9.0 — DOCX text extraction.
- docx.js 9.5.1 — DOCX generation.

## Privacy
The selected file is read with the browser File API and processed locally. The app does not send its contents to a LectureCraft server. Third-party library files are fetched from CDNs when needed.


## AI companion
- A separate conversational panel can discuss the lecture and the LectureCraft project.
- The assistant can propose supported document/design changes; the user must approve each proposal before it is applied.
- The AI backend is an optional Cloudflare Worker in `worker/index.js`. Configure the `GEMINI_API_KEY` secret there and connect its HTTPS URL in the app.
- See `worker/README.md` for setup, privacy and limitations. No API key is included in the repository.
