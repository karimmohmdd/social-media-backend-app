import { rateLimit, ipKeyGenerator } from "express-rate-limit";

function getLimiter({
  ttl = 5 * 60,
  limit = 100,
  skipSuccessfulRequests = false,
  skipFailedRequests = false,
  legacyHeaders = false,
}) {
  return rateLimit({
    windowMs: ttl * 1000,
    limit,
    handler: (req, res) => {
      res.status(429).json({ msg: "Too many times, Try again later" });
    },
    keyGenerator: function (req) {
      const ip = ipKeyGenerator(req.ip ?? req.socket.remoteAddress ?? "");
      return `${ip}/${req.path}`;
    },
    legacyHeaders,
    skipSuccessfulRequests,
    skipFailedRequests,
  });
}

export default getLimiter;
