# LectureCraft AI Worker (Cloudflare)

This Worker provides the LectureCraft chat endpoint using Grok. The browser never receives the xAI API key.

## Setup
1. Create a Cloudflare Worker and paste `worker/index.js` into its editor, or deploy this file with Wrangler.
2. Add your xAI API key as a Worker secret named `XAI_API_KEY`. Never put it in GitHub, the website, or a chat message.
3. Deploy the Worker and copy its HTTPS URL.
4. Open LectureCraft, paste the Worker URL into the AI companion's connection field, and connect.

For Wrangler, from this repository root:

```sh
npx wrangler deploy worker/index.js --name lecturecraft-ai
npx wrangler secret put XAI_API_KEY
```

The Worker calls the xAI API at `https://api.x.ai/v1/chat/completions` with model `grok-4.7` and JSON response mode. API use is billed according to xAI's current usage-based pricing; it is not guaranteed to be free. Check the provider's current account eligibility, terms, pricing, and billing requirements before enabling API access.

## Privacy
When AI chat is used, the current conversation and a compact excerpt of the loaded lecture (title, section headings and the first eight paragraphs per section) are sent to this Worker and then to xAI. The lecture is not sent until the user sends a chat message. The Worker has no database and does not retain chat history by design. Do not upload confidential or sensitive material.

## Supported approved actions
- Change the document page design and vocabulary display options.
- Rewrite one selected lecture section, after the user approves the proposal.
- Create a source-grounded study pack containing a summary, key points, flashcards and a quiz, after approval.

The chat can discuss future website features, but it cannot commit website source-code changes or deploy the site. Those require a separate development workflow.
