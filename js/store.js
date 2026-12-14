/* ===== NEXORA AI — localStorage store: auth, credits, history, favorites =====
   NOTE: demo persistence only — data lives in this browser, not a server. */
const Store = (() => {
  const K = { users:'nx_users', session:'nx_session', hist:'nx_history', favs:'nx_favs', saved:'nx_saved' };
  const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  /* --- users --- */
  const users = () => read(K.users, []);
  function seed() {
    if (users().length) return;
    write(K.users, [{ id:'u_demo', name:'Demo Creator', email:'demo@nexora.ai',
      pass:btoa('demo123'), plan:'pro', credits:500, used:12, joined:'2025-01-12' }]);
  }
  seed();

  const hash = p => btoa(unescape(encodeURIComponent(p))); // demo-only obfuscation; real apps hash server-side (bcrypt)

  function register(name, email, pass) {
    const list = users();
    if (list.some(u => u.email.toLowerCase() === email.toLowerCase())) return { error:'An account with this email already exists.' };
    if (pass.length < 6) return { error:'Password must be at least 6 characters.' };
    const u = { id:'u_'+Date.now(), name, email, pass:hash(pass), plan:'free', credits:PLANS.free.credits, used:0, joined:new Date().toISOString().slice(0,10) };
    list.push(u); write(K.users, list); write(K.session, u.id);
    return { user:u };
  }
  function login(email, pass) {
    const u = users().find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!u || u.pass !== hash(pass)) return { error:'Invalid email or password.' };
    write(K.session, u.id); return { user:u };
  }
  function logout() { localStorage.removeItem(K.session); }
  function current() {
    const id = read(K.session, null); if (!id) return null;
    return users().find(u => u.id === id) || null;
  }
  function updateUser(patch) {
    const list = users(); const i = list.findIndex(u => u.id === read(K.session,null));
    if (i < 0) return null;
    list[i] = { ...list[i], ...patch }; write(K.users, list); return list[i];
  }

  /* --- credits & usage --- */
  function spendCredit() {
    const u = current(); if (!u) return { error:'Please sign in to generate.' };
    if (u.credits <= 0) return { error:'Out of credits — upgrade your plan to keep creating.' };
    return { user:updateUser({ credits:u.credits-1, used:u.used+1 }) };
  }

  /* --- history / saved / favorites --- */
  const history = () => read(K.hist, []);
  function addHistory(entry) {
    const h = history(); h.unshift({ id:'g_'+Date.now(), at:new Date().toISOString(), ...entry });
    write(K.hist, h.slice(0,100));
  }
  function clearHistory() { localStorage.removeItem(K.hist); }
  const saved = () => read(K.saved, []);
  function toggleSave(entry) {
    const s = saved(); const i = s.findIndex(x => x.id === entry.id);
    if (i >= 0) s.splice(i,1); else s.unshift(entry);
    write(K.saved, s); return i < 0;
  }
  const favs = () => read(K.favs, []);
  function toggleFav(toolId) {
    const f = favs(); const i = f.indexOf(toolId);
    if (i >= 0) f.splice(i,1); else f.push(toolId);
    write(K.favs, f); return i < 0;
  }
  return { current, register, login, logout, updateUser, spendCredit,
           history, addHistory, clearHistory, saved, toggleSave, favs, toggleFav };
})();