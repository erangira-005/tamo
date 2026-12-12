/* Sign up / log in page, using Supabase Auth.
   login.html?next=create.html sends the person back there afterwards. */

let mode = param('mode') === 'login' ? 'login' : 'signup';

// Only allow going back to one of our own pages (never another website).
const requested = param('next') || 'dashboard.html';
const next = /^[a-z]+\.html(\?[\w=&%.-]*)?$/.test(requested) ? requested : 'dashboard.html';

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

function showError(text) {
  const error = document.getElementById('form-error');
  error.textContent = text;
  error.hidden = false;
}

document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

document.getElementById('auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = document.getElementById('submit-btn');
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const name = document.getElementById('name').value.trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError('Please enter a valid email address.');
  if (password.length < 8) return showError('Password must be at least 8 characters.');
  if (mode === 'signup' && !name) return showError('Please add your name.');

  button.disabled = true;
  try {
    if (mode === 'signup') {
      const { confirmEmail } = await backend.signUp(name, email, password);
      if (confirmEmail) {
        document.getElementById('auth-form').innerHTML = `
          <div class="card" style="background: var(--green-soft); border-color: #C8E6D2; color: var(--green-ink);">
            <strong>Check your email.</strong> We sent a link to ${esc(email)}. Open it to finish creating your account, then log in.
          </div>`;
        return;
      }
    } else {
      await backend.logIn(email, password);
    }
    window.location.replace(next);
  } catch (err) {
    showError(err.message);
    button.disabled = false;
  }
});

// Already logged in? Skip this page.
backend.currentUser().then((user) => { if (user) window.location.replace(next); }).catch(() => {});

setMode(mode);
