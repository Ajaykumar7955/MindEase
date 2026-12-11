const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { env } = require('../config/env');
const AppError = require('./AppError');

const ACCESS_COOKIE_NAME = 'mindease_access_token';
const REFRESH_COOKIE_NAME = 'mindease_refresh_token';

function signAccessToken(payload) {
  if (!env.jwtAccessSecret) {
    throw new AppError('JWT_ACCESS_SECRET is not configured', 500, 'CONFIG_ERROR');
  }
  return jwt.sign(
    { sub: payload.userId, email: payload.email, type: 'access' },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

function signRefreshToken(payload) {
  if (!env.jwtRefreshSecret) {
    throw new AppError('JWT_REFRESH_SECRET is not configured', 500, 'CONFIG_ERROR');
  }
  const jti = crypto.randomUUID();
  return {
    token: jwt.sign(
      { sub: payload.userId, email: payload.email, type: 'refresh', jti },
      env.jwtRefreshSecret,
      { expiresIn: env.jwtRefreshExpiresIn }
    ),
    jti,
  };
}

function verifyAccessToken(token) {
  if (!env.jwtAccessSecret) {
    throw new AppError('JWT_ACCESS_SECRET is not configured', 500, 'CONFIG_ERROR');
  }
  const decoded = jwt.verify(token, env.jwtAccessSecret);
  if (decoded.type !== 'access') {
    throw new AppError('Invalid token type', 401, 'INVALID_TOKEN');
  }
  return decoded;
}

function verifyRefreshToken(token) {
  if (!env.jwtRefreshSecret) {
    throw new AppError('JWT_REFRESH_SECRET is not configured', 500, 'CONFIG_ERROR');
  }
  const decoded = jwt.verify(token, env.jwtRefreshSecret);
  if (decoded.type !== 'refresh') {
    throw new AppError('Invalid token type', 401, 'INVALID_TOKEN');
  }
  return decoded;
}

function getCookieOptions(maxAgeMs) {
  const isProd = env.nodeEnv === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: maxAgeMs,
  };
}

function setAuthCookies(res, accessToken, refreshToken) {
  res.cookie(ACCESS_COOKIE_NAME, accessToken, getCookieOptions(15 * 60 * 1000));
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getCookieOptions(7 * 24 * 60 * 60 * 1000));
}

function clearAuthCookies(res) {
  const isProd = env.nodeEnv === 'production';
  const base = {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  };
  res.clearCookie(ACCESS_COOKIE_NAME, base);
  res.clearCookie(REFRESH_COOKIE_NAME, base);
}

module.exports = {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  setAuthCookies,
  clearAuthCookies,
};

