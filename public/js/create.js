/* Create-a-list page. Keeps the draft in memory, then saves it to the
   database (the create_list function) when the celebrant taps "Save and get my link". */

const STARTERS = {
  wedding: {
    who: 'Your names', placeholder: 'e.g. Aline & Eric',
    gifts: [
      { kind: 'fund', name: 'Honeymoon fund', amount: 2000000 },
      { kind: 'item', name: 'Dinner set, 24 pieces', amount: 85000 },
      { kind: 'wish', name: 'Help us plant our first garden' },
    ],
  },
  birthday: {
    who: 'Whose birthday?', placeholder: 'e.g. Keza',
    gifts: [
      { kind: 'item', name: 'Wireless headphones', amount: 120000 },
      { kind: 'fund', name: 'Weekend trip to Lake Kivu', amount: 300000 },
      { kind: 'wish', name: 'A handwritten letter' },
    ],
  },
};

const KIND = {
  item: { tag: 'Item', tone: 'tone-pink', title: 'Add an item from a shop', amountLabel: 'Price (RWF)' },
  fund: { tag: 'Fund', tone: 'tone-green', title: 'Add a cash fund', amountLabel: 'Goal (RWF)' },
  wish: { tag: 'Wish', tone: 'tone-gold', title: 'Add a wish', amountLabel: null },
};

let type = param('type') === 'birthday' ? 'birthday' : 'wedding';
let gifts = STARTERS[type].gifts.map((g) => ({ ...g }));
let adding = null;

function meta(g) {
  if (g.kind === 'item') return `${rwf(g.amount)} · delivered`;
  if (g.kind === 'fund') return `Cash · goal ${rwf(g.amount)}`;
  return 'Wish · free';
}

function renderGifts() {
  const box = document.getElementById('my-gifts');
  if (!gifts.length) {
    box.innerHTML = '<p class="small muted" style="padding: 14px 0;">No gifts yet. Add one above.</p>';
    return;
  }
  box.innerHTML = gifts.map((g, i) => `
    <div class="list-row">
      <span class="tag ${KIND[g.kind].tone}">${KIND[g.kind].tag}</span>
      <div style="flex: 1; min-width: 0;">
        <div style="font-size: 14px; font-weight: 600;">${esc(g.name)}</div>
        <div class="small muted" style="font-size: 12px;">${meta(g)}</div>
      </div>
      <button type="button" class="icon-btn" data-remove="${i}" aria-label="Remove ${esc(g.name)}">${icon('close', 18)}</button>
    </div>`).join('');
}

function setType(next) {
  const changed = next !== type;
  type = next;
  document.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.type === type));
  document.getElementById('who-label').textContent = STARTERS[type].who;
  document.getElementById('who').placeholder = STARTERS[type].placeholder;
  if (changed) {
    gifts = STARTERS[type].gifts.map((g) => ({ ...g }));
    renderGifts();
  }
}

function openPanel(kind) {
  adding = kind;
  const panel = document.getElementById('add-panel');
  panel.hidden = false;
  document.getElementById('add-panel-title').textContent = KIND[kind].title;
  document.getElementById('new-amount-field').hidden = !KIND[kind].amountLabel;
  if (KIND[kind].amountLabel) document.getElementById('new-amount-label').textContent = KIND[kind].amountLabel;
  document.getElementById('new-name').value = '';
  document.getElementById('new-amount').value = '';
  document.getElementById('new-name').focus();
}

function closePanel() {
  adding = null;
  document.getElementById('add-panel').hidden = true;
}

document.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => setType(b.dataset.type)));
document.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => openPanel(b.dataset.add)));
document.getElementById('add-cancel').addEventListener('click', closePanel);

document.getElementById('add-confirm').addEventListener('click', () => {
  const name = document.getElementById('new-name').value.trim();
  const amount = Number(document.getElementById('new-amount').value.replace(/\D/g, ''));
  if (!name) return toast('Give it a name first');
  if (KIND[adding].amountLabel && !amount) return toast('Add an amount');
  gifts.push({ kind: adding, name, amount: amount || undefined });
  renderGifts();
  closePanel();
  toast('Added to your list');
});

document.getElementById('my-gifts').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-remove]');
  if (!btn) return;
  gifts.splice(Number(btn.dataset.remove), 1);
  renderGifts();
});

document.getElementById('photo').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) document.getElementById('photo-label').textContent = `Photo added: ${file.name}`;
});

document.getElementById('create-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const error = document.getElementById('form-error');
  const show = (msg) => { error.textContent = msg; error.hidden = false; };
  const who = document.getElementById('who').value.trim();
  const date = document.getElementById('date').value;

  if (!who) return show(`Please fill in “${STARTERS[type].who}”.`);
  if (!date) return show('Please choose the date of your celebration.');
  if (!gifts.length) return show('Add at least one gift to your list.');
  error.hidden = true;

  const button = document.querySelector('button[form="create-form"]');
  button.disabled = true;
  button.textContent = 'Saving…';
  try {
    // create_list saves the list and its gifts together, and returns the new link.
    await backend.createList({
      type,
      names: who,
      date,
      city: document.getElementById('city').value.trim(),
      address: document.getElementById('address').value.trim(),
      gifts,
    });
    // replace() swaps this page for the dashboard in the browser history,
    // so pressing Back doesn't return to an empty form.
    window.location.replace('dashboard.html?new=1');
  } catch (err) {
    if (err.status === 401) {
      window.location.href = `login.html?next=${encodeURIComponent('create.html?type=' + type)}`;
      return;
    }
    show(err.message);
    button.disabled = false;
    button.textContent = 'Save and get my link';
  }
});

// You need an account to make a list. Not logged in? Go to sign-up first.
backend.currentUser().then(async (user) => {
  if (!user) {
    window.location.replace(`login.html?next=${encodeURIComponent('create.html?type=' + type)}`);
    return;
  }
  // Already have a list? Say so, instead of showing an empty form.
  const { list } = await backend.dashboard();
  if (list && param('another') !== '1') {
    document.querySelector('main').innerHTML = `
      <div class="stack" style="align-items: center; text-align: center; gap: 14px; padding: 60px 0;">
        <h1 style="font-size: 28px;">You already have a list</h1>
        <p class="muted">${esc(list.names)} · ${niceDate(list.date)}</p>
        <a class="btn btn-primary" href="dashboard.html">Go to my list</a>
        <a class="btn btn-soft" href="create.html?type=${type}&another=1">Make another list</a>
      </div>`;
    document.querySelector('.sticky-footer').hidden = true;
  }
}).catch(() => {});

setType(type);
renderGifts();
