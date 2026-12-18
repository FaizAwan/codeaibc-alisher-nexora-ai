"""NEXORA AI — live AI backend (Flask, deployed by CodeAIBC on Publish).

This module does two jobs on the published site:
1. Serves the static front end (index.html, tools.html, css/, js/, …) so the
   site no longer shows Flask's "NOT FOUND" page at the root URL.
2. Exposes the real POST /api/generate endpoint the front end calls.

API keys are read from the IMAGE_API_KEY / LLM_API_KEY environment variables,
or from the app_settings table in PostgreSQL (edited via seed.sql inside the
studio) — never from front-end code.
"""
import os
import time
import psycopg
import requests
from flask import Flask, jsonify, request, send_from_directory, abort

# Serve the static site from the project root; the API routes are added below.
app = Flask(__name__, static_folder=None)

# Simple in-memory rate limit: 30 requests / 10 min per IP (Redis in prod)
_HITS = {}
WINDOW = 600
MAX_HITS = 30

IMAGE_TOOLS = {"text-to-image", "logo-generator", "image-editor",
               "bg-remover", "photo-enhancer", "avatar-generator", "image-to-video"}
# Markers that identify an obviously fake/placeholder key. Kept specific so a
# real provider key can never be falsely rejected.
PLACEHOLDER_MARKERS = ("your_", "replace_with", "placeholder", "paste_", "sample_key", "xxx")

# Files that may be served to browsers. Everything else (app.py, schema.sql,
# seed.sql, requirements.txt, server/*, README.md) stays private.
HTML_PAGES = ("index.html", "tools.html", "tool.html", "dashboard.html",
              "pricing.html", "auth.html", "admin.html")
STATIC_DIRS = ("css/", "js/")


def db_url():
    return os.environ.get("DATABASE_URL", "")


def get_setting(name):
    """Read a secret from the app_settings table (seeded via seed.sql)."""
    url = db_url()
    if not url:
        return None
    try:
        with psycopg.connect(url, connect_timeout=5) as conn:
            row = conn.execute("SELECT value FROM app_settings WHERE name = %s", (name,)).fetchone()
            return row[0] if row else None
    except Exception:
        return None


def get_key(env_name, setting_name):
    """Prefer the environment variable; fall back to the DB setting."""
    key = os.environ.get(env_name, "").strip()
    if key and not any(m in key.lower() for m in PLACEHOLDER_MARKERS):
        return key
    key = (get_setting(setting_name) or "").strip()
    if key and not any(m in key.lower() for m in PLACEHOLDER_MARKERS):
        return key
    return None


def rate_limited(ip):
    now = time.time()
    arr = [t for t in _HITS.get(ip, []) if now - t < WINDOW]
    if len(arr) >= MAX_HITS:
        _HITS[ip] = arr
        return True
    arr.append(now)
    _HITS[ip] = arr
    return False


def _provider_detail(r):
    """Extract the provider's own error message so content-policy and
    validation errors are readable instead of a bare HTTP status."""
    try:
        detail = ((r.json().get("error") or {}).get("message") or "").strip()
    except Exception:
        detail = ""
    return (": " + detail) if detail else "."


def call_image_api(prompt):
    """Real image generation via an OpenAI-compatible images endpoint.
    Returns a displayable data: URL (base64) so the <img> always renders."""
    key = get_key("IMAGE_API_KEY", "image_api_key")
    if not key:
        return None, ("API key missing. Inside the studio, open seed.sql and replace "
                      "REPLACE_WITH_YOUR_REAL_KEY with your real image API key, then "
                      "press Publish again (the upsert now applies it).")
    base = os.environ.get("IMAGE_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.environ.get("IMAGE_MODEL", "dall-e-3")
    try:
        r = requests.post(
            base + "/images/generations",
            headers={"Authorization": "Bearer " + key,
                     "Content-Type": "application/json"},
            json={"model": model, "prompt": prompt[:4000], "n": 1,
                  "size": os.environ.get("IMAGE_SIZE", "1024x1024"),
                  "response_format": "b64_json"},
            timeout=90,
        )
    except requests.RequestException:
        return None, "Could not reach the image AI provider. Check IMAGE_BASE_URL and try again."
    if r.status_code in (401, 403):
        return None, ("The image API key was rejected (HTTP %d). Open seed.sql in the studio, "
                      "confirm your real key fully replaced the placeholder, and press "
                      "Publish again." % r.status_code)
    if r.status_code == 429:
        return None, "The image provider is rate limiting this key. Wait a minute and try again."
    if not r.ok:
        return None, "Image provider error (HTTP %d)%s" % (r.status_code, _provider_detail(r))
    item = (r.json().get("data") or [{}])[0]
    if item.get("b64_json"):
        return {"type": "image",
                "imageDataUrl": "data:image/png;base64," + item["b64_json"],
                "text": "AI generated image"}, None
    if item.get("url"):
        return {"type": "image", "url": item["url"], "text": "AI generated image"}, None
    return None, "Image provider returned no image data."


def call_llm(prompt):
    """Text / code / chat tools via any OpenAI-compatible chat endpoint."""
    key = get_key("LLM_API_KEY", "llm_api_key")
    if not key:
        return None, ("API key missing. Put your LLM API key in seed.sql "
                      "(llm_api_key setting) or set LLM_API_KEY, then Publish.")
    base = os.environ.get("LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.environ.get("LLM_MODEL", "gpt-4o-mini")
    try:
        r = requests.post(base + "/chat/completions",
                          headers={"Authorization": "Bearer " + key,
                                   "Content-Type": "application/json"},
                          json={"model": model,
                                "messages": [{"role": "user", "content": prompt[:4000]}]},
                          timeout=90)
    except requests.RequestException:
        return None, "Could not reach the text AI provider. Check LLM_BASE_URL."
    if r.status_code in (401, 403):
        return None, "The text API key was rejected (HTTP %d). Check the key in seed.sql." % r.status_code
    if r.status_code == 429:
        return None, "The text provider is rate limiting this key. Wait a minute and try again."
    if not r.ok:
        return None, "Text provider error (HTTP %d)%s" % (r.status_code, _provider_detail(r))
    text = (r.json().get("choices") or [{}])[0].get("message", {}).get("content", "")
    return {"type": "text", "text": text}, None


# ---------------- static site serving (fixes the "NOT FOUND" page) ----------------

@app.get("/")
def home():
    return send_from_directory(os.path.dirname(os.path.abspath(__file__)), "index.html")


@app.get("/<path:filename>")
def static_files(filename):
    """Serve whitelisted site files; hide source, SQL and secret files."""
    root = os.path.dirname(os.path.abspath(__file__))
    if filename in HTML_PAGES:
        return send_from_directory(root, filename)
    if filename.startswith(STATIC_DIRS):
        return send_from_directory(root, filename)
    abort(404)


# ---------------- AI API ----------------

@app.get("/api/health")
def health():
    has_image = get_key("IMAGE_API_KEY", "image_api_key") is not None
    return jsonify({"data": {"ok": True, "imageKeyConfigured": has_image}})


@app.post("/api/generate")
def generate():
    ip = request.headers.get("X-Forwarded-For", request.remote_addr or "?")
    if rate_limited(ip):
        return jsonify({"error": {"message": "Rate limit reached. Try again in a few minutes."}}), 429
    body = request.get_json(silent=True) or {}
    tool_id = body.get("toolId")
    prompt = (body.get("prompt") or "").strip()
    if not tool_id or not prompt:
        return jsonify({"error": {"message": "toolId and prompt are required."}}), 400
    if len(prompt) > 4000:
        return jsonify({"error": {"message": "Prompt too long (max 4000 characters)."}}), 400
    if tool_id in IMAGE_TOOLS:
        data, err = call_image_api(prompt)
    else:
        data, err = call_llm(prompt)
    if err:
        return jsonify({"error": {"message": err}}), 503
    return jsonify({"data": data})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)))