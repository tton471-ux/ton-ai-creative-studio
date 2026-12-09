# TON AI Creative Studio

Responsive web-first production workspace (Android-friendly/PWA-ready) for a Claude → OpenAI Image → ElevenLabs workflow.

## Current starter scope
- Claude project planning endpoint with structured JSON production plan.
- OpenAI image generation endpoint.
- ElevenLabs multilingual text-to-speech endpoint.
- Responsive Thai dashboard with language and aspect-ratio controls.
- Render Blueprint starter configuration.
- API keys stay on the server; never place provider keys in browser code.

## Requirements
- Node.js 20+
- Anthropic API key
- OpenAI API key with image generation access
- ElevenLabs API key and a permitted Voice ID

## Local setup
1. Copy `server/.env.example` to `server/.env`.
2. Add API keys to `server/.env`.
3. From repository root run `npm install`.
4. Run `npm run dev`.
5. Open the Vite URL shown in the terminal.

## API endpoints
- `GET /api/health`
- `POST /api/projects/plan` — `{ "idea": "...", "language": "auto", "aspectRatio": "16:9" }`
- `POST /api/images/generate` — `{ "prompt": "...", "size": "1536x1024", "quality": "high" }`
- `POST /api/voice/generate` — `{ "text": "...", "voiceId": "..." }`

## Important implementation notes
- The dashboard currently calls Claude to create a plan. Image and voice API endpoints are implemented but are not yet orchestrated from the UI.
- Full automatic scene queue, persistent project storage, image gallery, subtitle timing/export, audio timeline/mixing, user accounts, and deployment wiring are Phase 2.
- Confirm current model availability, pricing, voice permissions, and language support in each provider dashboard before production.
- Never commit `.env` or API keys.
- Render free services may sleep and have limited resources; image/audio generation should use background jobs and persistent object storage for production.

## Deploy
Push this repository to GitHub, then connect it to Render. Review `render.yaml` and configure environment variables in Render. The frontend `VITE_API_URL` must point to the deployed API URL.

## Multilingual voice caveat
The current ElevenLabs Multilingual v2 documentation lists 29 supported languages, and Flash v2.5 lists 32; Thai and Lao are not in those published lists. The first integration therefore treats ElevenLabs as the primary voice provider for supported languages. To meet the Thai/Lao requirement reliably, Phase 2 should add a voice-provider adapter and route unsupported languages to a separately selected TTS provider, or allow a user-selected compatible custom voice after a real language/voice test. Do not promise Thai/Lao ElevenLabs output until tested against the user's account and chosen voice.
