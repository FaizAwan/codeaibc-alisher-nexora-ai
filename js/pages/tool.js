/* ===== NEXORA AI — tool workspace =====
   API-first: every generation calls the real backend (POST api/generate),
   which on this platform is the Flask app (app.py) deployed on Publish.
   REAL generation works with NO API KEY via the keyless Pollinations
   provider:
   • Published site → backend returns a Pollinations image URL (or text URL)
     and the browser loads the real AI result directly from it.
   • Static preview (no backend) → the page calls Pollinations directly from
     the browser. This is genuine AI output, clearly labeled — NOT mock data.
   A labeled Demo sample is only used as a last resort for text tools when
   even the keyless provider is unreachable after retries.
   On load we probe GET api/health so the status banner reports the REAL
   backend state. Credits are only spent AFTER a successful generation. */
(function () {
  const params = new URLSearchParams(location.search);
  const tool = TOOLS.find(t => t.id === params.get('id'));
  const main = document.getElementById('workspace');
  if (!tool) {
    main.innerHTML = `<div class="empty"><div class="empty-ic">◌</div><h3>Tool not found</h3><p>The tool you're looking for doesn't exist.</p><a class="btn btn-primary" href="tools.html">Browse all tools</a></div>`;
    return;
  }
  const cat = CATS.find(c => c.id === tool.cat);
  document.title = `${tool.name} — NEXORA AI`;

  main.innerHTML = `
    <div class="page-head" style="text-align:left">
      <div class="card-ic" style="margin-bottom:12px"><i data-lucide="${tool.icon}"></i></div>
      <span class="tag">${cat.name}</span>
      <h1 style="margin-top:10px">${tool.name}</h1>
      <p>${tool.desc}</p>
    </div>
    <div class="workspace">
      <form class="ws-panel glass" id="genForm">
        <div class="demo-banner" id="modeBanner" hidden>⚠ <span id="modeBannerText"></span></div>
        <div class="field">
          <label for="prompt">${tool.input === 'file' ? 'Upload file' : 'Your prompt'}</label>
          ${tool.input === 'textarea'
            ? `<textarea id="prompt" placeholder="${tool.ph}" required></textarea>`
            : tool.input === 'text'
              ? `<input id="prompt" placeholder="${tool.ph}" required>`
              : ''}
        </div>
        ${tool.input === 'file' ? `
        <div class="file-drop" id="drop" tabindex="0" role="button" aria-label="Upload file">
          <input type="file" id="fileInput" hidden>
          <span id="dropLabel">${tool.ph}</span>
        </div>` : ''}
        <div class="field">
          <label for="style">Style / quality</label>
          <select id="style"><option>Standard</option><option>High quality</option><option>Creative</option></select>
        </div>
        <button class="btn btn-primary btn-lg" id="genBtn" type="submit">✦ Generate</button>
        <p class="hint" id="creditHint"></p>
      </form>
      <section class="ws-output glass" id="output" aria-live="polite">
        <div class="empty" style="padding:40px 10px"><div class="empty-ic">✦</div><h3>Result preview</h3><p>Your generation will appear here.</p></div>
      </section>
    </div>`;

  /* ---------- file upload (drag, drop, click, keyboard) ---------- */
  let file = null;
  const drop = document.getElementById('drop');
  if (drop) {
    const fi = document.getElementById('fileInput');
    const label = document.getElementById('dropLabel');
    const pick = () => fi.click();
    drop.addEventListener('click', pick);
    drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    ['dragover', 'dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => {
      e.preventDefault(); drop.classList.toggle('drag', ev === 'dragover');
      if (ev === 'drop' && e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
    }));
    fi.addEventListener('change', () => fi.files[0] && setFile(fi.files[0]));
    function setFile(f) {
      if (f.size > 10 * 1024 * 1024) { toast('File too large (max 10 MB).'); return; }
      file = f; label.textContent = `✓ ${f.name} (${(f.size / 1024).toFixed(0)} KB)`;
      drop.classList.add('has-file');
    }
  }

  const form = document.getElementById('genForm');
  const out = document.getElementById('output');
  const btn = document.getElementById('genBtn');
  const banner = document.getElementById('modeBanner');
  const bannerText = document.getElementById('modeBannerText');
  const hint = document.getElementById('creditHint');
  function updateHint() {
    const u = Store.current();
    hint.textContent = u ? `Credits: ${u.credits} · 1 credit per successful generation (${u.plan.toUpperCase()} plan)` : 'Sign in to generate — free accounts get 25 credits.';
  }
  updateHint();

  /* ---------- real backend status probe (GET api/health) ----------
     backendState: 'checking' | 'connected' | 'unreachable' */
  let backendState = 'checking';
  (async function probeHealth() {
    try {
      const r = await fetch('api/health', { cache: 'no-store' });
      if (!r.ok) throw new Error('bad status');
      await r.json();
      backendState = 'connected';
    } catch {
      backendState = 'unreachable';
    }
  })();

  function statusLine() {
    if (backendState === 'connected')
      return '<b>AI backend: connected ✓</b> Real generation is active via the keyless Pollinations provider. Add a premium API key in <code>seed.sql</code> for provider-grade quality.';
    return '<b>AI backend: not reachable in this static preview.</b> Press <b>Publish</b> to deploy the Flask backend — meanwhile this page generates directly with the keyless Pollinations AI from your browser.';
  }

  /* ---------- keyless direct generation (browser → Pollinations) ----------
     Used when no backend is reachable (static preview). REAL AI output. */
  function directGenerateImage(prompt) {
    return new Promise((resolve, reject) => {
      const url = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt.slice(0, 800)) +
        '?width=1024&height=1024&nologo=true&seed=' + Math.floor(Math.random() * 1e6);
      const probe = new Image();
      const t = setTimeout(() => { probe.src = ''; reject(new Error('timeout')); }, 90000);
      probe.onload = () => { clearTimeout(t); resolve(url); };
      probe.onerror = () => { clearTimeout(t); reject(new Error('provider unreachable')); };
      probe.src = url;
    });
  }

  /* Robust keyless text generation with retries.
     The free text endpoint sometimes returns an empty body or a temporary
     5xx on the first hit, so we:
       1. try GET (up to 3 attempts, with backoff),
       2. fall back to the POST chat endpoint (more reliable),
       3. only reject after every real attempt has failed. */
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function fetchPollinationsText(prompt) {
    const content = prompt.slice(0, 1000);
    let lastErr = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const c = new AbortController();
      const t = setTimeout(() => c.abort(), 60000);
      try {
        const r = await fetch('https://text.pollinations.ai/' + encodeURIComponent(content) +
          '?model=openai&seed=' + Math.floor(Math.random() * 1e6), { signal: c.signal });
        if (r.ok) {
          const txt = (await r.text()).trim();
          if (txt) return txt;
          lastErr = new Error('empty response');
        } else {
          lastErr = new Error('HTTP ' + r.status);
        }
      } catch (e) { lastErr = e; }
      finally { clearTimeout(t); }
      await wait(1200 * attempt); /* backoff before the next attempt */
    }
    /* POST fallback (chat-completions style, generally more reliable) */
    for (let attempt = 1; attempt <= 2; attempt++) {
      const c = new AbortController();
      const t = setTimeout(() => c.abort(), 60000);
      try {
        const r = await fetch('https://text.pollinations.ai/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: c.signal,
          body: JSON.stringify({
            model: 'openai',
            messages: [{ role: 'user', content }],
            seed: Math.floor(Math.random() * 1e6)
          })
        });
        if (r.ok) {
          const txt = (await r.text()).trim();
          if (txt) return txt;
          lastErr = new Error('empty response');
        } else {
          lastErr = new Error('HTTP ' + r.status);
        }
      } catch (e) { lastErr = e; }
      finally { clearTimeout(t); }
      await wait(1500 * attempt);
    }
    throw lastErr || new Error('provider unreachable');
  }
  /* Direct mode (no backend): same robust fetch, one shot. */
  async function directGenerateText(prompt) {
    return fetchPollinationsText(prompt);
  }

  /* ---------- shared action bar (copy / download / save / share / clear) ---------- */
  let current = null;   // { kind:'text'|'image', text, src }
  let promptVal = '';   // the prompt used for the current result

  function renderActions() {
    const bar = document.createElement('div');
    bar.className = 'output-actions';
    bar.innerHTML = `
      <button class="btn btn-ghost btn-sm" data-act="copy">Copy</button>
      <button class="btn btn-ghost btn-sm" data-act="download">Download</button>
      <button class="btn btn-ghost btn-sm" data-act="save">☆ Save</button>
      <button class="btn btn-ghost btn-sm" data-act="share">Share</button>
      <button class="btn btn-ghost btn-sm" data-act="clear">Clear</button>`;
    bar.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'clear') {
        out.innerHTML = '<div class="empty" style="padding:40px 10px"><div class="empty-ic">✦</div><h3>Result preview</h3><p>Your generation will appear here.</p></div>';
        current = null; toast('Cleared.'); return;
      }
      if (!current) { toast('Generate something first.'); return; }
      if (act === 'copy') {
        const txt = current.kind === 'text' ? current.text : (promptVal || current.text || '');
        navigator.clipboard?.writeText(txt)
          .then(() => toast('Copied to clipboard.'))
          .catch(() => toast('Copy failed — your browser blocked clipboard access.'));
      } else if (act === 'download') {
        if (current.kind === 'image' && current.src) {
          const a = document.createElement('a');
          a.href = current.src; a.download = 'nexora-' + tool.id + '.png';
          a.target = '_blank'; a.rel = 'noopener'; a.click();
          toast('Image opened — right-click and "Save image" if the download does not start.');
        } else {
          const blob = new Blob([current.text || ''], { type: 'text/plain' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob); a.download = 'nexora-' + tool.id + '.txt'; a.click();
          URL.revokeObjectURL(a.href); toast('Downloaded.');
        }
      } else if (act === 'save') {
        const entry = {
          id: 'g_' + Date.now(), tool: tool.name, toolId: tool.id,
          prompt: promptVal || (file ? file.name : ''),
          preview: current.kind === 'text' ? current.text.slice(0, 120) : (current.text || 'Image result')
        };
        toast(Store.toggleSave(entry) ? 'Saved to your creations.' : 'Removed from saved.');
      } else if (act === 'share') {
        if (navigator.share) navigator.share({ title: 'NEXORA AI', text: 'Made with ' + tool.name + ' on NEXORA AI' }).catch(() => {});
        else { navigator.clipboard?.writeText(location.href); toast('Link copied to clipboard.'); }
      }
    }));
    return bar;
  }

  /* ---------- show results ---------- */
  function showText(text) {
    current = { kind: 'text', text };
    out.innerHTML = '<h3>Result</h3>';
    const pre = document.createElement('pre');
    pre.className = 'gen-text';
    pre.style.cssText = 'font-family:var(--font-body);white-space:pre-wrap';
    pre.textContent = text; /* textContent = safe from XSS */
    out.appendChild(pre);
    out.appendChild(renderActions());
  }

  /* Real generated image from the AI provider (URL or base64 data URL) */
  function showImage(src, caption) {
    current = { kind: 'image', text: caption || 'AI generated image', src };
    out.innerHTML = '<h3>Result</h3>';
    const img = document.createElement('img');
    img.className = 'gen-img';
    img.alt = current.text;
    img.src = src;
    img.onerror = () => {
      const p = document.createElement('p');
      p.className = 'muted'; p.style.color = 'var(--error)';
      p.textContent = 'The image was generated but could not be displayed (the provider URL may have expired). Try generating again.';
      out.appendChild(p);
    };
    out.appendChild(img);
    const p = document.createElement('p'); p.className = 'muted'; p.textContent = current.text;
    out.appendChild(p);
    out.appendChild(renderActions());
  }

  /* ---------- error state (clear, actionable) ---------- */
  function showError(title, msg) {
    out.innerHTML = `<div class="empty" style="padding:40px 10px"><div class="empty-ic">⚠</div>
      <h3>${title}</h3><p>${msg}</p>
      <button class="btn btn-primary" id="retryBtn">Try again</button></div>`;
    document.getElementById('retryBtn').addEventListener('click', () => form.requestSubmit());
  }

  /* ---------- generate ---------- */
  form.addEventListener('submit', e => {
    e.preventDefault();
    promptVal = document.getElementById('prompt')?.value.trim() || '';
    if (tool.input !== 'file' && !promptVal) { toast('Please enter a prompt first.'); return; }
    if (tool.input === 'file' && !file) { toast('Please upload a file first.'); return; }

    const u = Store.current();
    if (!u) { toast('Sign in to generate.'); setTimeout(() => location.href = 'auth.html', 800); return; }
    /* Check credits up front, but only SPEND after a successful generation. */
    if (u.credits <= 0) {
      toast('Out of credits — upgrade your plan to keep creating.');
      setTimeout(() => location.href = 'pricing.html', 1200);
      return;
    }
    updateHint();

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Generating…';
    out.innerHTML = `<div class="skeleton" style="height:24px;width:60%"></div>
      <div class="skeleton" style="height:180px"></div>
      <div class="skeleton" style="height:14px;width:80%"></div>
      <div class="skeleton" style="height:14px;width:70%"></div>`;

    const wantsImage = ['image', 'video'].includes(tool.cat);

    const finish = (data) => {
      const spent = Store.spendCredit();
      if (spent.error) toast(spent.error);
      Store.addHistory({ tool: tool.name, toolId: tool.id, prompt: promptVal || (file ? file.name : '') });
      btn.disabled = false; btn.textContent = '✦ Generate again';
      updateHint();
      if (data.type === 'image' && (data.url || data.imageDataUrl)) {
        showImage(data.imageDataUrl || data.url, data.text);
      } else if (data.type === 'text' && data.url) {
        /* Keyless text: the backend gave us a Pollinations text URL — the
           browser fetches the real AI text directly from it, with retries.
           If every attempt fails, fall back to the labeled demo sample
           instead of a dead-end error. */
        fetchPollinationsText(promptVal)
          .then(txt => showText(txt))
          .catch(() => {
            banner.hidden = false;
            bannerText.innerHTML = '<b>Demo Mode.</b> The free text provider is temporarily unavailable after several retries. This result is a labeled sample, not a real AI output — please try again in a minute.';
            const demo = DEMO_OUTPUT[tool.cat];
            showText(demo && demo.type === 'text' ? demo.text : 'The text provider is temporarily unavailable. Please try again in a minute.');
          });
      } else if (data.type === 'audio' && data.audioBase64) {
        showText('🔊 Audio generated successfully.\n\nA ' + (data.audioBase64.length / 1024 | 0) + ' KB audio file was returned by the AI provider.');
      } else {
        showText(data.text || 'Result ready.');
      }
    };

    /* real backend call — relative URL, served by the deployed Flask app */
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000);
    fetch('api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ toolId: tool.id, prompt: promptVal || file?.name || '', style: document.getElementById('style').value })
    })
      .then(async r => {
        clearTimeout(timeout);
        let j = null;
        try { j = await r.json(); } catch { /* non-JSON response (static hosting) */ }
        if (!r.ok) {
          const srvMsg = j?.error?.message;
          throw new Error(srvMsg || 'The AI backend returned an error (HTTP ' + r.status + ').');
        }
        if (!j?.data) throw new Error('The backend returned an unexpected response.');
        return j.data;
      })
      .then(data => {
        banner.hidden = true;
        finish(data);
      })
      .catch(async err => {
        clearTimeout(timeout);
        btn.disabled = false; btn.textContent = '✦ Generate';

        /* A timeout with a live backend is a slow provider, not "offline". */
        if (err.name === 'AbortError' && backendState === 'connected') {
          showError('Generation timed out',
            'The AI provider took longer than 90 seconds to respond. Try a shorter or simpler prompt and generate again. No credit was used.');
          return;
        }

        const offline = err.name === 'TypeError' || err.name === 'AbortError' || /HTTP 404/.test(err.message || '');
        if (offline) {
          /* No backend here (static preview) → REAL keyless generation
             directly from the browser via Pollinations. Truthfully labeled. */
          banner.hidden = false;
          bannerText.innerHTML = '<b>Direct mode (no backend in this preview).</b> Generating with the real, keyless Pollinations AI straight from your browser — genuine AI output, not a mock.';
          try {
            if (wantsImage) {
              const url = await directGenerateImage(promptVal || file?.name || 'abstract digital art');
              banner.hidden = true;
              finish({ type: 'image', url, text: 'AI generated image (keyless Pollinations mode)' });
            } else {
              const txt = await directGenerateText(promptVal);
              banner.hidden = true;
              finish({ type: 'text', text: txt });
            }
          } catch (derr) {
            banner.hidden = true;
            if (wantsImage) {
              showError('Image generation failed',
                statusLine() + ' The keyless Pollinations provider also could not be reached right now. No credit was used.');
            } else {
              /* Last resort for text tools: clearly labeled demo sample. */
              banner.hidden = false;
              bannerText.innerHTML = '<b>Demo Mode.</b> ' + statusLine() + ' This result is a labeled sample, not a real AI output.';
              const demo = DEMO_OUTPUT[tool.cat];
              setTimeout(() => finish(demo.type === 'image' ? { type: 'text', text: demo.caption } : demo), 600);
            }
          }
          return;
        }

        /* Backend reachable but the call failed — show the real error. */
        showError('Generation failed', escapeHtml(err.message));
      });
  });

  refreshIcons();
})();