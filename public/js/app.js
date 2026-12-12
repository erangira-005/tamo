/* tamo — shared helpers: icons, money formatting, URL params, toasts.
   Loaded on every page before the page's own script. */

const ICONS = {
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9M12 8S10.5 3 8 4s0 4 4 4zM12 8s1.5-5 4-4 0 4-4 4z"/>',
  rings: '<circle cx="9" cy="14" r="6"/><circle cx="15" cy="14" r="6"/><path d="M10.5 5l1.5-2.5L13.5 5 12 6.5z"/>',
  cake: '<path d="M4 21h16v-8H4zM4 16.5c2.7 1.2 5.3-1.2 8 0s5.3 1.2 8 0M12 13V9M12 6.5a1.5 1.5 0 0 0 1.2-2.4L12 2.5l-1.2 1.6A1.5 1.5 0 0 0 12 6.5z"/>',
  truck: '<path d="M2 6h12v10H2zM14 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
  star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5l-5.3 2.9 1.2-6-4.5-4.1 6-.7z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  plane: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
  fridge: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M6 9h12M9 5v2M9 12v3"/>',
  plate: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/>',
  blender: '<path d="M7 3h10l-2 11H9zM8 14h8l1 7H7z"/>',
  bed: '<path d="M3 18V8M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="2"/>',
  leaf: '<path d="M5 21c0-9 6-15 15-16-1 9-7 15-15 16zM5 21l8-8"/>',
  headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
  lake: '<path d="M2 18c3-1 5-1 7 0s4 1 6 0 5-1 7 0M5 14l5-8 3 5 2-3 4 6"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h6"/>',
  letter: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  ticket: '<path d="M3 8a2 2 0 0 0 0 4v5h18v-5a2 2 0 0 0 0-4V5H3zM14 5v12"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  qr: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3z"/>',
  home: '<path d="M3 11l9-8 9 8v10H3z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  bag: '<path d="M6 2l-3 4v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
};

/** Returns an inline SVG string for an icon name. */
function icon(name, size = 22, stroke = 1.8) {
  const paths = ICONS[name] || ICONS.gift;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

/** Replaces every <i data-icon="name" data-size="22"></i> on the page with its SVG. */
function renderIcons(root = document) {
  root.querySelectorAll('i[data-icon]').forEach((el) => {
    el.outerHTML = icon(el.dataset.icon, Number(el.dataset.size) || 22, Number(el.dataset.stroke) || 1.8);
  });
}

/** 25000 -> "25,000" */
function fmt(n) {
  return Number(n).toLocaleString('en-US');
}

/** 1 -> "1 friend", 3 -> "3 friends" */
function plural(n, word) {
  return `${fmt(n)} ${word}${n === 1 ? '' : 's'}`;
}

/** True until a real payment provider is connected (see js/config.js). */
function testMode() {
  return !(window.TAMO_CONFIG && window.TAMO_CONFIG.PAYMENTS_LIVE);
}

/** 25000 -> "25,000 RWF" */
function rwf(n) {
  return `${fmt(n)} RWF`;
}

function percent(raised, goal) {
  return Math.min(100, Math.round((raised / goal) * 100));
}

function param(name) {
  return new URLSearchParams(window.location.search).get(name);
}

/** Escapes text before putting it into innerHTML. */
function esc(text) {
  const div = document.createElement('div');
  div.textContent = text ?? '';
  return div.innerHTML;
}

function daysUntil(isoDate) {
  const ms = new Date(isoDate + 'T00:00:00') - new Date(new Date().toDateString());
  return Math.max(0, Math.round(ms / 86400000));
}

function niceDate(isoDate) {
  return new Date(isoDate + 'T00:00:00').toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

/** Shows a short message at the bottom of the screen. */
function toast(message) {
  const el = document.createElement('div');
  el.className = 'toast-msg';
  el.setAttribute('role', 'status');
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}

/** Shares a link with the phone's share sheet, or copies it. */
async function shareLink(url, title) {
  if (navigator.share) {
    try { await navigator.share({ title, url }); } catch (e) { /* user closed the sheet */ }
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copied');
  } catch (e) {
    toast(url);
  }
}

/* ---------- Backend: Supabase ----------
   The website talks to Supabase directly. Guests call database functions
   (get_list, give_gift, offer_wish); logged-in celebrants also call
   create_list, my_dashboard and thank_contribution. See supabase/schema.sql. */

const sb = (() => {
  const cfg = window.TAMO_CONFIG || {};
  if (!cfg.SUPABASE_URL || cfg.SUPABASE_URL.includes('YOUR-PROJECT')) {
    console.error('tamo: add your Supabase URL and key to js/config.js');
    return null;
  }
  return window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
})();

/** Turns a Supabase error into an Error with a friendly message and an HTTP-like status. */
function backendError(error) {
  const status = /^PT\d{3}$/.test(error.code || '') ? Number(error.code.slice(2)) : (error.status || 500);
  let message = error.message || 'Something went wrong.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(message)) message = 'Can’t reach tamo. Check your internet connection.';
  return Object.assign(new Error(message), { status });
}

/** Calls a database function, e.g. rpc('get_list', { p_slug: 'keza' }). */
async function rpc(name, args = {}) {
  if (!sb) throw Object.assign(new Error('tamo isn’t connected to its database yet (see js/config.js).'), { status: 0 });
  const { data, error } = await sb.rpc(name, args);
  if (error) throw backendError(error);
  return data;
}

const backend = {
  getList: (slug) => rpc('get_list', { p_slug: slug }),

  giveGift: (g) => rpc('give_gift', {
    p_slug: g.slug,
    p_gift_id: g.giftId,          // null for a plain money gift
    p_amount: g.amount ?? null,
    p_name: g.name,
    p_message: g.message || null,
    p_hide: Boolean(g.hideAmount),
    p_method: g.method,
    p_account: g.account,
  }),

  offerWish: (slug, giftId, name) => rpc('offer_wish', { p_slug: slug, p_gift_id: giftId, p_name: name }),
  createList: (list) => rpc('create_list', { p_list: list }),
  dashboard: () => rpc('my_dashboard'),
  thank: (id) => rpc('thank_contribution', { p_id: id }),

  /** The logged-in user, or null. */
  async currentUser() {
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data.session ? data.session.user : null;
  },

  /** Returns { confirmEmail: true } if Supabase wants the email confirmed first. */
  async signUp(name, email, password) {
    if (!sb) throw new Error('tamo isn’t connected to its database yet.');
    if (!name) throw new Error('Name is required.');
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { name }, emailRedirectTo: new URL('dashboard.html', window.location.href).href },
    });
    if (error) throw backendError(error);
    return { confirmEmail: !data.session };
  },

  async logIn(email, password) {
    if (!sb) throw new Error('tamo isn’t connected to its database yet.');
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) {
      const msg = /Invalid login/i.test(error.message) ? 'Wrong email or password.'
        : /not confirmed/i.test(error.message) ? 'Please confirm your email first (check your inbox).'
          : error.message;
      throw Object.assign(new Error(msg), { status: 401 });
    }
  },

  async logOut() {
    if (sb) await sb.auth.signOut();
  },
};

/** The list's link part from registry.html?list=aline-eric */
function currentSlug() {
  return param('list');
}

/** Folder the site lives in, e.g. "/tamo/" on GitHub Pages or "/" locally. */
function basePath() {
  return window.location.pathname.replace(/[^/]*$/, '');
}

/** Full share link for a list. */
function listUrl(slug) {
  return `${window.location.origin}${basePath()}registry.html?list=${slug}`;
}

/** Shows a full-page message (used for "not found" and loading errors). */
function pageMessage(container, title, text, action = '<a class="btn btn-primary" href="index.html">Go to tamo</a>') {
  container.innerHTML = `
    <div class="stack" style="align-items: center; text-align: center; gap: 14px; padding: 80px 0;">
      <h1 style="font-size: 28px;">${esc(title)}</h1>
      <p class="muted">${esc(text)}</p>
      ${action}
    </div>`;
}

document.addEventListener('DOMContentLoaded', () => renderIcons());
