# Urban Air Quality Assistant

> PromptWars Challenge 6: a GenAI assistant that helps families and communities navigate severe winter smog.

**Live demo:** see the deployed link in the submission · **Stack:** Node.js 20 (zero dependencies), Gemini on Vertex AI, Google Cloud Run

## Chosen vertical / persona

**Urban air quality advisor for households.** The user is a family member in a smoggy city (parent, caregiver, student, shared-housing resident). They want practical, affordable guidance for *their* situation, and they want to understand *why* each choice matters.

## How it works

1. The user enters their city plus optional context: home type, main commute, household members, health considerations (e.g. child with asthma) and lifestyle notes.
2. The server geocodes the city and fetches **live AQI / PM2.5 / PM10** (Open-Meteo Air Quality API, no key required).
3. The context and live readings go to **Gemini 2.5 Flash on Vertex AI**, constrained by a JSON response schema.
4. The UI renders three sections, each item carrying an explicit **impact** line:
   - **Low-emission daily routines** (commute, cooking, timing of outdoor activity)
   - **Indoor air quality hacks** (sealing, DIY filtration, avoiding indoor sources)
   - **Sustainable alternatives** ("instead of X, switch to Y")
   - plus an overall impact summary and risk level.

## Approach and logic

- **Context-driven decisions:** advice adapts to the AQI band, home type, commute and vulnerable household members; the prompt tells the model to prioritise them.
- **Impact explained:** the system instruction requires every suggestion to state its effect (estimated kg CO2 or PM2.5 exposure reduction) and to mark figures as estimates.
- **Grounded, with graceful degradation:** live readings are passed to the model. If the AQI lookup fails, the app says so and the model reasons from typical winter smog conditions rather than inventing numbers.
- **Structured output:** `responseSchema` forces valid JSON, so the UI never parses free text.
- **Responsible AI:** no diagnosis; symptoms are redirected to a doctor; disclaimers shown on every result.

## Google services used

| Service | Role |
|---|---|
| Gemini 2.5 Flash (Vertex AI) | Generates the personalised, structured plan |
| Cloud Run | Hosts the container, scales to zero |
| Cloud Build / Artifact Registry | Builds the image from source |
| Service account (ADC) | Keyless auth to Vertex AI: no API keys in code or env |

## Code quality, security, efficiency, testing, accessibility

- **Structure:** `server.js` (HTTP, Vertex + AQI calls), `lib.js` (validation, prompt, schema; pure and testable), `public/index.html` (UI).
- **Security:** no secrets in the repo (keyless service-account auth); input validated, length-capped and control characters stripped; body size limit (10 KB); per-IP rate limit; strict Content-Security-Policy; the UI only uses `textContent` (never `innerHTML`), so model output cannot inject markup; container runs as non-root.
- **Efficiency:** zero npm dependencies, 256 MiB container, `thinkingBudget: 0` for low latency, token caching, max 3 instances.
- **Testing:** `npm test` (Node built-in test runner) covers validation, sanitising, AQI categories, prompt building and the HTTP routes.
- **Accessibility:** semantic landmarks and labels, skip link, `aria-live` results region with focus management, visible focus rings, light/dark via `prefers-color-scheme`, responsive layout, no colour-only meaning.

## Run locally

```bash
export GOOGLE_CLOUD_PROJECT=<your-project>
export VERTEX_ACCESS_TOKEN=$(gcloud auth print-access-token)
npm start        # http://localhost:8080
npm test
```

## Deploy

```bash
gcloud run deploy urban-air-assistant --source . --region us-central1 \
  --allow-unauthenticated --set-env-vars GOOGLE_CLOUD_PROJECT=<your-project>
```
The Cloud Run service account needs the `Vertex AI User` role (the default compute account has it in most projects).

## Assumptions

- Estimates (CO2, exposure reduction) are indicative, produced by the model, and labelled as such.
- AQI comes from a free public model-based API; it may differ from official local station readings.
- Users are in a location the geocoder can resolve; otherwise the app falls back to general guidance.
- General wellness guidance only, not medical advice.
