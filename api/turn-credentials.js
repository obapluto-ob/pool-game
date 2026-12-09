const requestTimesByIp = new Map();
let cachedCredentials = null;
let cachedAt = 0;

const CACHE_MS = 5 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = 40;

function requestIp(req) {
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string') return realIp;
  const forwarded = req.headers['x-forwarded-for'];
  return typeof forwarded === 'string' ? forwarded.split(',').pop().trim() : 'unknown';
}

function originMatchesRequest(req) {
  const host = req.headers.host;
  if (typeof host !== 'string' || !host) return false;
  const forwardedProto = req.headers['x-forwarded-proto'];
  const protocol = typeof forwardedProto === 'string'
    ? forwardedProto.split(',')[0].trim()
    : host.startsWith('localhost:') || host.startsWith('127.0.0.1:') ? 'http' : 'https';
  return req.headers.origin === `${protocol}://${host}`;
}

function withinRateLimit(ip, now) {
  const recent = (requestTimesByIp.get(ip) || []).filter((timestamp) => now - timestamp < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) return false;
  recent.push(now);
  requestTimesByIp.set(ip, recent);
  if (requestTimesByIp.size > 2000) {
    for (const [key, timestamps] of requestTimesByIp) {
      if (!timestamps.some((timestamp) => now - timestamp < RATE_WINDOW_MS)) requestTimesByIp.delete(key);
    }
  }
  return true;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  if (!originMatchesRequest(req)) return res.status(403).json({ error: 'Request origin is not allowed.' });

  const now = Date.now();
  if (!withinRateLimit(requestIp(req), now)) {
    return res.status(429).json({ error: 'Too many connection setup requests. Try again shortly.' });
  }
  if (cachedCredentials && now - cachedAt < CACHE_MS) {
    return res.status(200).json(cachedCredentials);
  }

  const apiKey = process.env.METERED_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'TURN credentials are not configured.' });
  }

  try {
    const response = await fetch(
      `https://poolgameapp.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(apiKey)}`
    );
    if (!response.ok) throw new Error(`Metered returned HTTP ${response.status}.`);
    const credentials = await response.json();
    if (!Array.isArray(credentials) || credentials.length === 0) {
      throw new Error('Metered returned no ICE server credentials.');
    }
    cachedCredentials = credentials;
    cachedAt = now;
    return res.status(200).json(credentials);
  } catch (error) {
    console.error('TURN credentials could not be retrieved:', error);
    return res.status(502).json({ error: 'TURN credentials are temporarily unavailable.' });
  }
};
