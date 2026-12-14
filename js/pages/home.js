/* ===== NEXORA AI — home page ===== */
(function () {
  /* Hero quick chips */
  const chips = ['Write a blog post', 'Generate a logo', 'Build a landing page', 'Fix my code'];
  const chipRow = document.getElementById('heroChips');
  chips.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = c;
    b.addEventListener('click', () => { document.getElementById('heroQ').value = c; document.getElementById('heroSearch').requestSubmit(); });
    chipRow.appendChild(b);
  });

  document.getElementById('heroSearch').addEventListener('submit', e => {
    e.preventDefault();
    const q = document.getElementById('heroQ').value.trim();
    location.href = 'tools.html' + (q ? '?q=' + encodeURIComponent(q) : '');
  });

  /* Stats */
  const statsRow = document.getElementById('statsRow');
  STATS.forEach(s => {
    const d = document.createElement('div');
    d.className = 'stat reveal';
    d.innerHTML = `<b>${s.b}</b><span>${s.s}</span>`;
    statsRow.appendChild(d); io.observe(d);
  });

  /* Tool grids */
  const favs = Store.favs();
  function fill(id, tools) {
    const g = document.getElementById(id); if (!g) return;
    tools.forEach(t => { const c = toolCard(t, favs.includes(t.id)); c.classList.add('reveal'); g.appendChild(c); io.observe(c); });
  }
  const byPop = [...TOOLS].sort((a, b) => b.pop - a.pop);
  const byNew = [...TOOLS].sort((a, b) => b.added - a.added);
  fill('featuredGrid', byPop.slice(0, 3));
  fill('trendingGrid', byPop.slice(3, 7));
  fill('recentGrid', byNew.slice(0, 4));
  bindFavButtons(document.body);

  /* Testimonials */
  const tWrap = document.getElementById('testimonials');
  TESTIMONIALS.forEach(t => {
    const d = document.createElement('blockquote');
    d.className = 'card reveal';
    d.innerHTML = `<p style="color:var(--text);font-size:1rem">“${t.text}”</p>
      <footer style="margin-top:14px"><b>${t.name}</b><br><span class="muted" style="font-size:.85rem">${t.role}</span></footer>`;
    tWrap.appendChild(d); io.observe(d);
  });

  /* Socials */
  const socials = document.getElementById('socials');
  [['x','𝕏'],['github','⌥'],['linkedin','in'],['youtube','▶']].forEach(([n, ic]) => {
    const a = document.createElement('a');
    a.href = '#'; a.setAttribute('aria-label', n); a.textContent = ic;
    a.addEventListener('click', e => { e.preventDefault(); toast('Social links coming soon.'); });
    socials.appendChild(a);
  });

  refreshIcons();
})();