/* ===== NEXORA AI — tool workspace =====
   API-first: every generation tries the real backend (POST api/generate).
   If the backend is unreachable (static preview), it falls back to the
   clearly labeled Demo Mode so the UI always works. */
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
        <div class="demo-banner" id="modeBanner">⚠ <span><b>Demo Mode.</b> The AI backend isn't connected in this preview — results are sample previews. Run the Express server locally with provider keys in <code>server/.env</code> for live generation.</span></div>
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
  const hint = document.getElementById('creditHint');
  function updateHint() {
    const u = Store.current();
    hint.textContent = u ? `Credits: ${u.credits} · 1 credit per generation (${u.plan.toUpperCase()} plan)` : 'Sign in to generate — free accounts get 25 credits.';
  }
  updateHint();

  /* ---------- shared action bar (copy / download / save / share / clear) ---------- */
  let current = null; // { kind:'text'|'image', text, canvas }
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
        const txt = current.kind === 'text' ? current.text : (prompt || current.text || '');
        navigator.clipboard?.writeText(txt)
          .then(() => toast('Copied to clipboard.'))
          .catch(() => toast('Copy failed — your browser blocked clipboard access.'));
      } else if (act === 'download') {
        if (current.kind === 'image' && current.canvas) {
          current.canvas.toBlob(blob => {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob); a.download = 'nexora-' + tool.id + '.png'; a.click();
            URL.revokeObjectURL(a.href); toast('Image downloaded.');
          }, 'image/png');
        } else {
          const blob = new Blob([current.text || ''], { type: 'text/plain' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob); a.download = 'nexora-' + tool.id + '.txt'; a.click();
          URL.revokeObjectURL(a.href); toast('Downloaded.');
        }
      } else if (act === 'save') {
        const entry = {
          id: 'g_' + Date.now(), tool: tool.name, toolId: tool.id,
          prompt: prompt || (file ? file.name : ''),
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
  function showImage(caption) {
    /* draw a real image on a canvas so Download produces an actual PNG */
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 640;
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 1024, 640);
    g.addColorStop(0, '#8b5cf6'); g.addColorStop(.5, '#6366f1'); g.addColorStop(1, '#22d3ee');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 640);
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.font = '600 34px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NEXORA AI', 512, 300);
    ctx.font = '400 20px Inter, sans-serif';
    const words = (prompt || caption).slice(0, 80).split(' ');
    let line = '', y = 350;
    for (const w of words) {
      if ((line + w).length > 40) { ctx.fillText(line, 512, y); y += 30; line = ''; }
      line += w + ' ';
    }
    ctx.fillText(line.trim(), 512, y);
    current = { kind: 'image', text: caption, canvas: cv };
    out.innerHTML = '<h3>Result</h3>';
    const img = document.createElement('img');
    img.className = 'gen-img'; img.alt = caption; img.style.borderRadius = '10px';
    img.src = cv.toDataURL('image/png');
    out.appendChild(img);
    const p = document.createElement('p'); p.className = 'muted'; p.textContent = caption;
    out.appendChild(p);
    out.appendChild(renderActions());
  }

  /* ---------- generate ---------- */
  form.addEventListener('submit', e => {
    e.preventDefault();
    const promptVal = document.getElementById('prompt')?.value.trim();
    if (tool.input !== 'file' && !promptVal) { toast('Please enter a prompt first.'); return; }
    if (tool.input === 'file' && !file) { toast('Please upload a file first.'); return; }

    const u = Store.current();
    if (!u) { toast('Sign in to generate.'); setTimeout(() => location.href = 'auth.html', 800); return; }
    const spend = Store.spendCredit();
    if (spend.error) { toast(spend.error); setTimeout(() => location.href = 'pricing.html', 1200); return; }
    updateHint();

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Generating…';
    out.innerHTML = `<div class="skeleton" style="height:24px;width:60%"></div>
      <div class="skeleton" style="height:180px"></div>
      <div class="skeleton" style="height:14px;width:80%"></div>
      <div class="skeleton" style="height:14px;width:70%"></div>`;

    const wantsImage = ['image', 'video'].includes(tool.cat);
    const done = (text, isImage) => {
      Store.addHistory({ tool: tool.name, toolId: tool.id, prompt: promptVal || (file ? file.name : '') });
      btn.disabled = false; btn.textContent = '✦ Generate again';
      isImage ? showImage(text) : showText(text);
    };
    const fail = msg => {
      btn.disabled = false; btn.textContent = '✦ Generate';
      out.innerHTML = `<div class="empty" style="padding:40px 10px"><div class="empty-ic">⚠</div><h3>Generation failed</h3><p>${msg}</p></div>`;
    };

    /* 1) try the real backend first (relative URL — works when server/index.js runs) */
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    fetch('api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ toolId: tool.id, prompt: promptVal || file?.name || '', style: document.getElementById('style').value })
    })
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(j => {
        clearTimeout(timeout);
        if (!j?.data) throw new Error('Bad response');
        banner.style.display = 'none';
        done(j.data.text || j.data.caption || 'Result ready.', j.data.type === 'image');
      })
      .catch(() => {
        /* 2) backend not running (static preview) → labeled Demo Mode */
        clearTimeout(timeout);
        const demo = DEMO_OUTPUT[tool.cat];
        setTimeout(() => done(demo.type === 'image' ? demo.caption : demo.text, demo.type === 'image'), 900);
      });
  });

  refreshIcons();
})();