# Hack2Skill form: Challenge 6 (copy/paste)

**Challenges:** [Challenge 6] Urban Air Quality Assistant

**Public GitHub Repository Link:**
https://github.com/Nandish3010/urban-air-quality-assistant

**Project Deployed Link:**
https://urban-air-assistant-919512130399.us-central1.run.app

**Project Demo Video Submission:** (YouTube _unlisted_ or Drive link with access given)
<paste your link here after recording>

**Describe the changes/updates made in the deployed version:** (max 1024 chars)
First deployed version. Live AQI/PM2.5 lookup by city, Gemini 2.5 Flash on Vertex AI returns a schema-constrained plan (low-emission routines, indoor air hacks, sustainable swaps, each with its estimated impact) personalised by home type, commute, household and health needs. Hardened for security (keyless service-account auth, input validation, rate limiting, CSP, no innerHTML), accessible UI (labels, skip link, aria-live, dark mode), automated tests, and a minimal zero-dependency container on Cloud Run.

**Mention the Gen AI services utilized in the submission, and where did you utilize it?**

1. Gemini 2.5 Flash on Google Cloud Vertex AI: the core engine. It receives the user's location, home type, commute, household/health context and the live AQI/PM2.5 readings, and generates personalised low-emission daily routines, indoor air quality hacks and sustainable alternatives, each with an explained impact. Output is forced into a JSON schema (structured output) so the UI renders it reliably.
2. Claude (Anthropic) via Claude Code: used as the AI coding assistant to design, write and test the application and deploy it to Cloud Run.
3. Google Cloud Run + Cloud Build: hosting and build (non-GenAI).
