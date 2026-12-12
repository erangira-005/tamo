/* Celebrant dashboard. Needs a logged-in user.
   Data comes from the my_dashboard database function. */

const root = document.getElementById('dashboard');

function short(n) {
  if (n >= 1000000) return `${(n / 1000000).toFixed(2).replace(/\.?0+$/, '')}M`;
  if (n >= 10000) return `${Math.round(n / 1000)}K`;
  return fmt(n);
}

function statusLine(c) {
  if (c.giftKind === 'item') {
    const labels = { ordered: 'Ordered', on_its_way: 'On its way', delivered: 'Delivered' };
    const tone = c.delivery === 'delivered' ? 'green-ink' : 'gold-ink';
    return `<div class="small" style="font-size: 12px; margin-top: 3px; font-weight: 600; color: var(--${tone});">${labels[c.delivery] || 'Ordered'}</div>`;
  }
  const bits = [];
  if (c.giftKind === 'wish') bits.push('Offered to help');
  else bits.push(c.amount === null ? 'Amount hidden' : rwf(c.amount));
  if (c.message) bits.push(`“${c.message.length > 40 ? c.message.slice(0, 40) + '…' : c.message}”`);
  return `<div class="small muted" style="font-size: 12px; margin-top: 3px;">${esc(bits.join(' · '))}</div>`;
}

function what(c) {
  if (!c.giftName) return 'sent a money gift';
  if (c.giftKind === 'item') return `gave the ${c.giftName.toLowerCase()}`;
  if (c.giftKind === 'wish') return `offered: ${c.giftName.toLowerCase()}`;
  return `chipped in to the ${c.giftName.toLowerCase()}`;
}

function initials(name) {
  return name.split(/[\s-]+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

function render(data) {
  const { user, list, stats, recent, gifts } = data;
  const tones = ['green', 'pink', 'gold', 'blue'];
  const days = daysUntil(list.date);
  const url = listUrl(list.slug);
  const heldFunds = gifts.filter((g) => g.kind === 'group' && !g.takenBy && g.raised > 0);

  root.innerHTML = `
    <header class="row between" style="padding: 20px 0 16px;">
      <div>
        <p class="small muted" style="font-size: 14px;">Hi ${esc(user.name)}</p>
        <h1 style="font-size: 26px; margin-top: 2px;">Your ${list.type === 'wedding' ? 'registry' : 'wishlist'}</h1>
      </div>
      <span class="pill pill-dark">${days > 0 ? `${days} days to go` : days === 0 ? 'Today!' : 'Celebrated'}</span>
    </header>

    ${param('new') === '1' ? `<div class="card" style="background: var(--green-soft); border-color: #C8E6D2; color: var(--green-ink); margin-bottom: 16px;">
      <strong>Your list is ready!</strong> Share the link below with your guests.</div>` : ''}

    <section class="grid-3" style="margin-bottom: 16px;">
      <div class="card stack" style="padding: 12px; gap: 4px;"><span class="small muted" style="font-size: 12px;">Cash raised</span><strong style="font-family: var(--font-head); font-size: 18px;">${short(stats.cashRaised)}</strong><span class="muted" style="font-size: 11px;">RWF</span></div>
      <div class="card stack" style="padding: 12px; gap: 4px;"><span class="small muted" style="font-size: 12px;">Items gifted</span><strong style="font-family: var(--font-head); font-size: 18px;">${stats.itemsGifted}</strong><span class="muted" style="font-size: 11px;">of ${stats.itemsTotal}</span></div>
      <div class="card stack" style="padding: 12px; gap: 4px;"><span class="small muted" style="font-size: 12px;">Guests gave</span><strong style="font-family: var(--font-head); font-size: 18px;">${stats.guests}</strong><span class="muted" style="font-size: 11px;">${stats.guests === 1 ? 'person' : 'people'}</span></div>
    </section>

    <section class="card card-dark stack" style="padding: 18px; gap: 10px; margin-bottom: 16px;">
      <span class="small muted">Ready to withdraw</span>
      <strong style="font-family: var(--font-head); font-size: 30px;">${rwf(stats.withdrawable)}</strong>
      ${heldFunds.length ? `<span class="small muted">Money for ${esc(heldFunds.map((g) => g.name.toLowerCase()).join(', '))} is held until it’s fully funded, then we order and deliver it for you.</span>` : ''}
      <button class="btn btn-gold btn-sm" id="withdraw-btn" style="align-self: flex-start;" ${stats.withdrawable ? '' : 'disabled'}>Withdraw to MoMo</button>
    </section>

    <section class="card stack" style="margin-bottom: 20px;" aria-labelledby="share-title">
      <h2 id="share-title" style="font-size: 17px;">Share your ${list.type === 'wedding' ? 'registry' : 'wishlist'}</h2>
      <div class="row" style="gap: 8px; background: var(--accent-tint); border-radius: 12px; padding: 4px 4px 4px 14px;">
        <span style="flex: 1; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${esc(url.replace(/^https?:\/\//, ''))}</span>
        <button class="btn btn-soft btn-sm" id="copy-btn">${icon('copy', 16, 2)}Copy</button>
      </div>
      <div class="grid-2" style="gap: 8px;">
        <a class="btn btn-primary btn-sm" target="_blank" rel="noopener"
           href="https://wa.me/?text=${encodeURIComponent(`Here’s our gift list on tamo: ${url}`)}">${icon('chat', 18)}WhatsApp</a>
        <a class="btn btn-soft btn-sm" href="registry.html?list=${list.slug}">${icon('gift', 18)}View as guest</a>
      </div>
    </section>

    <section aria-labelledby="recent-title">
      <h2 id="recent-title" style="font-size: 18px; margin-bottom: 8px;">Recent gifts</h2>
      ${recent.length ? recent.map((c, i) => `
        <div class="list-row">
          <span class="avatar tone-${tones[i % tones.length]}">${esc(initials(c.giverName))}</span>
          <div style="flex: 1; min-width: 0;">
            <div style="font-size: 14px;"><strong>${esc(c.giverName)}</strong> ${esc(what(c))}</div>
            ${statusLine(c)}
          </div>
          ${c.thanked ? '<span class="small muted">Thanked</span>'
            : `<button class="btn btn-soft btn-sm" data-thank="${c.id}" style="min-height: 36px; font-size: 13px;">Say thanks</button>`}
        </div>`).join('')
        : '<div class="card"><p class="muted small" style="font-size: 14px;">No gifts yet. Share your link to get started!</p></div>'}
    </section>`;

  document.getElementById('copy-btn').addEventListener('click', () => shareLink(url, 'Our gift list on tamo'));
  document.getElementById('withdraw-btn').addEventListener('click', () => toast('Withdrawals arrive with real payments'));
  document.getElementById('tab-list').href = `registry.html?list=${list.slug}`;
}

function renderNoList(user) {
  root.innerHTML = `
    <div class="stack" style="align-items: center; text-align: center; gap: 14px; padding: 80px 0;">
      <h1 style="font-size: 28px;">Hi ${esc(user.name)}!</h1>
      <p class="muted">You don’t have a list yet. Make one in a few minutes.</p>
      <a class="btn btn-primary" href="create.html">Create your list</a>
    </div>`;
}

// Saying thanks: the thank_contribution database function
root.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-thank]');
  if (!btn) return;
  btn.disabled = true;
  try {
    await backend.thank(Number(btn.dataset.thank));
    btn.replaceWith(Object.assign(document.createElement('span'), { className: 'small muted', textContent: 'Thanked' }));
    toast('Marked as thanked');
  } catch (err) {
    btn.disabled = false;
    toast(err.message);
  }
});

document.getElementById('logout-link').addEventListener('click', async (e) => {
  e.preventDefault();
  await backend.logOut().catch(() => {});
  window.location.href = 'index.html';
});

async function load() {
  try {
    if (!(await backend.currentUser())) {
      window.location.replace('login.html?mode=login&next=dashboard.html');
      return;
    }
    const data = await backend.dashboard();
    if (!data.list) renderNoList(data.user);
    else render(data);
  } catch (err) {
    if (err.status === 401) {
      window.location.replace('login.html?mode=login&next=dashboard.html');
      return;
    }
    pageMessage(root, 'Something went wrong', err.message);
  }
}

load();
