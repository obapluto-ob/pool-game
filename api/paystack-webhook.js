// Vercel Serverless Function — /api/paystack-webhook
// Receives Paystack webhook events, verifies signature, logs to Firebase
// Secret key lives ONLY here in env vars — never in frontend code

const crypto = require('crypto');
const { cert, getApps, initializeApp } = require('firebase-admin/app');
const { getDatabase } = require('firebase-admin/database');
const { creditWalletTopUp } = require('./wallet');

const DATABASE_URL = process.env.FIREBASE_DATABASE_URL || 'https://feltora-spots-default-rtdb.firebaseio.com';

function getServices() {
  const json = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!json) throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not configured.');
  const app = getApps().find((item) => item.name === 'feltora-paystack-webhook') || initializeApp({
    credential: cert(JSON.parse(json)),
    databaseURL: DATABASE_URL
  }, 'feltora-paystack-webhook');
  return { database: getDatabase(app) };
}

function parseBody(body) {
  if (typeof body === 'string') {
    try { return JSON.parse(body); } catch { throw new Error('Invalid Paystack event body.'); }
  }
  return body && typeof body === 'object' ? body : {};
}

// Send email notification via a simple fetch to a free email API
// Uses EmailJS REST API — set EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY in Vercel
async function sendEmailNotification(event, data) {
  const serviceId  = process.env.EMAILJS_SERVICE_ID;
  const templateId = process.env.EMAILJS_TEMPLATE_ID;
  const publicKey  = process.env.EMAILJS_PUBLIC_KEY;
  if (!serviceId || !templateId || !publicKey) return; // skip if not configured

  await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id:  serviceId,
      template_id: templateId,
      user_id:     publicKey,
      template_params: {
        event:     event,
        amount:    data.amount ? (data.amount / 100).toLocaleString() : '—',
        currency:  data.currency || 'KES',
        email:     data.customer ? data.customer.email : '—',
        reference: data.reference || '—',
        time:      new Date().toISOString()
      }
    })
  }).catch(function() {}); // never crash the webhook on email failure
}

module.exports = async function handler(req, res) {
  // Only accept POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // ── 1. Verify Paystack signature ─────────────────────────────────
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) {
    console.error('PAYSTACK_SECRET_KEY is not configured; refusing unverified webhook.');
    return res.status(503).json({ error: 'Payment webhook is not configured.' });
  }
  const rawBody = req.rawBody || Buffer.from(
    typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {})
  );
  const hash = crypto.createHmac('sha512', secret).update(rawBody).digest('hex');
  const signature = req.headers['x-paystack-signature'];
  const expected = Buffer.from(hash, 'hex');
  const received = typeof signature === 'string' && /^[a-f0-9]{128}$/i.test(signature)
    ? Buffer.from(signature, 'hex') : Buffer.alloc(0);
  if (received.length !== expected.length || !crypto.timingSafeEqual(expected, received)) {
    console.error('Invalid Paystack signature — possible spoofed request');
    return res.status(401).json({ error: 'Invalid signature' });
  }

  // ── 2. Parse event ───────────────────────────────────────────────
  let event;
  try {
    event = parseBody(req.body);
    const data = event.data || {};
    const eventType = event.event;
    console.log('Paystack webhook received:', eventType, data.reference || '');
    const { database } = getServices();

    if (eventType === 'charge.success' && data.status === 'success') {
      const reference = typeof data.reference === 'string' ? data.reference : '';
      if (!reference || !/^[A-Za-z0-9_-]{1,128}$/.test(reference)) {
        return res.status(400).json({ error: 'Invalid payment reference.' });
      }
      if (data.metadata && data.metadata.paymentKind === 'wallet_topup') {
        const intentRef = database.ref('/walletPaymentIntents/' + reference);
        const intent = (await intentRef.once('value')).val();
        if (!intent) {
          console.error('Signed wallet payment has no matching top-up intent:', reference);
          await database.ref('/walletPaymentEvents/' + reference).set({
            reference,
            status: 'unmatched',
            ts: Date.now()
          });
          return res.status(200).json({ received: true, walletTopUp: false });
        }
        await creditWalletTopUp(database, intent.uid, intent, data);
        await database.ref('/walletPaymentEvents/' + reference).set({
          reference,
          amount: Number(data.amount) || 0,
          currency: data.currency || '',
          status: 'credited',
          paidAt: data.paid_at || new Date().toISOString(),
          ts: Date.now()
        });
        await sendEmailNotification('charge.success', data);
        return res.status(200).json({ received: true, walletTopUp: true });
      }
      return res.status(200).json({ received: true, ignored: true });
    } else if (eventType === 'transfer.success') {
      await database.ref('/payouts').push({
        reference: data.reference,
        amount: data.amount,
        currency: data.currency,
        status: data.status,
        ts: Date.now()
      });
      await sendEmailNotification('transfer.success', data);
    } else if (eventType === 'charge.failed') {
      await database.ref('/failed-charges').push({
        reference: data.reference,
        amount: data.amount,
        email: data.customer ? data.customer.email : 'unknown',
        reason: data.gateway_response || 'unknown',
        ts: Date.now()
      });
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error('Paystack webhook processing failed:', error);
    return res.status(500).json({ error: 'Webhook processing failed.' });
  }
};
