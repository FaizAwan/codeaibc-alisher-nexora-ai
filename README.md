# NEXORA AI — One Platform. Infinite Intelligence.

A premium all-in-one AI platform: landing page, tools directory (30 tools / 6 categories),
per-tool workspaces, user dashboard, pricing, auth and admin console.

## Tech
- **Front end:** HTML5 + CSS3 + vanilla JS (no build step). Entry: `index.html`.
- **Live AI backend (deployed by the studio on Publish):** `app.py` (Flask) exposes
  `POST /api/generate` and `GET /api/health`.
- **Real generation with NO API KEY:** image and text tools use the keyless
  **Pollinations** provider out of the box. The server only builds the result URL —
  the browser loads the real AI image/text directly from Pollinations, so no
  server-side key or outbound internet is required.
- **Optional premium keys:** set `IMAGE_API_KEY` / `LLM_API_KEY` environment
  variables, or put real keys in the `app_settings` PostgreSQL table via `seed.sql`.
  When a valid key is present it is used automatically (higher quality); otherwise
  keyless mode is used. Keys never reach the browser.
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

## How generation works
1. **Published site (press Publish):** the Flask backend answers `/api/generate`.
   With no key configured it returns a Pollinations URL and the browser shows the
   real AI result. With a valid key in `seed.sql` it calls the premium provider.
2. **Static preview (while editing):** there is no backend, so the tool page
   generates directly from the browser via keyless Pollinations — real AI output,
   labeled "Direct mode" in the banner. Text tools fall back to a labeled demo
   sample only if Pollinations itself is unreachable.

## Optional: premium provider quality
1. Get an API key from an OpenAI-compatible provider (e.g. OpenAI DALL·E).
2. In the studio, open `seed.sql` and replace `REPLACE_WITH_YOUR_REAL_KEY` with your
   real key, then press **Publish**. The upsert applies it server-side only.
3. From then on, generations automatically use the premium provider.

## Honest limits
- Pollinations keyless mode is rate-limited and slower than paid providers at peak times.
- For production hardening: move localStorage data into PostgreSQL, hash passwords with
  bcrypt server-side, and put the rate limiter behind Redis.