/* ===== NEXORA AI — admin console (demo data from localStorage) ===== */
(function () {
  const users = (() => { try { return JSON.parse(localStorage.getItem('nx_users')) || []; } catch { return []; } })();
  const hist = Store.history();

  const gens = users.reduce((s, u) => s + (u.used || 0), 0) + hist.length;
  document.getElementById('adminKpis').innerHTML = [
    { b:users.length, s:'Registered users' },
    { b:TOOLS.length, s:'Active tools' },
    { b:gens, s:'Total generations' },
    { b:users.filter(u => u.plan !== 'free').length, s:'Paid subscriptions' },
  ].map(k => `<div class="kpi"><b>${k.b}</b><span>${k.s}</span></div>`).join('');

  /* Users table with search */
  const tbody = document.querySelector('#usersTable tbody');
  function renderUsers(q = '') {
    const list = users.filter(u => (u.name + u.email).toLowerCase().includes(q.toLowerCase()));
    tbody.innerHTML = list.length ? list.map(u => `
      <tr><td>${u.name}</td><td>${u.email}</td>
      <td><span class="tag">${u.plan.toUpperCase()}</span></td><td>${u.credits}</td><td>${u.used || 0}</td>
      <td><button class="btn btn-ghost btn-sm" data-reset="${u.id}">+50 credits</button></td></tr>`).join('')
      : '<tr><td colspan="6" class="muted">No users match.</td></tr>';
    tbody.querySelectorAll('[data-reset]').forEach(b => b.addEventListener('click', () => {
      const list = JSON.parse(localStorage.getItem('nx_users')) || [];
      const i = list.findIndex(x => x.id === b.dataset.reset);
      if (i >= 0) { list[i].credits += 50; localStorage.setItem('nx_users', JSON.stringify(list)); toast('Added 50 credits to ' + list[i].name); renderUsers(document.getElementById('adminSearch').value); }
    }));
  }
  document.getElementById('adminSearch').addEventListener('input', e => renderUsers(e.target.value));
  renderUsers();

  /* Tools table */
  document.querySelector('#toolsTable tbody').innerHTML = TOOLS.map(t => {
    const c = CATS.find(c => c.id === t.cat);
    return `<tr><td>${t.name}</td><td>${c.name}</td><td>${t.pop}/100</td><td><span class="tag" style="color:var(--success)">Live (demo)</span></td></tr>`;
  }).join('');
  document.getElementById('toolCount').textContent = TOOLS.length + ' tools';
})();