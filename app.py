"""NEXORA AI — live AI backend (Flask, deployed by CodeAIBC on Publish).

This module does two jobs on the published site:
1. Serves the static front end (index.html, tools.html, css/, js/, …) so the
   site no longer shows Flask's "NOT FOUND" page at the root URL.
2. Exposes the real POST /api/generate endpoint the front end calls.

Generation works out of the box with NO API KEY via the keyless Pollinations
provider (the server only builds the URL — the browser loads the result
directly from Pollinations). If a real provider key is configured (env var
IMAGE_API_KEY / LLM_API_KEY, or the app_settings table via seed.sql), the
premium OpenAI-compatible provider is used instead.

Routing fix: VIDEO tools (text-to-video, video-summarizer, …) are routed to
the IMAGE pipeline, not the text LLM. Previously they fell through to the
text provider, which produced "The text provider did not return content"
for video prompts. Keyless Pollinations renders a real cinematic preview
frame for them.
"""
import os
import time
import urllib.parse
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
# Video tools: rendered as cinematic preview frames via the image pipeline.
# There is no keyless true-video provider, so an honest preview frame is the
# correct behavior (and matches what the front end's Direct mode already does).
VIDEO_TOOLS = {"text-to-video", "image-to-video", "video-editor",
               "avatar-generator", "video-summarizer"}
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
    return (": " + detail) if detail else ""


def pollinations_image_url(prompt):
    """Keyless real image generation: the browser loads this URL directly,
    so the server never needs outbound internet access for it."""
    q = urllib.parse.quote(prompt[:800], safe="")
    seed = int(time.time() * 1000) % 1_000_000
    return ("https://image.pollinations.ai/prompt/" + q
            + "?width=1024&height=1024&nologo=true&seed=" + str(seed))


def pollinations_text_url(prompt):
    """Keyless real text generation endpoint (plain-text response)."""
    return "https://text.pollinations.ai/" + urllib.parse.quote(prompt[:1000], safe="")


def call_image_api(prompt):
    """Real image generation.
    Priority 1: a configured OpenAI-compatible key (premium quality).
    Priority 2 (no key needed): keyless Pollinations — the server returns the
    URL and the browser fetches the real AI image directly from it."""
    key = get_key("IMAGE_API_KEY", "image_api_key")
    if key:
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
            # Premium provider unreachable — fall through to keyless mode
            # instead of failing the whole request.
            return {"type": "image",
                    "url": pollinations_image_url(prompt),
                    "text": "AI generated image (keyless Pollinations mode)"}, None
        if r.status_code in (401, 403):
            return None, ("The configured image API key was rejected (HTTP %d). "
                          "Fix or remove the key in seed.sql — or leave it and "
                          "keyless mode will be used." % r.status_code)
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
        # No image data from the premium provider — use keyless mode.
        return {"type": "image",
                "url": pollinations_image_url(prompt),
                "text": "AI generated image (keyless Pollinations mode)"}, None

    # No key configured: keyless real generation (works immediately).
    return {"type": "image",
            "url": pollinations_image_url(prompt),
            "text": "AI generated image (keyless Pollinations mode)"}, None


def call_llm(prompt):
    """Text / code / chat tools.
    Priority 1: a configured OpenAI-compatible key. Priority 2 (no key):
    return the keyless Pollinations text URL — the browser fetches the real
    AI text directly from it, so no server-side key or internet is needed."""
    key = get_key("LLM_API_KEY", "llm_api_key")
    if not key:
        return {"type": "text", "url": pollinations_text_url(prompt), "text": ""}, None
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
        return {"type": "text", "url": pollinations_text_url(prompt), "text": ""}, None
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
    return jsonify({"data": {"ok": True,
                             "imageKeyConfigured": has_image,
                             "keyless": True}})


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
    elif tool_id in VIDEO_TOOLS:
        # Video tools render a cinematic preview frame through the image
        # pipeline (keyless Pollinations) instead of the text provider —
        # this was the cause of "The text provider did not return content".
        frame_prompt = ("cinematic film still, dramatic lighting, high detail, "
                        "movie scene: " + prompt)
        data, err = call_image_api(frame_prompt)
        if data:
            data["text"] = "Video preview frame (keyless Pollinations mode)"
    else:
        data, err = call_llm(prompt)
    if err:
        return jsonify({"error": {"message": err}}), 503
    return jsonify({"data": data})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)))