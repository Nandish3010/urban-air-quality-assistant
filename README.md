# Urban Air Quality Assistant

> PromptWars Challenge 6: a GenAI assistant that helps families and communities navigate severe winter smog.

**Live demo:** https://urban-air-assistant-919512130399.us-central1.run.app · **Stack:** Node.js 20 (zero dependencies), Gemini on Vertex AI, Google Cloud Run

## Chosen vertical / persona

**Urban air quality advisor for households.** The user is a family member in a smoggy city (parent, caregiver, student, shared-housing resident). They want practical, affordable guidance for _their_ situation, and they want to understand _why_ each choice matters.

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
- **Impact explained (model-estimated):** the system instruction requires every suggestion to state its effect (estimated kg CO2 or PM2.5 exposure reduction) and to mark figures as estimates.
- **Grounded, with graceful degradation:** live readings are passed to the model. If the AQI lookup fails, the app says so and the model reasons from typical winter smog conditions rather than inventing numbers.
- **Structured output:** `responseSchema` forces valid JSON, so the UI never parses free text.
- **Responsible AI:** no diagnosis; symptoms are redirected to a doctor; disclaimers shown on every result.

## Google services used

| Service                         | Role                                                  |
| ------------------------------- | ----------------------------------------------------- |
| Gemini 2.5 Flash (Vertex AI)    | Generates the personalised, structured plan           |
| Cloud Run                       | Hosts the container, scales to zero                   |
| Cloud Build / Artifact Registry | Builds the image from source                          |
| Service account (ADC)           | Keyless auth to Vertex AI: no API keys in code or env |

## Architecture

```
public/            index.html, styles.css (no inline scripts or styles)
public/js/         main.mjs (controller), render.mjs (DOM), viewModel.mjs (pure mapping),
                   options.mjs (form options from /api/options), dom.mjs (typed lookup)
server.js          entry point
src/config.js      all constants and env config (single source of truth, also served to the UI)
src/app.js         routes (dependency-injected, so fully testable offline)
src/http.js        JSON helpers, static whitelist, security headers
src/validation.js  input sanitising and allow-lists
src/prompt.js      system instruction, response schema, prompt builder
src/vertex.js      keyless Vertex AI client (metadata-server token, cached)
src/airQuality.js  geocoding + live AQI client
src/advice.js      validates model output before it reaches the UI
src/rateLimiter.js per-IP sliding window limiter
src/logger.js      structured JSON logs (Cloud Logging compatible; no user text is logged)
test/              40 tests, ~100% line coverage on `src/`
```

## Quality attributes

- **Code quality:** small single-purpose modules, JSDoc on every function, constants in one config file, ESLint (JSDoc required, max 40 lines per function, complexity <= 10) + Prettier + EditorConfig, strict TypeScript `checkJs` type-checking over the JSDoc types (`npm run typecheck`), GitHub Actions CI (lint + typecheck + tests). Form options (home types, commute modes, length limits) live only in `src/config.js` and are served to the UI via `/api/options`.
- **Security:** no secrets anywhere (service-account auth, no API keys); allow-listed and length-capped input with control characters stripped; 10 KB body limit (413 above it); per-client rate limit (keyed on the rightmost `X-Forwarded-For` entry, which Cloud Run's front end sets); strict CSP with no `unsafe-inline`, plus HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`; static files served from a fixed whitelist (no path traversal); the UI uses `textContent` only; model output is schema-validated server-side and user fields are passed to the model as a JSON `USER_DATA` object that the system instruction says to treat strictly as data (mitigates, but cannot fully rule out, prompt injection); upstream errors are never leaked to the client; upstream calls have timeouts; non-root container.
- **Efficiency:** zero runtime dependencies, 256 MiB container, `thinkingBudget: 0` for low latency, cached OAuth token, pruned rate-limiter memory, cached static assets.
- **Testing:** `npm test` runs 40 tests with Node's built-in runner and mocked network (validation, prompt, schema checks, rate limiter, AQI client, Vertex client incl. metadata/token caching, HTTP routes, headers, 400/429/502 paths). `npm run coverage` reports ~100% line coverage on `src/` (browser modules are tested against jsdom, including an XSS-escaping test).
- **Accessibility:** semantic landmarks, explicit labels, skip link, `aria-live` results region with focus management, `role="alert"`/`status` messages, 44 px touch targets, visible focus rings, higher-contrast palette in light and dark, `prefers-reduced-motion`, responsive layout.

## Run locally

```bash
export GOOGLE_CLOUD_PROJECT=<your-project>
export VERTEX_ACCESS_TOKEN=$(gcloud auth print-access-token)
npm start          # http://localhost:8080
npm install && npm run verify   # lint + typecheck + tests
```

## Deploy

```bash
gcloud run deploy urban-air-assistant --source . --region us-central1 \
  --allow-unauthenticated --set-env-vars GOOGLE_CLOUD_PROJECT=<your-project>
```

The Cloud Run service account needs the `Vertex AI User` role (the default compute account has it in most projects).

## Assumptions

- Estimates (CO2, exposure reduction) are indicative, produced by the model without a separate calculation or data source, and labelled as estimates in the UI. They are not verified figures.
- If Gemini itself fails the user sees an error (no offline fallback plan); only the AQI lookup degrades gracefully.
- The geocoder takes the top match for a place name, and the matched place is shown in the result so users can spot a wrong match.
- AQI comes from a free public model-based API; it may differ from official local station readings.
- Users are in a location the geocoder can resolve; otherwise the app falls back to general guidance.
- General wellness guidance only, not medical advice.
