/* ===== NEXORA AI — sign in / register ===== */
(function () {
  const params = new URLSearchParams(location.search);
  const tabLogin = document.getElementById('tabLogin');
  const tabRegister = document.getElementById('tabRegister');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const title = document.getElementById('authTitle');
  const sub = document.getElementById('authSub');

  function show(mode) {
    const reg = mode === 'register';
    tabLogin.classList.toggle('active', !reg); tabRegister.classList.toggle('active', reg);
    tabLogin.setAttribute('aria-selected', !reg); tabRegister.setAttribute('aria-selected', reg);
    loginForm.hidden = reg; registerForm.hidden = !reg;
    title.textContent = reg ? 'Create your account' : 'Welcome back';
    sub.textContent = reg ? 'Free forever. 25 credits included.' : 'Sign in to your intelligent workspace.';
  }
  tabLogin.addEventListener('click', () => show('login'));
  tabRegister.addEventListener('click', () => show('register'));
  if (params.get('mode') === 'register') show('register');

  function err(id, msg) { const e = document.getElementById(id); e.textContent = msg; e.hidden = false; }

  loginForm.addEventListener('submit', e => {
    e.preventDefault();
    document.getElementById('liError').hidden = true;
    const email = document.getElementById('liEmail').value.trim();
    const pass = document.getElementById('liPass').value;
    if (!email.includes('@')) return err('liError', 'Please enter a valid email address.');
    const res = Store.login(email, pass);
    if (res.error) return err('liError', res.error);
    toast('Welcome back, ' + res.user.name.split(' ')[0] + '!');
    setTimeout(() => location.href = 'dashboard.html', 700);
  });

  registerForm.addEventListener('submit', e => {
    e.preventDefault();
    document.getElementById('rgError').hidden = true;
    const name = document.getElementById('rgName').value.trim();
    const email = document.getElementById('rgEmail').value.trim();
    const pass = document.getElementById('rgPass').value;
    if (name.length < 2) return err('rgError', 'Please enter your full name.');
    if (!email.includes('@')) return err('rgError', 'Please enter a valid email address.');
    const res = Store.register(name, email, pass);
    if (res.error) return err('rgError', res.error);
    toast('Account created — 25 free credits added!');
    setTimeout(() => location.href = 'dashboard.html', 800);
  });
})();