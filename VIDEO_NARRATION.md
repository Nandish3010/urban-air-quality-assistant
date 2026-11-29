# Narration to read over your screen recording (~2 min, ~280 words)

Tip: record with QuickTime (File > New Screen Recording), open the live link first, and have the Delhi inputs ready to type. Speak slowly; pause while the plan loads (about 5-10 seconds).

---

**[Live app, form visible]**
Every winter, millions of families in cities like Delhi and Lahore breathe severely polluted air. A single AQI number doesn't tell you what to actually do. This is the Urban Air Quality Assistant, built for Challenge 6. It gives a family practical, personalised guidance, and explains the impact of every choice.

**[Type: Delhi, apartment, two-wheeler, "2 adults, 1 child", "child with asthma". Click Get my air plan]**
I'll enter Delhi, an apartment, a two-wheeler commute, a household with a young child who has asthma. The app first fetches live air quality for the city, then sends that context to Gemini 2.5 Flash on Google Cloud's Vertex AI.

**[Results appear; point at AQI and risk level]**
Here's the live reading: AQI above 200, very unhealthy, with a summary written for this household specifically, including the child's asthma.

**[Scroll through routines, indoor hacks, swaps; hover on "Impact:" lines]**
Below are low-emission daily routines, indoor air quality hacks like a low-cost DIY filter, and sustainable alternatives. Notice every suggestion states its estimated impact, so people understand why a choice matters, not just what to do.

**[Reload; enter Lahore, cycle / walk, no health issues; submit]**
If I change the inputs, a different city, a walking commute, no health concerns, the advice adapts. The guidance isn't generic.

**[Open GitHub repo, then terminal running npm test]**
Under the hood: Gemini returns schema-constrained JSON, so the interface renders it reliably. Authentication uses Cloud Run's service account, so there are no API keys in the code. Inputs are validated and rate-limited, there's a strict content security policy, and the interface is accessible, with labels, a skip link, screen-reader announcements and dark mode. Automated tests pass.

**[Back to app]**
It's deployed on Google Cloud Run, powered by Gemini on Vertex AI, and built with Claude Code. Thanks for watching.
