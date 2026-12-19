const buckets = new Map();
const WINDOW_MS = 60000;
const MAX_REQUESTS = 60;
const MAX_BUCKETS = 10000;

const cleanup = setInterval(() => {
  const now = Date.now();

  for (const [key, bucket] of buckets) {
    if (bucket.expires <= now) {
      buckets.delete(key);
    }
  }
}, WINDOW_MS);

cleanup.unref();

export function rateLimit(req, res, next) {
  const key = req.ip;
  const now = Date.now();

  let bucket = buckets.get(key);

  if (!bucket || bucket.expires <= now) {
    if (!bucket && buckets.size >= MAX_BUCKETS) {
      return res.status(429).json({
        error: "Too many requests"
      });
    }

    bucket = {
      count: 0,
      expires: now + WINDOW_MS
    };

    buckets.set(key, bucket);
  }

  bucket.count++;

  if (bucket.count > MAX_REQUESTS) {
    res.set(
      "Retry-After",
      String(Math.ceil((bucket.expires - now) / 1000))
    );

    return res.status(429).json({
      error: "Rate limit exceeded"
    });
  }

  next();
}
