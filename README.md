# NEXORA AI — One Platform. Infinite Intelligence.

A premium all-in-one AI platform: landing page, tools directory (30 tools / 6 categories),
per-tool workspaces, user dashboard, pricing, auth and admin console.

## Tech
- **Front end:** HTML5 + CSS3 + vanilla JS (no build step). Entry: `index.html`.
- **Live AI backend (deployed by the studio on Publish):** `app.py` (Flask) exposes
  `POST /api/generate` and `GET /api/health`. It performs **real** image generation
  (OpenAI-compatible images endpoint) and text generation (chat endpoint). API keys are
  read from the `IMAGE_API_KEY` / `LLM_API_KEY` environment variables, or from the
  `app_settings` PostgreSQL table (edit `seed.sql` inside the studio) — never from front-end code.
- **Demo data:** users, history, favorites, credits and plans are stored in **localStorage** — browser-only, clearly labeled.
- **Legacy:** `server/index.js` (Express) is kept for local self-hosting but is NOT run by this platform's hosting; the deployed backend is Flask.

## Structure
```
index.html tools.html tool.html dashboard.html pricing.html auth.html admin.html
css/  base.css components.css pages.css
js/   data.js store.js app.js icons.js  pages/{home,tools,tool,dashboard,pricing,auth,admin}.js
app.py  schema.sql  seed.sql  requirements.txt
server/ index.js .env.example   (optional local Express variant)
```

## How to get REAL image generation (inside this studio)
1. Get an API key from an OpenAI-compatible image provider (e.g. OpenAI DALL·E).
2. In the studio, open `seed.sql` and replace `REPLACE_WITH_YOUR_REAL_KEY` for
   `image_api_key` (and optionally `llm_api_key`) with your real key. The key is stored
   server-side in PostgreSQL and is never sent to the browser.
   (Alternative: set the `IMAGE_API_KEY` environment variable if your studio exposes one.)
3. Press **Publish**. The studio deploys `app.py` and runs `schema.sql` / `seed.sql`.
4. Open the published site → Text-to-Image → Generate. The result is a real AI image
   (returned as base64 so it always displays and downloads).

## Honest limits
- In the **static preview** (before Publish) no server runs, so image tools correctly show
  "AI backend not connected" with setup steps — mock images are never shown.
- Text tools show a clearly labeled Demo Mode in the static preview.
- For production hardening: move localStorage data into PostgreSQL, hash passwords with
  bcrypt server-side, and put the rate limiter behind Redis.