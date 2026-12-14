/* ===== NEXORA AI — tool workspace (Demo Mode with real integration hook) ===== */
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
      <span class="tag">${cat.name}</span>
      <h1 style="margin-top:10px">${tool.name}</h1>
      <p>${tool.desc}</p>
    </div>
    <div class="workspace">
      <form class="ws-panel glass" id="genForm">
        <div class="demo-banner">⚠ <span><b>Demo Mode.</b> Results are sample previews. Connect a provider key in <code>server/.env</code> to enable live generation — the integration hook is ready.</span></div>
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

  /* file upload handling */
  let file = null;
  const drop = document.getElementById('drop');
  if (drop) {
    const fi = document.getElementById('fileInput');
    const label = document.getElementById('dropLabel');
    const pick = () => fi.click();
    drop.addEventListener('click', pick);
    drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    ['dragover','dragleave','drop'].forEach(ev => drop.addEventListener(ev, e => {
      e.preventDefault(); drop.classList.toggle('drag', ev === 'dragover');
      if (ev === 'drop' && e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
    }));
    fi.addEventListener('change', () => fi.files[0] && setFile(fi.files[0]));
    function setFile(f) {
      if (f.size > 10 * 1024 * 1024) { toast('File too large (max 10 MB).'); return; }
      file = f; label.textContent = `✓ ${f.name} (${(f.size/1024).toFixed(0)} KB)`;
      drop.classList.add('has-file');
    }
  }

  const form = document.getElementById('genForm');
  const out = document.getElementById('output');
  const btn = document.getElementById('genBtn');
  const hint = document.getElementById('creditHint');
  function updateHint() {
    const u = Store.current();
    hint.textContent = u ? `Credits: ${u.credits} · 1 credit per generation (${u.plan.toUpperCase()} plan)` : 'Sign in to generate — free accounts get 25 credits.';
  }
  updateHint();

  form.addEventListener('submit', e => {
    e.preventDefault();
    const prompt = document.getElementById('prompt')?.value.trim();
    if (tool.input !== 'file' && !prompt) { toast('Please enter a prompt first.'); return; }
    if (tool.input === 'file' && !file) { toast('Please upload a file first.'); return; }

    const u = Store.current();
    if (!u) { toast('Sign in to generate.'); setTimeout(() => location.href = 'auth.html', 800); return; }
    const spend = Store.spendCredit();
    if (spend.error) { toast(spend.error); setTimeout(() => location.href = 'pricing.html', 1200); return; }
    updateHint();

    /* loading state */
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Generating…';
    out.innerHTML = `<div class="skeleton" style="height:24px;width:60%"></div>
      <div class="skeleton" style="height:180px"></div>
      <div class="skeleton" style="height:14px;width:80%"></div>
      <div class="skeleton" style="height:14px;width:70%"></div>`;

    /* Simulated latency (demo). In production this calls POST /api/generate — see server/index.js */
    setTimeout(() => {
      const demo = DEMO_OUTPUT[tool.cat];
      const savedEntry = { id:'g_'+Date.now(), tool:tool.name, toolId:tool.id, prompt:prompt || (file ? file.name : ''), preview:'' };
      if (demo.type === 'image') {
        out.innerHTML = `<img class="gen-img" src="" alt="${demo.caption}" onerror="this.style.display='none'">
          <div class="gen-img" role="img" aria-label="${demo.caption}"></div>
          <p class="muted">${demo.caption}</p>
          <div class="output-actions">
            <button class="btn btn-ghost btn-sm" data-act="copy">Copy prompt</button>
            <button class="btn btn-ghost btn-sm" data-act="download">Download</button>
            <button class="btn btn-ghost btn-sm" data-act="save">☆ Save</button>
            <button class="btn btn-ghost btn-sm" data-act="share">Share</button>
          </div>`;
        savedEntry.preview = demo.caption;
      } else {
        const pre = document.createElement('pre');
        pre.className = 'gen-text';
        pre.style.cssText = 'font-family:var(--font-body);white-space:pre-wrap';
        pre.textContent = demo.text; /* textContent = safe from XSS */
        out.innerHTML = '<h3>Result</h3>';
        out.appendChild(pre);
        out.insertAdjacentHTML('beforeend', `<div class="output-actions">
          <button class="btn btn-ghost btn-sm" data-act="copy">Copy</button>
          <button class="btn btn-ghost btn-sm" data-act="download">Download .txt</button>
          <button class="btn btn-ghost btn-sm" data-act="save">☆ Save</button>
          <button class="btn btn-ghost btn-sm" data-act="share">Share</button>
        </div>`);
        savedEntry.preview = demo.text.slice(0, 120);
      }
      Store.addHistory(savedEntry);
      btn.disabled = false; btn.textContent = '✦ Generate again';

      out.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
        const act = b.dataset.act;
        if (act === 'copy') {
          navigator.clipboard?.writeText(prompt || demo.text || demo.caption)
            .then(() => toast('Copied to clipboard.'))
            .catch(() => toast('Copy failed — your browser blocked clipboard access.'));
        } else if (act === 'download') {
          const blob = new Blob([demo.text || demo.caption], { type:'text/plain' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob); a.download = 'nexora-' + tool.id + '.txt'; a.click();
          URL.revokeObjectURL(a.href); toast('Downloaded (demo preview).');
        } else if (act === 'save') {
          toast(Store.toggleSave(savedEntry) ? 'Saved to your creations.' : 'Removed from saved.');
        } else if (act === 'share') {
          if (navigator.share) navigator.share({ title:'NEXORA AI', text:'Made with ' + tool.name + ' on NEXORA AI' }).catch(() => {});
          else { navigator.clipboard?.writeText(location.href); toast('Link copied to clipboard.'); }
        }
      }));
    }, 1400 + Math.random() * 800);
  });

  refreshIcons();
})();