// api/proxy-check.js
// Vercel serverless — validates a user has bought ProxyX firmware (credits deducted in-game)
// then returns proxy connection details for their session.
// The proxy pool is defined in PROXY_POOL env var as JSON array.

const PROXY_POOL = process.env.PROXY_POOL
  ? JSON.parse(process.env.PROXY_POOL)
  : [
      // default slot — replace with real proxies in Vercel env vars
      { host: 'geo.iproyal.com', port: 11227, type: 'http' }
    ];

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { username, firmware } = req.body || {};
  if (!username) return res.status(400).json({ error: 'username required' });

  // firmware must include proxyx — verified client-side via credits, double-checked here
  if (!Array.isArray(firmware) || !firmware.includes('proxyx')) {
    return res.status(403).json({ error: 'ProxyX firmware not installed. Buy it in Terminal > Shop.' });
  }

  // pick a proxy slot — round-robin by username hash
  const idx = username.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % PROXY_POOL.length;
  const proxy = PROXY_POOL[idx];

  // generate a per-session credential suffix so each user gets a unique session
  const session = 'feltora-' + username + '-' + Date.now();

  return res.status(200).json({
    host: proxy.host,
    port: proxy.port,
    type: proxy.type || 'http',
    session,
    // credentials are stored server-side only — never expose master user:pass to client
    // client uses this token to route through /api/proxy-relay if needed
    token: Buffer.from(username + ':' + session + ':' + Date.now()).toString('base64'),
    note: 'ProxyX active. Your traffic is routed through a residential proxy for this session.'
  });
}
