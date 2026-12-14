# NEXORA AI — One Platform. Infinite Intelligence.

A premium all-in-one AI platform: landing page, tools directory (30 tools / 6 categories),
per-tool workspaces, user dashboard, pricing, auth and admin console.

## Tech
- **Front end:** HTML5 + CSS3 + vanilla JS (no build step). Entry: `index.html`.
- **Demo data:** users, history, favorites, credits and plans are stored in **localStorage** — browser-only, clearly labeled.
- **Backend scaffold:** `server/index.js` (Express) shows the real integration architecture: server-side API keys, `/api/generate` endpoint, input validation, in-memory rate limiting, structured JSON errors. Add your provider keys to `server/.env` (see `.env.example`).

## Structure
```
index.html tools.html tool.html dashboard.html pricing.html auth.html admin.html
css/  base.css components.css pages.css
js/   data.js store.js app.js  pages/{home,tools,tool,dashboard,pricing,auth,admin}.js
server/ index.js .env.example
```

## Run
- **Preview:** just open `index.html` — everything works with demo data.
- **Demo account:** `demo@nexora.ai` / `demo123` (or register a new account).
- **Backend (optional, local):** `npm install` then `cp server/.env.example server/.env`, add keys, `npm start`.

## Notes
- AI generation in the hosted preview is **Demo Mode** (labeled in the UI). Real generation requires running the Express server locally with provider keys.
- For production: move localStorage data to PostgreSQL, hash passwords with bcrypt server-side, and put the rate limiter behind Redis.