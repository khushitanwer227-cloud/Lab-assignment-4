// Brute-force protection built on events: 5 failed logins for an email = locked for 5 minutes.
import { bus } from '../events/activityBus.js';

const MAX_FAILS = 5;
const LOCK_MS = 5 * 60 * 1000;
const attempts = new Map(); // email -> { fails, lockedUntil }

bus.on('auth.failed', ({ email }) => {
  const a = attempts.get(email) || { fails: 0, lockedUntil: 0 };
  a.fails += 1;
  if (a.fails >= MAX_FAILS) { a.lockedUntil = Date.now() + LOCK_MS; a.fails = 0; }
  attempts.set(email, a);
});
bus.on('user.login', (u) => attempts.delete(u.email));

// returns seconds left on the lock, or 0 when not locked
export function lockSecondsLeft(email) {
  const a = attempts.get(email);
  return a && a.lockedUntil > Date.now() ? Math.ceil((a.lockedUntil - Date.now()) / 1000) : 0;
}
