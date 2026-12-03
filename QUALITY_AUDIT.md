# LectureCraft — Adversarial Quality Audit

Audit date: 2026-12-03  
Scope: current `main` branch, static browser app, Gemini Worker, import/export paths, UI claims, and deployment workflow.

This is a code-and-architecture review, not a claim that the app has passed full browser, accessibility, security, or production-load testing. A green syntax workflow is necessary but not sufficient.

## Executive verdict

LectureCraft has a useful browser-first foundation and a clear education-focused identity. It is not yet at the functional depth of ChatGPT or Gemini, and it is materially behind Gemini Notebook / NotebookLM as a source-grounded learning product. The strongest differentiator to pursue is an excellent English-lecture workflow with precise Arabic scaffolding, transparent evidence, editable academic exports, and reliable study practice.

## Work completed in this audit

- Prevented a previous document import from overwriting a newly selected file when asynchronous extraction finishes late.
- Clear the old preview and stale study state immediately when a new file is selected.
- Consolidated reset behavior and cancel browser speech playback on reset.
- Improved AI context retrieval from English-only substring matching to lightweight bilingual lexical ranking, including Arabic tokenization and better coverage across sections for broad requests.
- Added exact source quotations to AI answers. The Worker checks each quotation against the supplied lecture excerpt before returning it; the chat displays the verified quotation and section label.
- Require a verifiable source quotation before accepting a section rewrite.
- Show a readable preview of proposed AI changes before the user approves them.
- Require the AI Worker URL to pass an HTTPS health check before sending lecture content; bound chat requests with a client timeout.
- Stream and cap Worker request bodies before JSON parsing; check byte length rather than JavaScript character count and require JSON content type.
- Improve mobile typography, button/input touch targets, keyboard focus visibility, and reduced-motion handling.
- Make document search highlight and scroll to actual matches instead of only counting them.
- Rename the local structural “Mind map” tool to “Lecture outline” and the local keyword lookup to “Find in lecture” so the interface does not claim those tools are generative AI.
- Expand CI checks for core safeguards and syntax.

## Adversarial findings

| Severity | Finding | Why it matters | Required next step |
|---|---|---|---|
| Blocker | GitHub Pages deployment is not yet confirmed | The workflow has failed at the Configure Pages step because Pages has not been enabled for this repository | In repository Settings → Pages, select GitHub Actions as the source; then rerun deployment |
| Blocker | Gemini Worker is not confirmed deployed | AI chat cannot work until the Worker is deployed and the secret is configured | Deploy `worker/index.js`, set `GEMINI_API_KEY`, configure origin and rate limiting, verify `/health` |
| High | No end-to-end browser tests | Syntax checks cannot detect broken buttons, layout regressions, export corruption, or browser-specific file parsing errors | Add Playwright tests for import, edit, search, reset, export, AI connection, citations, and mobile layout |
| High | Scanned PDFs have no OCR | Image-only lecture PDFs currently fail extraction | Add optional OCR with page-by-page progress and user review of OCR confidence |
| High | PDF layout reconstruction is basic | Multi-column reading order, tables, footnotes, formulas, diagrams, and images may be lost or reordered | Use layout-aware page blocks; preserve page coordinates and distinguish tables/figures from paragraphs |
| High | DOCX extraction is plain-text oriented | Tables, images, styles, headings, headers, footers, equations, and lists are not faithfully reconstructed | Parse DOCX structure, preserve tables/lists/heading hierarchy, and keep a source-to-output mapping |
| High | Retrieval is lexical, not semantic | Arabic/English token ranking is better than the earlier fallback, but paraphrases and conceptual matches may still be missed | Add embeddings and hybrid BM25 + vector retrieval, then rerank with the model; always expose source evidence |
| High | Exact quote verification does not prove claim entailment | A quote can exist in the source yet fail to support the answer's conclusion | Add claim-to-evidence checks, contradiction detection, and a “not found in source” fallback |
| High | Worker has no application-level rate limiter | A public Worker URL can be called outside the website and consume quota | Configure Cloudflare rate limiting or an authenticated gateway before public release |
| Medium | Single active source only | No cross-lecture comparison, semester notebooks, or source collections | Introduce notebooks with multiple sources and stable source IDs |
| Medium | Arabic glossary is a small dictionary | It cannot reliably translate context-sensitive terms or technical phrases | Add contextual AI glossary with source sentence, alternatives, and confidence |
| Medium | Study review is a simple schedule | The current intervals are not a mature spaced-repetition algorithm and the built-in cards rely on dictionary matches | Add editable cards, learning states, and a tested FSRS-style scheduler |
| Medium | Word export is structurally basic | No robust page layout, page numbering, headers, footers, tables, diagrams, or complete RTL handling | Build a document model and professional DOCX templates; test in Microsoft Word and LibreOffice |
| Medium | PDF export relies on browser print | Output varies by browser and print settings | Add deterministic PDF generation with page templates and selectable text |
| Medium | Browser speech is not an audio overview | Device TTS is not a generated lecture podcast and may not support reliable long-form playback | Add a separate optional audio-generation workflow only after rights, cost, and playback handling are designed |
| Medium | External CDN dependencies | Availability, version drift, and supply-chain changes can break imports or exports | Pin dependencies, add integrity checks where supported, and consider self-hosting critical libraries |
| Medium | Local storage is device/browser-bound | Notes and review progress do not sync and can be cleared by browser settings | Add explicit export/import backup before considering accounts or cloud sync |
| Medium | Source and document identity are content-hash based | Identical text in two files may share note keys; metadata and version history are not represented | Use stable document IDs and explicit versioning |
| Medium | Accessibility has not been formally certified | Visual focus and larger controls are improvements, not a WCAG conformance audit | Run axe and manual keyboard/screen-reader tests against WCAG 2.2 AA |
| Low | The app still has several small-font metadata labels and dense panels | Can feel cramped on phones and be difficult to read | Continue mobile usability testing on narrow Android screens |

## Comparison with major products

### Gemini Notebook / NotebookLM

Strengths to learn from:
- Source-grounded answers with citations that link back to original materials.
- Multiple source types and multiple documents in a notebook.
- Study guides, flashcards, quizzes, mind maps, slide decks, and audio/video overviews.
- Clear distinction between source evidence and generated synthesis.

LectureCraft's opportunity:
- Better treatment of English academic vocabulary for Arabic-speaking learners.
- Arabic glosses placed only where useful, without translating the entire lecture.
- High-quality editable Word output with predictable typography and RTL support.
- A focused “lecture → understand → revise → export” workflow.

### ChatGPT and Gemini assistants

Strengths to learn from:
- Natural conversation, instruction following, multimodal input, iterative refinement, and broad task coverage.
- Robust handling of ambiguity and graceful recovery from incomplete requests.

LectureCraft's opportunity:
- Do not attempt to recreate a general-purpose frontier assistant inside a static website.
- Use the model as a specialized educational reasoning layer, with retrieval, source evidence, structured artifacts, and deterministic local tools around it.

## Release gates

Do not call the app production-ready until all of these pass:

1. Pages deployment succeeds and the published site is checked on desktop and Android.
2. Gemini Worker health check passes with the secret present; a real request succeeds.
3. Worker rate limiting and origin policy are configured.
4. Playwright tests pass for PDF, DOCX, TXT, editing, search, reset, Word export, print/PDF, and AI source citations.
5. A test corpus includes clean PDFs, scanned PDFs, multi-column PDFs, tables, long lectures, Arabic text, mixed English/Arabic text, malformed files, and very large files.
6. Exported DOCX opens correctly in Word and LibreOffice; Arabic runs are checked for direction and punctuation.
7. Accessibility checks pass automated and manual keyboard testing.
8. All visible feature labels accurately describe what the feature does.

## Recommended roadmap

### P0 — Make the current release dependable
- Enable Pages and deploy the Worker.
- Add browser-level tests and a representative lecture test corpus.
- Add request throttling and operational error logging without storing lecture contents.
- Add file-import progress, cancellation, and better PDF reading-order handling.

### P1 — Make the AI genuinely useful for lectures
- Hybrid BM25 + embeddings retrieval.
- Claim-level citations and answer verification.
- Multi-document notebooks and source comparison.
- AI glossary, contextual explanations, and section-level question generation.
- Diagram editing and diagram export inside DOCX/PDF.

### P2 — Make the output look and feel professional
- Dedicated Word templates with styles, headers, footers, page numbers, tables, captions, and RTL-aware Arabic.
- Deterministic PDF export.
- A visual theme system with typography and spacing presets.
- Better document navigation, bookmarks, section reordering, undo/redo, and autosave.

### P3 — Distinctive learning features
- Optional audio overviews with transcript and source references.
- Concept maps that show relationships rather than merely listing headings.
- Adaptive quizzes and spaced repetition based on actual learner performance.
- Compare two lectures, detect repeated concepts, and identify contradictions or gaps.

## Current verification status

- JavaScript syntax is checked by GitHub Actions.
- Static feature/safeguard checks are checked by GitHub Actions.
- Full browser behavior, accessibility conformance, export fidelity, and live Gemini calls are not yet certified.
