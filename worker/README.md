# LectureCraft AI Worker (Cloudflare)

This Worker provides a small Gemini-powered chat endpoint. The browser never receives the Gemini API key.

## Setup
1. Create a Cloudflare Worker and paste `worker/index.js` into its editor, or deploy this folder with Wrangler.
2. Create a Gemini API key in Google AI Studio.
3. Add it as a Worker secret named `GEMINI_API_KEY` (never put it in GitHub or the website).
4. Deploy the Worker and copy its HTTPS URL.
5. Open LectureCraft, paste the Worker URL into the AI companion's connection field, and connect.

For Wrangler, from this repository root:

```sh
npx wrangler deploy worker/index.js --name lecturecraft-ai
npx wrangler secret put GEMINI_API_KEY
```

The Worker uses the Gemini 2.5 Flash API. Availability, quotas, and pricing depend on Google's current terms and your account; this repository does not guarantee unlimited free usage.

## Privacy
When AI chat is used, the current conversation and a compact excerpt of the loaded lecture (title, section headings and the first eight paragraphs per section) are sent to the Worker and then to Google Gemini. The lecture is not sent until the user sends a chat message. The Worker has no database and does not retain chat history by design. Do not upload confidential or sensitive material.

## Supported approved actions
- Change the document page design and vocabulary display options.
- Rewrite one selected lecture section, after the user approves the proposal.

The chat can discuss future website features, but it cannot commit website source-code changes or deploy the site. Those require a separate development workflow.
