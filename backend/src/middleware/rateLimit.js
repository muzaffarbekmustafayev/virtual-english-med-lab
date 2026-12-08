/**
 * Yengil, bog'liqliksiz (zero-dependency) xotira ichidagi rate limiter.
 * Production muhitida brute-force hujumlar va AI kvotasini suiiste'mol qilishdan himoya qiladi.
 */
function createRateLimiter({ windowMs = 60_000, max = 100, message = 'So\'rovlar soni juda ko\'p. Biroz kutib qayta urinib ko\'ring.', keyGenerator } = {}) {
  const hits = new Map();

  // Xotira oqishini oldini olish uchun eski yozuvlarni davriy tozalash
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (now >= entry.resetAt) hits.delete(key);
    }
  }, Math.max(windowMs, 30_000));
  if (typeof timer.unref === 'function') timer.unref();

  return (req, res, next) => {
    const now = Date.now();
    const key = keyGenerator ? keyGenerator(req) : (req.ip || req.socket?.remoteAddress || 'unknown');
    let entry = hits.get(key);

    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(retryAfterSec));

    if (entry.count > max) {
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({ error: message });
    }

    next();
  };
}

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Kirish urinishlari juda ko\'p. 15 daqiqadan so\'ng qayta urinib ko\'ring.',
});

const aiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: 'AI so\'rovlari limiti oshdi. Birozdan so\'ng davom eting.',
  keyGenerator: (req) => `${req.user?.id || req.ip}`,
});

const apiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 300,
});

module.exports = { createRateLimiter, authLimiter, aiLimiter, apiLimiter };
