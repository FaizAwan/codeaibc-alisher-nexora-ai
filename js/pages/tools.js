/* ===== NEXORA AI — tools directory: search, filter, sort, favorites ===== */
(function () {
  const params = new URLSearchParams(location.search);
  const grid = document.getElementById('toolsGrid');
  const empty = document.getElementById('emptyState');
  const count = document.getElementById('resultCount');
  const search = document.getElementById('toolSearch');
  const catSel = document.getElementById('catFilter');
  const sortSel = document.getElementById('sortSel');
  const favOnlyBtn = document.getElementById('favOnly');
  let favOnly = false;

  /* Category filter + chips */
  CATS.forEach(c => {
    catSel.insertAdjacentHTML('beforeend', `<option value="${c.id}">${c.name}</option>`);
    const chip = document.createElement('button');
    chip.className = 'chip'; chip.type = 'button'; chip.dataset.cat = c.id; chip.textContent = c.name;
    chip.addEventListener('click', () => { catSel.value = c.id; render(); syncChips(); });
    document.getElementById('catChips').appendChild(chip);
  });

  search.value = params.get('q') || '';
  catSel.value = params.get('cat') || 'all';
  sortSel.value = params.get('sort') || 'popular';

  function syncChips() {
    document.querySelectorAll('.chip').forEach(ch => ch.classList.toggle('active', ch.dataset.cat === catSel.value));
  }

  function render() {
    const q = search.value.trim().toLowerCase();
    let list = TOOLS.filter(t =>
      (catSel.value === 'all' || t.cat === catSel.value) &&
      (!q || t.name.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q)) &&
      (!favOnly || Store.favs().includes(t.id))
    );
    if (sortSel.value === 'popular') list.sort((a, b) => b.pop - a.pop);
    else if (sortSel.value === 'new') list.sort((a, b) => b.added - a.added);
    else list.sort((a, b) => a.name.localeCompare(b.name));

    grid.innerHTML = '';
    const favs = Store.favs();
    list.forEach(t => grid.appendChild(toolCard(t, favs.includes(t.id))));
    count.textContent = `${list.length} tool${list.length === 1 ? '' : 's'} found`;
    empty.hidden = list.length > 0;
    bindFavButtons(grid);
    refreshIcons();
  }

  search.addEventListener('input', render);
  catSel.addEventListener('change', () => { render(); syncChips(); });
  sortSel.addEventListener('change', render);
  favOnlyBtn.addEventListener('click', () => {
    if (!Store.current()) { toast('Sign in to use favorites.'); location.href = 'auth.html'; return; }
    favOnly = !favOnly; favOnlyBtn.classList.toggle('active', favOnly); render();
  });
  document.getElementById('clearFilters').addEventListener('click', () => {
    search.value = ''; catSel.value = 'all'; sortSel.value = 'popular'; favOnly = false;
    favOnlyBtn.classList.remove('active'); render(); syncChips();
  });

  render(); syncChips();
})();