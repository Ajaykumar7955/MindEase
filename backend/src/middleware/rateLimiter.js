const rateLimit = require('express-rate-limit');
const { env } = require('../config/env');

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.nodeEnv === 'production' ? 30 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many authentication attempts. Please wait a few minutes and try again.',
  },
});

const otpRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: env.nodeEnv === 'production' ? 12 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'OTP_RATE_LIMITED',
    message: 'Too many verification code requests. Please wait before trying again.',
  },
});

const apiRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: env.nodeEnv === 'production' ? 180 : 5000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many requests. Please slow down briefly.',
  },
});

module.exports = {
  authRateLimiter,
  otpRateLimiter,
  apiRateLimiter,
};

