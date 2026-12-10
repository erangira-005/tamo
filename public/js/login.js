/* Sign up / log in page.
   login.html?next=/create.html sends the person back there afterwards. */

let mode = param('mode') === 'login' ? 'login' : 'signup';
const next = (param('next') || '/dashboard.html').startsWith('/') ? param('next') || '/dashboard.html' : '/dashboard.html';

function setMode(m) {
  mode = m;
  const signup = mode === 'signup';
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  document.getElementById('name-field').hidden = !signup;
  document.getElementById('heading').textContent = signup ? 'Create your account' : 'Welcome back';
  document.getElementById('subheading').textContent = signup
    ? 'You’ll use it to manage your list and see your gifts. Guests don’t need one.'
    : 'Log in to see your list and your gifts.';
  document.getElementById('submit-btn').textContent = signup ? 'Create account' : 'Log in';
  document.getElementById('password').autocomplete = signup ? 'new-password' : 'current-password';
  document.getElementById('password-hint').hidden = !signup;
  document.getElementById('form-error').hidden = true;
}

document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

document.getElementById('auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const error = document.getElementById('form-error');
  const button = document.getElementById('submit-btn');
  const body = {
    email: document.getElementById('email').value.trim(),
    password: document.getElementById('password').value,
  };
  if (mode === 'signup') body.name = document.getElementById('name').value.trim();

  button.disabled = true;
  try {
    await api(`/auth/${mode}`, { method: 'POST', body });
    window.location.href = next;
  } catch (err) {
    error.textContent = err.message;
    error.hidden = false;
    button.disabled = false;
  }
});

// Already logged in? Skip this page.
api('/auth/me').then(({ user }) => { if (user) window.location.replace(next); }).catch(() => {});

setMode(mode);
