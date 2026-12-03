import jwt from 'jsonwebtoken';
import config from '../config/env.js';

export const signToken = (user) =>
  jwt.sign({ id: String(user._id), username: user.username, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });

export const verifyToken = (raw) => jwt.verify(raw, config.jwtSecret); // throws when invalid or expired

const readCookies = (header = '') =>
  Object.fromEntries(
    header.split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
      const i = p.indexOf('=');
      return [p.slice(0, i), decodeURIComponent(p.slice(i + 1))];
    })
  );

// "Authorization: Bearer <jwt>" first, then the "token" cookie
export const tokenFromHeaders = (headers) => {
  const auth = headers.authorization || '';
  return auth.startsWith('Bearer ') ? auth.slice(7) : readCookies(headers.cookie).token || null;
};
