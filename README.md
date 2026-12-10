# tamo

Gift lists for weddings and birthdays. A celebrant makes one list and shares a link; guests can **order an item** (delivered to the celebrant's door), **chip in money** to a fund, or **grant a wish**, and pay with MTN MoMo, Airtel Money or card.

This is the first version: the front end of every screen, built with plain HTML, CSS and JavaScript, with sample data. There is no backend, real payment or login yet.

## Pages

| Page | File | What it does |
| --- | --- | --- |
| Home | `index.html` | Explains tamo and leads to creating a list |
| Create your list | `create.html` | Pick wedding or birthday, add details and gifts |
| Registry (guest view) | `registry.html?list=aline-eric` | Sample wedding registry with filters |
| Wishlist (guest view) | `registry.html?list=keza-25` | Sample birthday wishlist with a money gift |
| Checkout | `checkout.html?list=…&gift=…` | Choose an amount and payment method |
| Gift sent | `success.html` | Confirmation after paying |
| Dashboard | `dashboard.html` | What the celebrant sees: money raised, sharing, recent gifts |

## Run it

No build step. Either open `index.html` in a browser, or serve the folder so links behave like a real site:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

To publish it for free, turn on **GitHub Pages** (Settings → Pages → Deploy from branch → `main` / root).

## Project structure

```
index.html  create.html  registry.html  checkout.html  success.html  dashboard.html
css/styles.css   design tokens (colors, type, spacing) and all components
js/app.js        shared helpers: icons, money formatting, toasts, sharing
js/data.js       sample lists and gifts — edit this to change the content
js/registry.js   renders a wedding or birthday list
js/checkout.js   amount, payment method and validation
js/create.js     list builder
js/dashboard.js  celebrant dashboard
```

## Design

- Colors: raspberry `#C2255C` (main action), plum `#2B1A33` (text, dark cards), marigold `#FFD27A` (highlights).
- Type: Bricolage Grotesque for headings, Inter for text (Google Fonts).
- Mobile-first: most guests open the link from WhatsApp on a phone. Every tap target is at least 44px.
- One main (raspberry) button per screen.

## Next steps

- [ ] Backend and database to save lists and gifts (each list gets a real link)
- [ ] Accounts for celebrants
- [ ] Mobile money and card payments through a payment provider
- [ ] Shop partners and delivery
- [ ] Thank-you notes by SMS or WhatsApp
- [ ] Empty states and payment-failed screens
- [ ] Set the service fee (shown as `[YOUR FEE]` for now)
