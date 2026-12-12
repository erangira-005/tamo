/* Checkout page.
   URL: checkout.html?list=aline-eric&gift=2           (a gift on the list)
        checkout.html?list=keza&gift=cash&amount=10000  (plain money gift)
   Loads the list from Supabase (get_list), then sends the gift with the
   give_gift database function. */

let list;
let gift;
let isWedding;
let isItem;
let isCash;
let recipient;
let amount;

function summaryHtml() {
  let detail;
  if (isItem) detail = `${rwf(gift.price)} · Delivered to ${esc(recipient)}`;
  else if (isCash) detail = `Straight to ${esc(list.names)}’s mobile money`;
  else detail = `${gift.kind === 'group' ? 'Group gift' : 'Cash fund'} for ${esc(list.names)}`;

  const progress = (!isItem && !isCash)
    ? `<div class="bar" style="height: 6px;"><span style="width: ${percent(gift.raised, gift.goal ?? gift.price)}%"></span></div>
       <span class="small muted" style="font-size: 12px;">${rwf(gift.remaining)} still needed</span>`
    : '';

  return `
    <div class="thumb tone-${gift.tone || 'pink'}" style="width: 60px; height: 60px;">${icon(gift.icon, 28, 1.6)}</div>
    <div class="stack" style="gap: 5px; flex: 1;">
      <strong style="font-size: 15px;">${esc(gift.name)}</strong>
      <span class="small muted">${detail}</span>
      ${progress}
    </div>`;
}

function method() {
  return document.querySelector('input[name="method"]:checked').value;
}

function currentAmount() {
  if (amount === 'other') return Number(document.getElementById('custom-amount').value.replace(/\D/g, '')) || 0;
  return amount;
}

function update() {
  const m = method();
  const value = currentAmount();
  const isCard = m === 'Card';

  document.querySelectorAll('[data-amount]').forEach((b) => {
    const v = b.dataset.amount === 'other' ? 'other' : Number(b.dataset.amount);
    b.setAttribute('aria-pressed', v === amount);
  });
  document.getElementById('custom-field').hidden = amount !== 'other';

  document.getElementById('account-label').textContent = isCard ? 'Card number' : `${m} number`;
  document.getElementById('account').placeholder = isCard ? '1234 5678 9012 3456' : '07X XXX XXXX';
  document.getElementById('account').inputMode = isCard ? 'numeric' : 'tel';

  const giftText = value ? rwf(value) : 'Your amount';
  document.getElementById('sum-gift').textContent = giftText;
  document.getElementById('sum-total').textContent = `${giftText} + fee`;
  const verb = testMode() ? 'Send test gift of' : 'Pay';
  document.getElementById('pay-btn').textContent = value ? `${verb} ${rwf(value)}` : `Pay with ${m}`;
  document.getElementById('pay-note').textContent = testMode()
    ? 'Test mode: nothing will be charged.'
    : isCard
      ? 'Your card details are encrypted and never shared.'
      : 'You’ll get a prompt on your phone to confirm with your PIN.';
}

function showError(text) {
  const el = document.getElementById('form-error');
  el.textContent = text;
  el.hidden = !text;
}

async function submit(e) {
  e.preventDefault();
  const value = currentAmount();
  const name = document.getElementById('name').value.trim();
  const account = document.getElementById('account').value.replace(/\s/g, '');

  // Quick checks here for fast feedback. The server checks everything again.
  if (!isItem && (!value || value < 500)) return showError('Please enter an amount of at least 500 RWF.');
  if (!name) return showError('Please add your name so they know who it’s from.');
  if (account.length < 9) return showError(`Please enter a valid ${method() === 'Card' ? 'card' : 'phone'} number.`);
  showError('');

  const button = document.getElementById('pay-btn');
  button.disabled = true;
  button.textContent = 'Processing…';
  try {
    const result = await backend.giveGift({
      slug: list.slug,
      giftId: isCash ? null : gift.id,
      amount: isItem ? null : value,
      name,
      message: document.getElementById('message').value.trim(),
      hideAmount: document.getElementById('hide-amount').checked,
      method: method(),
      account,
    });
    sessionStorage.setItem('tamo:lastGift', JSON.stringify({ ...result, giftName: gift.name, giverName: name }));
    window.location.href = 'success.html';
  } catch (err) {
    showError(err.message);
    button.disabled = false;
    update();
  }
}

async function load() {
  const main = document.querySelector('main');
  const slug = param('list');
  try {
    list = await backend.getList(slug || '');
  } catch (err) {
    return pageMessage(main, 'We couldn’t find that list', err.message);
  }

  isWedding = list.type === 'wedding';
  recipient = isWedding ? 'the couple' : list.names;
  isCash = param('gift') === 'cash';
  gift = isCash
    ? { id: 'cash', kind: 'fund', name: 'Money gift', icon: 'money', tone: 'green' }
    : list.gifts.find((g) => String(g.id) === param('gift'));

  if (!gift || gift.kind === 'wish') {
    return pageMessage(main, 'Gift not found', 'This gift isn’t on the list any more.', `<a class="btn btn-primary" href="registry.html?list=${list.slug}">Back to the list</a>`);
  }
  if (gift.takenBy) {
    return pageMessage(main, 'Already gifted', 'Someone got there first! Pick another gift from the list.', `<a class="btn btn-primary" href="registry.html?list=${list.slug}">Back to the list</a>`);
  }

  isItem = gift.kind === 'item';
  // A fixed-price item has a set amount; funds and group gifts let the guest choose.
  amount = isItem ? gift.price : Number(param('amount')) || 25000;

  document.getElementById('test-banner').hidden = !testMode();
  document.getElementById('back-link').href = `registry.html?list=${list.slug}`;
  document.getElementById('message-label').textContent = `Message to ${recipient}`;
  document.getElementById('hide-label').textContent = `Hide my amount from ${recipient}`;
  document.getElementById('gift-summary').innerHTML = summaryHtml();
  if (isItem) document.getElementById('amount-field').hidden = true;

  // If the amount came from the link and isn't one of the buttons, show it as "Other".
  if (!isItem && ![10000, 25000, 50000].includes(amount)) {
    document.getElementById('custom-amount').value = amount;
    amount = 'other';
  }

  document.querySelectorAll('[data-amount]').forEach((b) => b.addEventListener('click', () => {
    amount = b.dataset.amount === 'other' ? 'other' : Number(b.dataset.amount);
    update();
    if (amount === 'other') document.getElementById('custom-amount').focus();
  }));
  document.querySelectorAll('input[name="method"]').forEach((r) => r.addEventListener('change', update));
  document.getElementById('custom-amount').addEventListener('input', update);
  document.getElementById('checkout-form').addEventListener('submit', submit);
  update();
}

load();
