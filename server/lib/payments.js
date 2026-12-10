/* Payments — a stand-in for now.

   Every payment "succeeds" straight away so the rest of the app can be built
   and tested. To take real money, replace charge() with a call to a payment
   provider that supports MTN MoMo, Airtel Money and cards (for example
   Flutterwave, or MTN's MoMo API). Real mobile money works in two steps:
     1. charge() asks the provider to send a PIN prompt to the guest's phone
        and returns status "pending".
     2. The provider later calls our server back (a "webhook") to say the
        payment was "paid" or "failed", and we update the contribution.
   The contributions table already has a status column ready for that. */

const crypto = require('crypto');

const METHODS = ['MTN MoMo', 'Airtel Money', 'Card'];

function newReference() {
  return 'TM-' + crypto.randomBytes(4).toString('hex').toUpperCase();
}

/**
 * @param {{ method: string, account: string, amount: number }} payment
 * @returns {{ status: 'paid'|'pending'|'failed', reference: string }}
 */
function charge({ method, account, amount }) {
  // Simulated: a test number ending in 0000 fails, so the error path can be tried.
  if (String(account).replace(/\D/g, '').endsWith('0000')) {
    return { status: 'failed', reference: newReference() };
  }
  return { status: 'paid', reference: newReference() };
}

/** Basic check of the phone or card number shape (not a real verification). */
function validAccount(method, account) {
  const digits = String(account || '').replace(/\D/g, '');
  if (method === 'Card') return digits.length >= 12 && digits.length <= 19;
  return digits.length >= 9 && digits.length <= 12;
}

module.exports = { METHODS, charge, validAccount, newReference };
