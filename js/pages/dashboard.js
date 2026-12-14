/* ===== NEXORA AI — user dashboard ===== */
(function () {
  const u = Store.current();
  if (!u) { location.href = 'auth.html'; return; }
  document.getElementById('userName').textContent = u.name.split(' ')[0];

  /* Tabs */
  const tabs = document.getElementById('dashTabs');
  tabs.addEventListener('click', e => {
    const b = e.target.closest('.tab'); if (!b) return;
    tabs.querySelectorAll('.tab').forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected','false'); });
    b.classList.add('active');
    document.querySelectorAll('.tab-panel').forEach(p => p.hidden = true);
    document.getElementById('tab-' + b.dataset.tab).hidden = false;
  });

  /* KPIs */
  const hist = Store.history();
  const kpis = [
    { b:u.credits, s:'Credits remaining' },
    { b:hist.length, s:'Generations' },
    { b:Store.saved().length, s:'Saved creations' },
    { b:Store.favs().length, s:'Favorite tools' },
  ];
  document.getElementById('kpiRow').innerHTML =
    kpis.map(k => `<div class="kpi"><b>${k.b}</b><span>${k.s}</span></div>`).join('');

  /* Usage chart (real data from history, last 7 days) */
  const days = [...Array(7)].map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    return d.toISOString().slice(0, 10);
  });
  const counts = days.map(d => hist.filter(h => h.at.slice(0, 10) === d).length);
  new Chart(document.getElementById('usageChart'), {
    type:'line',
    data:{ labels:days.map(d => new Date(d).toLocaleDateString(undefined,{weekday:'short'})),
      datasets:[{ label:'Generations', data:counts, borderColor:'#8b5cf6', backgroundColor:'rgba(139,92,246,.15)', fill:true, tension:.4, pointBackgroundColor:'#22d3ee' }]},
    options:{ plugins:{ legend:{ display:false } }, scales:{ y:{ beginAtZero:true, ticks:{ precision:0 }, grid:{ color:'rgba(255,255,255,.06)' } }, x:{ grid:{ display:false } } } }
  });

  /* Recently used (derived from history) */
  const recent = document.getElementById('recentTools');
  const seen = new Set();
  const recentTools = hist.filter(h => !seen.has(h.toolId) && seen.add(h.toolId)).slice(0, 5);
  recent.innerHTML = recentTools.length
    ? recentTools.map(h => `<div class="mini-item"><span class="grow">${h.tool}<small>${new Date(h.at).toLocaleString()}</small></span><a class="btn btn-ghost btn-sm" href="tool.html?id=${h.toolId}">Open</a></div>`).join('')
    : `<div class="empty" style="padding:24px"><p>No usage yet — try a tool!</p><a class="btn btn-primary" href="tools.html">Browse tools</a></div>`;

  /* History */
  const histList = document.getElementById('historyList');
  function renderHistory() {
    const h = Store.history();
    histList.innerHTML = h.length
      ? h.slice(0, 20).map(x => `<div class="mini-item"><span class="grow">${x.tool}<small>${x.prompt.slice(0, 60) || '—'}</small></span><small class="muted">${new Date(x.at).toLocaleDateString()}</small></div>`).join('')
      : '<div class="empty" style="padding:24px"><p>Nothing here yet.</p></div>';
  }
  renderHistory();
  document.getElementById('clearHistory').addEventListener('click', () => {
    if (confirm('Clear your entire generation history? This cannot be undone.')) {
      Store.clearHistory(); renderHistory(); toast('History cleared.');
    }
  });

  /* Saved */
  const savedList = document.getElementById('savedList');
  function renderSaved() {
    const s = Store.saved();
    savedList.innerHTML = s.length
      ? s.map(x => `<div class="mini-item"><span class="grow">${x.tool}<small>${x.preview.slice(0, 70)}…</small></span><a class="btn btn-ghost btn-sm" href="tool.html?id=${x.toolId}">Reopen</a></div>`).join('')
      : '<div class="empty" style="padding:24px"><p>No saved creations yet — hit “Save” on any result.</p></div>';
  }
  renderSaved();

  /* Favorites */
  const favGrid = document.getElementById('favGrid');
  const favEmpty = document.getElementById('favEmpty');
  function renderFavs() {
    const ids = Store.favs();
    const tools = TOOLS.filter(t => ids.includes(t.id));
    favGrid.innerHTML = '';
    tools.forEach(t => favGrid.appendChild(toolCard(t, true)));
    bindFavButtons(favGrid, renderFavs);
    favEmpty.hidden = tools.length > 0;
    refreshIcons();
  }
  renderFavs();

  /* Settings */
  document.getElementById('pfName').value = u.name;
  document.getElementById('pfEmail').value = u.email;
  document.getElementById('profileForm').addEventListener('submit', e => {
    e.preventDefault();
    Store.updateUser({ name:document.getElementById('pfName').value.trim(), email:document.getElementById('pfEmail').value.trim() });
    toast('Profile saved.'); renderAuth();
  });
  const plan = PLANS[u.plan];
  document.getElementById('subBox').innerHTML =
    `<p><b>${plan.name} plan</b> — ${plan.credits} credits/month</p><p class="muted" style="margin:6px 0 14px">Member since ${u.joined}</p>`;
})();