/* ===== NEXORA AI — production integration scaffold (Express) =====
   Runs locally with `node server/index.js`. Never runs in the hosted preview.
   Real AI generation happens HERE so API keys never reach the browser. */
import express from 'express';
import cors from 'cors';
import 'dotenv/config';

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

/* Simple in-memory rate limiter: 20 requests / 10 min per IP.
   Production: use a store (Redis) keyed by user id. */
const hits = new Map();
function rateLimit(req, res, next) {
  const now = Date.now(), win = 10 * 60 * 1000, max = 20;
  const k = req.ip;
  const arr = (hits.get(k) || []).filter(t => now - t < win);
  if (arr.length >= max) return res.status(429).json({ error: { message: 'Rate limit reached. Try again later.' } });
  arr.push(now); hits.set(k, arr); next();
}

/* Tool registry mirrors js/data.js; each tool maps to a provider call. */
const PROVIDERS = {
  'text-to-image': { env: 'IMAGE_API_KEY',  run: (p, key) => callImageAPI(p, key) },
  'text-to-speech':{ env: 'AUDIO_API_KEY',  run: (p, key) => callAudioAPI(p, key) },
  default:         { env: 'LLM_API_KEY',    run: (p, key) => callLLM(p, key) },
};

async function callLLM(prompt, key) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{ role: 'user', content: prompt }] }),
  });
  if (!res.ok) throw new Error('Provider error ' + res.status);
  const json = await res.json();
  return { type: 'text', text: json.choices?.[0]?.message?.content ?? '' };
}
/* Implement callImageAPI / callAudioAPI with your chosen provider. */
const callImageAPI = async () => { throw new Error('Image provider not configured yet.'); };
const callAudioAPI = async () => { throw new Error('Audio provider not configured yet.'); };

/* POST /api/generate  { toolId, prompt }  →  { data: { type, text } } */
app.post('/api/generate', rateLimit, async (req, res) => {
  try {
    const { toolId, prompt } = req.body || {};
    if (!toolId || !prompt?.trim()) {
      return res.status(400).json({ error: { message: 'toolId and prompt are required.' } });
    }
    const prov = PROVIDERS[toolId] || PROVIDERS.default;
    const key = process.env[prov.env];
    if (!key) return res.status(503).json({ error: { message: 'Provider not configured. Add ' + prov.env + ' to server/.env' } });
    const data = await prov.run(prompt.trim(), key);
    res.json({ data });
  } catch (err) {
    console.error('[generate]', err.message); // logged server-side only
    res.status(500).json({ error: { message: 'Generation failed. Please try again.' } });
  }
});

app.get('/api/health', (_req, res) => res.json({ data: { ok: true } }));

const port = process.env.PORT || 8787;
if (process.env.NODE_ENV !== 'test') app.listen(port, () => console.log('NEXORA API on :' + port));
export default app;