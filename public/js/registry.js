/* Registry page: shows one wedding or birthday list to guests.
   Opened as /aline-eric (pretty link) or registry.html?list=aline-eric.
   The list comes from the backend: GET /api/lists/:slug */

let list;
let isWedding;
let filter = 'all';

function checkoutUrl(gift) {
  return `checkout.html?list=${list.slug}&gift=${gift.id}`;
}

function giftCard(gift) {
  const tone = `tone-${gift.tone || 'pink'}`;

  if (gift.takenBy) {
    const by = gift.kind === 'group' ? 'Fully funded' : isWedding ? `Gifted by ${esc(gift.takenBy)}` : 'Already gifted';
    return `
      <div class="card gift card-done">
        <div class="thumb tone-grey">${icon(gift.icon, 32, 1.6)}</div>
        <div class="gift-body">
          <strong class="muted">${esc(gift.name)}</strong>
          <span class="small muted">${rwf(gift.price ?? gift.goal)}</span>
          <span class="pill pill-green">${icon('check', 14, 2.5)} ${by}</span>
        </div>
      </div>`;
  }

  if (gift.kind === 'wish') {
    return `
      <div class="card gift card-dashed">
        <div class="thumb ${tone}">${icon(gift.icon, 32, 1.6)}</div>
        <div class="gift-body">
          <strong>${esc(gift.name)}</strong>
          <span class="small muted">${esc(gift.detail || 'Wish · free')}</span>
          <form class="stack wish-form" data-wish="${gift.id}" style="gap: 8px;" hidden>
            <label class="visually-hidden" for="wish-name-${gift.id}">Your name</label>
            <input class="input" id="wish-name-${gift.id}" name="name" placeholder="Your name" required autocomplete="name">
            <button class="btn btn-primary btn-sm" type="submit" style="align-self: flex-start;">Send my offer</button>
          </form>
          <button class="btn btn-soft btn-sm" data-open-wish="${gift.id}">${isWedding ? 'Offer to help' : 'Grant this wish'}</button>
        </div>
      </div>`;
  }

  if (gift.kind === 'group' || gift.kind === 'fund') {
    const target = gift.goal ?? gift.price;
    const label = gift.kind === 'fund' ? `Cash fund · goal ${rwf(target)}` : `${rwf(target)} · Group gift`;
    const pct = percent(gift.raised, target);
    return `
      <div class="card gift">
        <div class="thumb ${tone}">${icon(gift.icon, 32, 1.6)}</div>
        <div class="gift-body">
          <strong>${esc(gift.name)}</strong>
          <span class="small muted">${label}</span>
          <div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(gift.name)} funded"><span style="width: ${pct}%"></span></div>
          <span class="small muted" style="font-size: 12px;">${fmt(gift.raised)} raised · ${gift.givers} ${isWedding ? 'guests' : 'friends'}</span>
          <a class="btn btn-soft btn-sm" href="${checkoutUrl(gift)}">Chip in</a>
        </div>
      </div>`;
  }

  return `
    <div class="card gift">
      <div class="thumb ${tone}">${icon(gift.icon, 32, 1.6)}</div>
      <div class="gift-body">
        <strong>${esc(gift.name)}</strong>
        <span class="small muted">${rwf(gift.price)} · Delivered to ${isWedding ? 'the couple' : esc(list.names)}</span>
        <a class="btn btn-primary btn-sm" href="${checkoutUrl(gift)}">${isWedding ? 'Buy &amp; deliver' : 'Buy it'}</a>
      </div>
    </div>`;
}

function featuredFund(gift) {
  return `
    <div class="card card-dark stack" style="padding: 18px;">
      <div class="row">
        <span class="icon-tile" style="background: #4A3354; color: var(--gold);">${icon(gift.icon)}</span>
        <div><strong style="font-size: 17px;">${esc(gift.name)}</strong><div class="small muted">Cash fund · any amount</div></div>
      </div>
      <div class="bar"><span style="width: ${percent(gift.raised, gift.goal)}%"></span></div>
      <div class="row between small" style="color: #E5D9EA;"><span><strong style="color: #fff;">${fmt(gift.raised)}</strong> of ${rwf(gift.goal)}</span><span>${gift.givers} guests</span></div>
      <a class="btn btn-gold" href="${checkoutUrl(gift)}">Chip in</a>
    </div>`;
}

function matchesFilter(gift) {
  if (filter === 'all') return true;
  if (filter === 'items') return gift.kind === 'item' || gift.kind === 'group';
  if (filter === 'funds') return gift.kind === 'fund';
  return gift.kind === 'wish';
}

function giftsHtml() {
  const featured = isWedding ? list.gifts.find((g) => g.featured) : null;
  const rest = list.gifts.filter((g) => g !== featured && matchesFilter(g));
  // Taken gifts go to the end so guests see what's still available first.
  rest.sort((a, b) => Boolean(a.takenBy) - Boolean(b.takenBy));

  let html = '';
  if (featured && matchesFilter(featured)) html += featuredFund(featured);
  html += rest.map(giftCard).join('');
  if (!html) html = '<p class="muted">Nothing here yet.</p>';
  return html;
}

function moneyGiftHtml() {
  return `
    <section class="card stack" style="padding: 18px; margin-top: 24px;" aria-labelledby="money-title">
      <h2 id="money-title" style="font-size: 18px;">Or send a money gift</h2>
      <p class="small muted" style="font-size: 14px;">It goes straight to ${esc(list.names)}’s mobile money.</p>
      <div class="grid-3" role="group" aria-label="Amount">
        ${[5000, 10000, 20000].map((a) => `<button class="amount" data-amount="${a}" aria-pressed="${a === 10000}">${fmt(a)}</button>`).join('')}
      </div>
      <a class="btn btn-primary" id="money-btn" href="checkout.html?list=${list.slug}&gift=cash&amount=10000">Send 10,000 RWF</a>
    </section>`;
}

function headerHtml() {
  const days = daysUntil(list.date);
  const when = days > 0 ? `${days} days to go` : days === 0 ? 'Today!' : 'Celebrated';
  if (isWedding) {
    return `
      <div class="photo cover" style="margin: 0 -20px; width: calc(100% + 40px);">Couple photo</div>
      <section class="stack" style="padding: 20px 0 24px; gap: 10px;">
        <span class="eyebrow">Wedding registry</span>
        <h1 style="font-size: 36px;">${esc(list.names)}</h1>
        <p class="muted" style="font-size: 15px;">${niceDate(list.date)}${list.city ? ` · ${esc(list.city)}` : ''}</p>
        <div class="row" style="flex-wrap: wrap; gap: 8px;">
          <span class="pill pill-dark">${when}</span>
          ${list.verified ? '<span class="pill pill-green">Verified couple</span>' : ''}
        </div>
        <p style="font-size: 15px; margin-top: 6px;">${esc(list.note)}</p>
      </section>`;
  }
  return `
    <section class="stack" style="background: var(--gold-soft); margin: 0 -20px; padding: 12px 20px 28px; align-items: center; text-align: center; gap: 10px;">
      <div class="photo profile-photo">Photo</div>
      <span class="eyebrow" style="color: var(--gold-ink);">Birthday wishlist</span>
      <h1 style="font-size: 34px;">${esc(list.headline || list.names)}</h1>
      <p style="font-size: 15px; color: #5C4400;">${niceDate(list.date)} · ${when}</p>
      <p style="font-size: 15px;">${esc(list.note)}</p>
    </section>`;
}

function render() {
  const root = document.getElementById('registry');
  const filters = isWedding
    ? `<div class="chips" role="group" aria-label="Filter gifts" style="margin-bottom: 20px;">
        ${[['all', 'All'], ['items', 'Home items'], ['funds', 'Funds'], ['wishes', 'Wishes']]
          .map(([key, label]) => `<button class="chip" data-filter="${key}" aria-pressed="${filter === key}">${label}</button>`).join('')}
      </div>`
    : '<h2 style="font-size: 20px; margin: 24px 0 12px;">My wishlist</h2>';

  root.innerHTML = `
    ${headerHtml()}
    ${filters}
    <div class="stack" id="gifts">${giftsHtml()}</div>
    ${isWedding ? '' : moneyGiftHtml()}
    <p class="row small muted" style="margin-top: 24px; align-items: flex-start; gap: 10px;">
      ${icon('lock', 18)}<span>Gifts are delivered straight to ${isWedding ? 'the couple' : esc(list.names)}. Their address stays private.</span>
    </p>`;

  if (!isWedding) document.getElementById('topbar').style.background = 'var(--gold-soft)';
}

document.addEventListener('click', (e) => {
  const chip = e.target.closest('[data-filter]');
  if (chip) {
    filter = chip.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((c) => c.setAttribute('aria-pressed', c === chip));
    document.getElementById('gifts').innerHTML = giftsHtml();
    return;
  }

  const amount = e.target.closest('[data-amount]');
  if (amount) {
    document.querySelectorAll('[data-amount]').forEach((b) => b.setAttribute('aria-pressed', b === amount));
    const btn = document.getElementById('money-btn');
    btn.textContent = `Send ${rwf(amount.dataset.amount)}`;
    btn.href = `checkout.html?list=${list.slug}&gift=cash&amount=${amount.dataset.amount}`;
    return;
  }

  const openWish = e.target.closest('[data-open-wish]');
  if (openWish) {
    const form = document.querySelector(`form[data-wish="${openWish.dataset.openWish}"]`);
    form.hidden = false;
    openWish.hidden = true;
    form.querySelector('input').focus();
  }
});

// Sending a wish offer: POST /api/lists/:slug/wishes/:giftId
document.addEventListener('submit', async (e) => {
  const form = e.target.closest('form[data-wish]');
  if (!form) return;
  e.preventDefault();
  const name = form.elements.name.value.trim();
  if (!name) return toast('Please add your name');
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    await api(`/lists/${list.slug}/wishes/${form.dataset.wish}`, { method: 'POST', body: { name } });
    form.outerHTML = `<span class="pill pill-green">${icon('check', 14, 2.5)} Thank you! We’ll let them know</span>`;
  } catch (err) {
    button.disabled = false;
    toast(err.message);
  }
});

document.getElementById('share-btn').addEventListener('click', () => {
  if (list) shareLink(listUrl(list.slug), `${list.headline || list.names} on tamo`);
});

async function load() {
  const root = document.getElementById('registry');
  const slug = currentSlug();
  if (!slug) return pageMessage(root, 'No list here', 'Open the link someone shared with you.');
  root.innerHTML = '<p class="muted" style="padding: 80px 0; text-align: center;">Loading…</p>';
  try {
    ({ list } = await api(`/lists/${encodeURIComponent(slug)}`));
  } catch (err) {
    return pageMessage(root, err.status === 404 ? 'We couldn’t find that list' : 'Something went wrong', err.message);
  }
  isWedding = list.type === 'wedding';
  document.title = `${list.headline || list.names} · tamo`;
  render();
}

load();
