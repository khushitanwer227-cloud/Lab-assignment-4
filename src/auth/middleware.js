import { HttpError } from '../utils/http.js';
import { tokenFromHeaders, verifyToken } from './tokens.js';

// Who are you? (valid JWT required)
export const authenticate = (req, res, next) => {
  const raw = tokenFromHeaders(req.headers);
  if (!raw) return next(new HttpError(403, 'No token provided'));
  try {
    req.user = verifyToken(raw);
    next();
  } catch {
    next(new HttpError(401, 'Invalid or expired token'));
  }
};

// What may you do? (role check)
export const allowRoles = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : next(new HttpError(403, `Forbidden: ${roles.join('/')} only`));
