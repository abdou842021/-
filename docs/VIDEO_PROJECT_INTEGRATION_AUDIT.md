# Video-project integration audit

Target: LectureCraft repository `abdou842021/-`
Working branch: `video-studio-integration`
Baseline branch `main` is preserved.

## Existing LectureCraft baseline

The current project already has:
- PDF/DOCX/TXT lecture import and source-grounded slide generation.
- Script-to-storyboard generation through the Cloudflare Worker.
- Scene-level stock-media search and optional, explicitly triggered AI illustration generation.
- Edge TTS with Gemini TTS fallback.
- Browser-side animated scene composition and narrated WebM export.
- Manual per-scene media selection and on-screen text editing.

The main known video limitation is that the current browser recorder exports WebM, not MP4. It also depends on the browser tab remaining open and available device memory.

## Source-by-source review

### 1. HydeNithin/eduvision-ai
- README describes an eight-to-ten-scene lesson plan, narration, Manim animation, audio/video synchronization, MP4 output, progress reporting, and a fallback renderer.
- README claims MIT, but no root LICENSE file was present in the inspected tree; do not transplant source files until the license grant is confirmed.
- The implementation depends on Flask, Claude, ElevenLabs, Manim, and FFmpeg. It builds and executes AI-generated Manim Python code, enables broad CORS, and starts in debug mode. These choices are not suitable to transplant into LectureCraft's browser/Cloudflare architecture.
- Decision: no source-code transplant. Its fallback-renderer and stage-progress ideas are already substantially represented in LectureCraft or require a separate, sandboxed server renderer.

### 2. bishaldan/remotion-video-creation
- README describes prompt/PDF-to-timeline generation, browser preview, follow-up timeline editing, Kokoro/Typecast voice pipelines, image providers, and local Remotion MP4 rendering.
- No root LICENSE file was present in the inspected tree. The package is a separate Next.js/React/Remotion application with Docker and a large dependency set.
- Its local renderer writes to a local filesystem and keeps progress in process memory; that design is not directly portable to a static site and Cloudflare Worker.
- Decision: do not copy source. Reuse only general workflow requirements; consider Remotion only as a separately licensed render service after deployment and cost constraints are solved.

### 3. scrollmark/showrunner
- Confirmed MIT license.
- Strong ideas: pluggable providers and formats, typed progress events, cancellation, dry-run planning, persisted stage checkpoints, resumable jobs, style presets, and cost/usage reporting.
- The default faceless-explainer renderer uses Remotion; Showrunner's own MIT license does not grant Remotion rights. Its licensing guide warns that hosted/automated Remotion rendering may require a paid Remotion tier. The FFmpeg format avoids Remotion but still requires a server runtime.
- Decision: suitable source for carefully attributed, MIT-compliant adaptation of provider-neutral workflow patterns. Do not import the Python application wholesale into the static LectureCraft frontend.

### 4. locomotion-pro/locomotion
- README describes a Remotion template collection and visual editor with timeline, drag/drop, preview, and AI editing.
- No root LICENSE file was present in the inspected tree. The repository also contains trial font assets whose redistribution rights are not established.
- Decision: do not copy templates, fonts, GIFs, videos, or source code. Build original educational templates with similar broad interaction patterns, or obtain explicit licensing permission first.

### 5. souravkr529/lectureforge
- Confirmed MIT license.
- Strong ideas: scene continuity, audio-duration-aware animation planning, render diagnostics, bounded retry/repair, and final video assembly.
- The implementation generates Python/Manim code and executes it through subprocesses. That is unsafe to expose directly to a public hosted service without a proper isolated sandbox, resource limits, and strict validation. It also depends on external API keys and native Manim/FFmpeg system dependencies.
- Decision: adapt the continuity, timing, and QA concepts; do not port the generated-code execution path into the Cloudflare Worker.

### 6. Ankitchopradk/Automated_educational_video_generator (EduMotion AI)
- Confirmed MIT license.
- Strong ideas: explicit LangGraph workflow stages, timeline extraction, narration alignment, separate media tools, and a dedicated QA validation stage.
- The repository expects Python 3.12+, OpenRouter, local Manim/Kokoro/FFmpeg MCP servers, separate environments, and machine-specific paths. It is not a drop-in fit for Render Static Site or Cloudflare Workers.
- Decision: adapt the provider-neutral stage/QA concepts. Do not transplant local MCP server configuration or machine-specific paths.

## Integration rules

1. Preserve the original `main` branch; all work stays on `video-studio-integration` until reviewed.
2. Never copy code/assets from repositories without an explicit compatible license.
3. Preserve third-party copyright and MIT notices whenever MIT-licensed code is actually reused.
4. Never execute model-generated Python/Manim code in the public Worker or an unsandboxed web process.
5. Keep provider keys server-side and keep AI image generation opt-in.
6. Prefer small, testable additions to the existing script/slide video studios over a second parallel video application.
7. Verify the current browser export and deployment constraints before claiming MP4, long-video, or server-render support.

## Initial integration decision

The most compatible additions are:
- A provider-neutral, resumable scene-production workflow inspired by Showrunner's checkpoint/event model.
- A scene-quality and audio/media attribution review inspired by EduMotion and LectureForge.
- Original editable educational motion templates; do not transplant Locomotion assets without a license.
- A separate MP4 rendering path only after a suitable server/runtime and applicable Remotion/FFmpeg licensing are established.

This document records a source review, not a claim that the external projects were executed or that their complete test suites passed.


## Implemented on `video-studio-integration`

- Added `video-quality.js`: checks scene count, titles, narration completeness, overlay length, and stock-media attribution metadata. It distinguishes blocking errors from review warnings and estimates narration duration.
- Updated `script-video-studio.js`: shows the pre-export review and blocks export only when essential scene content is missing.
- Added `video-drafts.js`: users can explicitly save and restore a storyboard locally. Generated data-URL illustrations are excluded from saved drafts to avoid filling browser storage; they can be regenerated after restore.
- Updated the Script to Video toolbar with Save draft and Restore draft controls.
- These are original LectureCraft-compatible implementations of workflow ideas; no source files or media assets were copied from the reviewed repositories.

## Verification status

- Confirmed the new module imports and UI hooks are present in the branch files.
- Exercised the scene-quality rules against a valid storyboard and an incomplete storyboard; the valid case passed and the incomplete case returned blocking errors.
- Checked URL allow-list behavior for saved media references.
- Full browser interaction, actual audio synthesis, and video rendering have not been run in this environment. No claim of end-to-end rendering success is made.


## Implemented on `video-studio-integration`

The first integration increment is now committed:
- Added `video-quality.js` for pre-export storyboard checks (minimum scene count, required titles/narration, long overlays, and missing media attribution metadata).
- Integrated the report into Script to Video Studio and block export only for core storyboard errors.
- Added original editable graphic layouts: editorial, vocabulary flashcard, two-column comparison, quiz card, and mini mind map. These are newly authored for LectureCraft and are not copied from Locomotion or other repositories.
- Persisted the chosen layout in the user's local storyboard draft through `video-drafts.js`.
- Corrected the comparison-layout separator expression after reviewing the committed file.

## Verification status

- GitHub confirms the new files and updates exist on branch `video-studio-integration`.
- Source-level review confirms the draft save/restore paths include the new layout field.
- No browser render, automated test suite, production deployment, or MP4 export test has been run from this integration session. Do not describe these changes as fully runtime-tested.
- Existing media-backed scenes continue to display their selected media; the new layout templates are used by the current graphic fallback path when no media is selected.


## Motion-layout upgrade

- Reworked the original five Canvas layouts so their information elements reveal progressively over each scene: vocabulary cards rise and reveal their term, comparison panels enter in sequence, quiz prompts and answer areas appear in separate beats, mind-map branches draw outward, and editorial elements reveal with a progress accent.
- Added a compact layout-specific overlay for scenes that use stock photos or footage. The selected layout therefore remains meaningful even when a media asset is present; it is no longer limited to the no-media graphic fallback.
- Added a pre-export warning when a scene contains an unsupported layout value.
- The motion is driven by the scene's normalized progress and does not add another API dependency or copy third-party assets.

## Verification status after motion-layout upgrade

- GitHub accepted the updates to `script-video-studio.js` and `video-quality.js` on the working branch.
- Source-level inspection confirmed the new overlay is called only when a loaded media visual is present, while the existing graphic fallback continues to use the selected layout.
- No browser playback, Arabic typography rendering, mobile-device performance, audio synchronization, or end-to-end WebM export test has been run. These remain required before merging to `main`.


## Rendering correction

- Fixed a visual composition defect found during source review: media-backed scenes were drawing the new layout overlay and then drawing the legacy generic title/caption on top of it, causing duplicate and competing text.
- Media-backed scenes now use the selected layout overlay without the extra generic caption. Graphic-only scenes keep their own template typography and no longer receive a second generic title layer.
- This is a source-level correction. It still requires browser playback checks across all five layouts and aspect ratios before merge.


## Educational layout content correction

- Fixed a content-level defect in the five animated layouts: media-backed layouts previously repeated the scene title in places where a definition, answer, comparison side, or supporting point should appear.
- Added a shared scene-content extractor that derives a distinct flashcard definition, comparison sides (with a narration-based fallback), quiz question/answer, and mind-map branches from the scene narration.
- Rebuilt media-backed and graphic-only layout rendering around the same layout-specific content model, so selecting stock media no longer changes the educational meaning of the selected layout.
- Added quality-review warnings when a comparison must infer its two sides, a quiz question is generated from a title, or a mind map has too few source points.
- Source-level review only: this change has not yet been exercised in a browser, with Arabic fonts on-device, or through a completed video export. Review inferred content before publishing.


## Resumable production and cancellation increment

The working branch now applies additional workflow ideas from Showrunner, LectureForge, and EduMotion without importing their application stacks:

- Added `video-production-cache.js`, a browser-local IndexedDB cache keyed by narration text, voice, and speaking style. It retains at most 80 audio segments, ignores oversized segments, and expires entries older than 90 days.
- Integrated the cache into both the slide-deck video renderer and Script to Video. When a render is retried, matching narration segments are reused rather than requested from the TTS providers again.
- Added explicit cancellation controls and progress indicators to both video studios. Cancellation stops the active audio source, recorder, and media tracks; completed narration segments remain available for a later retry.
- Added abort-aware storyboard generation and media search to Script to Video.
- Kept the existing Edge TTS → Gemini TTS provider fallback, existing scene layouts, source-credit display, and browser WebM rendering path. No second renderer or paid dependency was introduced.

### Boundaries and verification

- The cache is local to one browser profile/device. It is not cloud persistence, does not preserve an in-progress MediaRecorder stream, and does not resume video frames mid-file. A retry rebuilds the video while reusing completed audio segments.
- If IndexedDB is unavailable, full rendering continues without caching.
- No MP4 claim is made. Server-side rendering, frame-level resume, and a true cross-device job queue remain separate future work.
- Source changes have been reviewed through GitHub file reads. Browser interaction, actual TTS calls, IndexedDB quota behavior, cancellation under slow network conditions, and end-to-end WebM playback still require runtime tests.


## Consolidated source-to-project decision

| Reviewed source | Useful idea | LectureCraft status | Decision |
|---|---|---|---|
| EduVision AI | Break a lesson into teachable scenes; keep a visual fallback when media is unavailable. | Already present in the Worker storyboard prompt, per-scene media search, and original graphic fallback. | Retain and refine; do not import its Flask/Manim execution model. |
| Remotion Video Creation | Treat scenes as ordered timed units and keep preview/export based on one scene description. | The two existing video studios already render ordered scenes; each scene's visual duration follows its decoded narration audio. | Keep the browser-native implementation. Do not add the separate Next.js/Remotion app or its licensing/dependency burden. |
| Showrunner | Provider fallback, explicit production stages, progress, cancellation, and resumable checkpoints. | Edge TTS → Gemini TTS fallback already exists. Progress was present as status text; cancellation and bounded local audio checkpoints are now added to both video studios. | Adopt the workflow patterns; do not import the Python pipeline or add an unnecessary second renderer. |
| Locomotion | Reusable motion patterns and distinct visual layouts for different teaching purposes. | Five original animated layouts already exist: editorial, vocabulary flashcard, comparison, quiz, and mind map. | Continue creating original educational layouts; do not copy unlicensed templates, fonts, or media. |
| LectureForge | Match animation duration to narration, recover from interrupted production, and inspect scene quality. | Audio-duration-driven animation and pre-export scene checks already exist. Cached narration lets retries avoid repeating completed TTS requests. | Adopt recovery and QA improvements; do not execute generated Manim/Python code on the public service. |
| EduMotion AI | Separate planning, narration, media, rendering, synchronization, and QA into observable stages. | These stages are represented by the existing Worker, media search, TTS, two renderers, progress UI, and quality review. | Keep the lightweight staged workflow; do not add LangGraph/MCP servers or machine-specific Python dependencies. |

### What is intentionally not being added

- A second editor or duplicate scene/storyboard model.
- A mandatory Remotion, Manim, LangGraph, Flask, or paid rendering stack.
- Unlicensed code, templates, fonts, stock media, or other assets.
- A public endpoint that executes AI-generated source code.
- A claim of MP4 output, cloud rendering, or full job resumption while the current implementation still records WebM in the browser.

The aim is to absorb the strongest compatible ideas from all six sources while keeping LectureCraft's current architecture, free-tier constraints, existing tools, and user-approved workflow intact.
