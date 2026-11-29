# Changelog

## 1.4.0

- Strict TypeScript checkJs, JSDoc/size/complexity lint rules, jsdom DOM tests, `/api/options` single source of truth for form options.

## 1.3.0

- Risk level is an enum; user data fenced as JSON in the prompt; token and env handling centralised.
- 413 for oversized bodies, client-keyed rate limiting, safer static serving, clearer model errors.
- Accessibility: single focus-managed results region, no double announcements.

## 1.2.0

- Front end split into ES modules (view model, renderer, controller) with unit tests.
- Structured JSON logging; graceful SIGTERM shutdown.

## 1.1.0

- Backend split into small modules; strict CSP; model-output validation; 21 tests; lint and CI.

## 1.0.0

- First release: live AQI + Gemini 2.5 Flash on Vertex AI plan.
