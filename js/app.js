/* ===== NEXORA AI — shared shell: nav, theme, particles, helpers ===== */

/* Theme */
const themeBtn = document.getElementById('themeToggle');
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('nx_theme', t); } catch {}
  if (themeBtn) themeBtn.textContent = t === 'dark' ? '◐' : '◑';
}
applyTheme((() => { try { return localStorage.getItem('nx_theme') || 'dark'; } catch { return 'dark'; } })());
themeBtn?.addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));

/* Mobile menu */
const menuBtn = document.getElementById('menuBtn');
const navLinks = document.getElementById('navLinks');
menuBtn?.addEventListener('click', () => {
  const open = navLinks.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', open);
});
navLinks?.addEventListener('click', e => { if (e.target.tagName === 'A') navLinks.classList.remove('open'); });

/* Toast */
let toastTimer;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

/* Auth area in nav */
function renderAuth() {
  const area = document.getElementById('authArea'); if (!area) return;
  const u = Store.current();
  area.innerHTML = u
    ? `<a class="btn btn-ghost btn-sm" href="dashboard.html">${escapeHtml(u.name.split(' ')[0])}</a>
       <button class="btn btn-primary btn-sm" id="logoutBtn">Sign out</button>`
    : `<a class="btn btn-ghost btn-sm" href="auth.html">Sign in</a>
       <a class="btn btn-primary btn-sm" href="auth.html?mode=register">Get Started</a>`;
  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    Store.logout(); toast('Signed out. See you soon!'); setTimeout(() => location.href = 'index.html', 600);
  });
}
function escapeHtml(s) { const d = document.createElement('div'); d.textContent = String(s); return d.innerHTML; }

/* Icons: try the Lucide CDN first, then fill anything it missed with the
   built-in inline-SVG library (js/icons.js) — so no icon box is ever empty. */
function refreshIcons() {
  if (window.lucide) { try { lucide.createIcons(); } catch {} }
  if (window.nxIcons) window.nxIcons();
}

/* Scroll reveal */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold:.12 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

/* Particles (hero canvas, seeded & reduced-motion aware) */
(function particles() {
  const cv = document.getElementById('particles'); if (!cv) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = cv.getContext('2d');
  let w, h, pts = [];
  function size() {
    w = cv.width = innerWidth; h = cv.height = innerHeight;
    const n = Math.min(70, Math.floor(w / 22));
    pts = Array.from({ length:n }, (_, i) => ({
      x:(i * 137.5) % w, y:(i * 91.7) % h,
      vx:.15 + (i % 5) * .06, vy:.1 + (i % 3) * .05, r:1 + (i % 3)
    }));
  }
  size(); addEventListener('resize', size);
  (function frame() {
    ctx.clearRect(0, 0, w, h);
    for (const p of pts) {
      p.x += p.vx; p.y += p.vy;
      if (p.x > w) p.x = 0; if (p.y > h) p.y = 0;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7);
      ctx.fillStyle = 'rgba(139,92,246,.5)'; ctx.fill();
    }
    requestAnimationFrame(frame);
  })();
})();

/* Tool card renderer (shared by home / tools / dashboard) */
function toolCard(tool, fav = false) {
  const cat = CATS.find(c => c.id === tool.cat);
  const el = document.createElement('article');
  el.className = 'card';
  el.innerHTML = `
    <div class="card-top">
      <div class="card-ic"><i data-lucide="${tool.icon}"></i></div>
      <button class="fav-btn ${fav ? 'on' : ''}" data-fav="${tool.id}" aria-label="Toggle favorite for ${escapeHtml(tool.name)}">${fav ? '★' : '☆'}</button>
    </div>
    <h3>${escapeHtml(tool.name)}</h3>
    <p>${escapeHtml(tool.desc)}</p>
    <div class="card-meta">
      <span class="tag">${escapeHtml(cat ? cat.name : tool.cat)}</span>
      <a class="btn btn-primary btn-sm" href="tool.html?id=${tool.id}" style="margin-left:auto">Open →</a>
    </div>`;
  return el;
}
function bindFavButtons(root, onChange) {
  root.querySelectorAll('[data-fav]').forEach(b => b.addEventListener('click', () => {
    if (!Store.current()) { toast('Sign in to save favorites.'); location.href = 'auth.html'; return; }
    const on = Store.toggleFav(b.dataset.fav);
    b.classList.toggle('on', on); b.textContent = on ? '★' : '☆';
    onChange?.();
  }));
}

renderAuth();
refreshIcons();