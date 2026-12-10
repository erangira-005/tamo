/* tamo — sample data.
   Until there is a backend, every list lives here. Each gift has a type:
   - "item": a product that is bought and delivered (price)
   - "group": a big item several guests chip in to (price, raised, givers)
   - "fund": a cash fund (goal, raised, givers)
   - "wish": a favour or experience (free)
   A gift with "givenBy" is already taken. */

const LISTS = {
  'aline-eric': {
    id: 'aline-eric',
    type: 'wedding',
    names: 'Aline & Eric',
    date: '2027-03-20',
    city: 'Kigali',
    verified: true,
    note: 'Your presence is the best gift. If you’d like to give more, here are a few things for our new home together.',
    gifts: [
      { id: 'honeymoon', kind: 'fund', name: 'Honeymoon fund', icon: 'plane', goal: 2000000, raised: 1240000, givers: 18, featured: true },
      { id: 'fridge', kind: 'group', name: 'Double-door fridge', icon: 'fridge', tone: 'blue', price: 650000, raised: 292500, givers: 6 },
      { id: 'dinner-set', kind: 'item', name: 'Dinner set, 24 pieces', icon: 'plate', tone: 'pink', price: 85000 },
      { id: 'blender', kind: 'item', name: 'Blender', icon: 'blender', tone: 'gold', price: 60000 },
      { id: 'bedding', kind: 'item', name: 'Bedding set, king size', icon: 'bed', price: 120000, givenBy: 'Grace' },
      { id: 'garden', kind: 'wish', name: 'Help us plant our first garden', icon: 'leaf', tone: 'green', detail: 'A Saturday morning, some seedlings and good company.' },
    ],
  },

  'keza-25': {
    id: 'keza-25',
    type: 'birthday',
    names: 'Keza',
    headline: 'Keza turns 25!',
    date: '2027-01-14',
    city: 'Kigali',
    note: 'A few things I’d love this year. Thank you for celebrating with me!',
    gifts: [
      { id: 'headphones', kind: 'item', name: 'Wireless headphones', icon: 'headphones', tone: 'blue', price: 120000 },
      { id: 'kivu', kind: 'fund', name: 'Weekend trip to Lake Kivu', icon: 'lake', tone: 'green', goal: 300000, raised: 114000, givers: 9 },
      { id: 'cookbook', kind: 'item', name: 'A good cookbook', icon: 'book', tone: 'pink', price: 25000 },
      { id: 'letter', kind: 'wish', name: 'A handwritten letter from you', icon: 'letter', tone: 'gold', detail: 'Wish · free' },
      { id: 'tickets', kind: 'item', name: 'Two concert tickets', icon: 'ticket', price: 40000, givenBy: 'a friend' },
    ],
  },
};

/** Recent gifts shown on the celebrant dashboard. */
const RECENT_GIFTS = [
  { initials: 'G', tone: 'green', who: 'Grace', what: 'gave the bedding set', status: 'Delivered · 2 Dec', statusTone: 'green' },
  { initials: 'JP', tone: 'pink', who: 'Jean-Paul', what: 'chipped in to the fridge', status: 'Amount hidden · “A lifetime of full fridges…”' },
  { initials: 'D', tone: 'gold', who: 'Diane', what: 'gave the blender', status: 'On its way · arrives Monday', statusTone: 'gold' },
  { initials: 'K', tone: 'blue', who: 'Kevin', what: 'sent 50,000 RWF', status: 'Honeymoon fund · thanked', thanked: true },
];

function getList(id) {
  return LISTS[id] || LISTS['aline-eric'];
}

function getGift(list, giftId) {
  return list.gifts.find((g) => g.id === giftId) || list.gifts[0];
}

/** How much is still needed for a fund or group gift. */
function remaining(gift) {
  const target = gift.goal ?? gift.price;
  return Math.max(0, target - (gift.raised || 0));
}
