/* ===== NEXORA AI — production AI integration server (Express) =====
   Run locally: npm install && npm start  (never runs in the static preview).
   All provider keys live in server/.env — they NEVER reach the browser. */
import express from 'express';
import cors from 'cors';
import 'dotenv/config';

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

/* --- rate limiting: 20 requests / 10 min per IP (use Redis per-user in prod) --- */
const hits = new Map();
function rateLimit(req, res, next) {
  const now = Date.now(), win = 10 * 60 * 1000, max = 20;
  const arr = (hits.get(req.ip) || []).filter(t => now - t < win);
  if (arr.length >= max) return res.status(429).json({ error: { message: 'Rate limit reached. Try again later.' } });
  arr.push(now); hits.set(req.ip, arr); next();
}

/* ---------- providers (swap endpoints for your chosen vendors) ---------- */

/* Text / code / chat — any OpenAI-compatible chat endpoint */
async function callLLM(prompt, key) {
  const base = process.env.LLM_BASE_URL || 'https://api.openai.com/v1';
  const model = process.env.LLM_MODEL || 'gpt-4o-mini';
  const res = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!res.ok) throw new Error('LLM provider error ' + res.status);
  const json = await res.json();
  return { type: 'text', text: json.choices?.[0]?.message?.content ?? '' };
}

/* Image — OpenAI-compatible images endpoint (DALL·E / any compatible vendor).
   Returns a displayable image: a hosted URL when the provider gives one,
   otherwise the base64 payload converted to a data: URL the <img> can show. */
async function callImageAPI(prompt, key) {
  const base = process.env.IMAGE_BASE_URL || 'https://api.openai.com/v1';
  const res = await fetch(base + '/images/generations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.IMAGE_MODEL || 'dall-e-3',
      prompt, n: 1, size: process.env.IMAGE_SIZE || '1024x1024',
      response_format: 'b64_json', /* guarantees displayable data, no expiring URLs */
    }),
  });
  if (!res.ok) {
    let detail = '';
    try { detail = (await res.json())?.error?.message || ''; } catch { /* ignore */ }
    throw new Error('Image provider error ' + res.status + (detail ? ': ' + detail : ''));
  }
  const json = await res.json();
  const item = json.data?.[0];
  if (item?.b64_json) return { type: 'image', imageDataUrl: 'data:image/png;base64,' + item.b64_json, text: 'AI generated image' };
  if (item?.url) return { type: 'image', url: item.url, text: 'AI generated image' };
  throw new Error('Image provider returned no image data.');
}

/* Audio — text-to-speech endpoint; returns base64 audio (front end can play/download) */
async function callAudioAPI(prompt, key) {
  const base = process.env.AUDIO_BASE_URL || 'https://api.openai.com/v1';
  const res = await fetch(base + '/audio/speech', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: process.env.AUDIO_MODEL || 'tts-1', voice: 'alloy', input: prompt }),
  });
  if (!res.ok) throw new Error('Audio provider error ' + res.status);
  const buf = Buffer.from(await res.arrayBuffer());
  return { type: 'audio', text: 'Audio generated', audioBase64: buf.toString('base64') };
}

/* Tool id → provider mapping (mirrors js/data.js categories) */
const IMAGE_TOOLS = new Set(['text-to-image', 'logo-generator', 'image-editor', 'bg-remover', 'photo-enhancer', 'avatar-generator', 'image-to-video']);
const AUDIO_TOOLS = new Set(['text-to-speech', 'voice-generator', 'music-generator', 'podcast-creator', 'speech-to-text']);
function providerFor(toolId) {
  if (IMAGE_TOOLS.has(toolId)) return { env: 'IMAGE_API_KEY', run: callImageAPI };
  if (AUDIO_TOOLS.has(toolId)) return { env: 'AUDIO_API_KEY', run: callAudioAPI };
  return { env: 'LLM_API_KEY', run: callLLM };
}

/* POST /api/generate  { toolId, prompt }  →  { data: { type, text, ... } } */
app.post('/api/generate', rateLimit, async (req, res) => {
  try {
    const { toolId, prompt } = req.body || {};
    if (!toolId || typeof toolId !== 'string' || !prompt?.trim()) {
      return res.status(400).json({ error: { message: 'toolId and prompt are required.' } });
    }
    if (prompt.length > 4000) return res.status(400).json({ error: { message: 'Prompt too long (max 4000 chars).' } });
    const prov = providerFor(toolId);
    const key = process.env[prov.env];
    if (!key) {
      /* explicit, actionable error — the front end shows this verbatim */
      return res.status(503).json({ error: { message: 'API key missing: set ' + prov.env + ' in server/.env.' } });
    }
    const data = await prov.run(prompt.trim(), key);
    res.json({ data });
  } catch (err) {
    console.error('[generate]', err.message); /* logged server-side only, never leaked raw */
    res.status(500).json({ error: { message: 'Generation failed. Please try again.' } });
  }
});

app.get('/api/health', (_req, res) => res.json({ data: { ok: true } }));

const port = process.env.PORT || 8787;
if (process.env.NODE_ENV !== 'test') app.listen(port, () => console.log('NEXORA API on :' + port));
export default app;