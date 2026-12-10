/* Celebrant dashboard. Shows the sample wedding by default, or the list
   just made on create.html (saved in localStorage). */

const mine = JSON.parse(localStorage.getItem('tamo:myList') || 'null');
const sample = getList('aline-eric');
const names = mine ? mine.names : sample.names;
const date = mine ? mine.date : sample.date;
const slug = names.toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const shareUrl = `${location.origin}${location.pathname.replace('dashboard.html', '')}registry.html?list=${mine ? slug : 'aline-eric'}`;

document.getElementById('hello').textContent = `Hi ${names}`;
document.getElementById('days-left').textContent = `${daysUntil(date)} days to go`;
document.getElementById('share-url').textContent = `tamo.link/${slug}`;
document.getElementById('new-banner').hidden = param('new') !== '1';
document.getElementById('whatsapp-btn').href =
  `https://wa.me/?text=${encodeURIComponent(`Here's our gift list on tamo: ${shareUrl}`)}`;

document.getElementById('recent').innerHTML = RECENT_GIFTS.map((g, i) => `
  <div class="list-row">
    <span class="avatar tone-${g.tone}">${g.initials}</span>
    <div style="flex: 1; min-width: 0;">
      <div style="font-size: 14px;"><strong>${esc(g.who)}</strong> ${esc(g.what)}</div>
      <div class="small" style="font-size: 12px; margin-top: 3px; ${g.statusTone ? `font-weight: 600; color: var(--${g.statusTone === 'green' ? 'green-ink' : 'gold-ink'});` : 'color: var(--muted);'}">${esc(g.status)}</div>
    </div>
    ${g.thanked ? '' : `<button class="btn btn-soft btn-sm" data-thank="${i}" style="min-height: 36px; font-size: 13px;">Say thanks</button>`}
  </div>`).join('');

document.getElementById('recent').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-thank]');
  if (!btn) return;
  btn.replaceWith(Object.assign(document.createElement('span'), { className: 'small muted', textContent: 'Thanked ✓' }));
  toast('Thank-you note sent');
});

document.getElementById('copy-btn').addEventListener('click', () => shareLink(shareUrl, 'Our gift list on tamo'));
document.getElementById('withdraw-btn').addEventListener('click', () => toast('Withdrawals will be added with payments'));
