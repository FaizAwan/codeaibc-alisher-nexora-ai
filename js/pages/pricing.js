/* ===== NEXORA AI — pricing page ===== */
(function () {
  let billing = 'monthly';
  const grid = document.getElementById('planGrid');

  document.querySelectorAll('.bt-btn').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.bt-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); billing = b.dataset.billing; render();
  }));

  function render() {
    grid.innerHTML = '';
    Object.entries(PLANS).forEach(([key, p]) => {
      const price = billing === 'monthly' ? p.monthly : p.yearly;
      const card = document.createElement('article');
      card.className = 'card plan' + (p.featured ? ' featured' : '');
      card.innerHTML = `
        ${p.featured ? '<span class="plan-badge">Most popular</span>' : '<span class="plan-badge" style="background:var(--surface-2);color:var(--muted)">' + p.name + '</span>'}
        <h3>${p.name}</h3>
        <p class="muted">${p.desc}</p>
        <div class="price">$${price}<small> /mo${billing === 'yearly' ? ', billed yearly' : ''}</small></div>
        <ul>${p.features.map(f => `<li>${f}</li>`).join('')}</ul>
        <button class="btn ${p.featured ? 'btn-primary' : 'btn-ghost'}" data-plan="${key}">
          ${key === 'free' ? 'Start free' : 'Choose ' + p.name}
        </button>`;
      grid.appendChild(card);
    });
    grid.querySelectorAll('[data-plan]').forEach(b => b.addEventListener('click', () => choose(b.dataset.plan)));
  }

  function choose(key) {
    const u = Store.current();
    if (!u) { toast('Sign in to choose a plan.'); setTimeout(() => location.href = 'auth.html', 800); return; }
    if (key === 'free' && u.plan === 'free') { toast('You are already on the Free plan.'); return; }
    if (key !== 'free' && !confirm(`Switch to the ${PLANS[key].name} plan? (Demo checkout — no payment is taken.)`)) return;
    Store.updateUser({ plan:key, credits:PLANS[key].credits });
    toast(`You're on the ${PLANS[key].name} plan. Credits updated.`);
  }

  render();
})();