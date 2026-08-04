import jwt from 'jsonwebtoken';
import env from '../config/env.js';

export const signAccessToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role }, env.jwt.secret, {
    expiresIn: env.jwt.expiresIn,
  });

export const signRefreshToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role, typ: 'refresh' }, env.jwt.refreshSecret, {
    expiresIn: env.jwt.refreshExpiresIn,
  });

export const verifyAccessToken = (token) => jwt.verify(token, env.jwt.secret);
export const verifyRefreshToken = (token) => jwt.verify(token, env.jwt.refreshSecret);

export const issueTokens = (user) => ({
  accessToken: signAccessToken(user),
  refreshToken: signRefreshToken(user),
});

export const REFRESH_COOKIE = 'wh_refresh';

export const refreshCookieOptions = () => ({
  httpOnly: true,
  sameSite: env.isProd ? 'none' : 'lax',
  secure: env.isProd,
  path: '/api/auth',
  maxAge: 30 * 24 * 60 * 60 * 1000,
});
