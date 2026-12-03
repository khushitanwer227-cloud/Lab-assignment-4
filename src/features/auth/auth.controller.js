import bcrypt from 'bcrypt';
import User from '../../models/User.js';
import config from '../../config/env.js';
import { HttpError, route } from '../../utils/http.js';
import { signToken } from '../../auth/tokens.js';
import { lockSecondsLeft } from '../../auth/loginGuard.js';
import { bus } from '../../events/activityBus.js';

// POST /api/auth/signup
export const signup = route(async (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) throw new HttpError(400, 'username, email and password are required');
  if (String(password).length < 6) throw new HttpError(400, 'Password must be at least 6 characters');

  const exists = await User.findOne({ $or: [{ email: email.toLowerCase() }, { username }] });
  if (exists) throw new HttpError(409, 'Username or email already exists');

  const passwordHash = await bcrypt.hash(password, 10);
  // The very first account becomes admin; everyone after is a member. Role never comes from the request.
  const role = (await User.countDocuments()) === 0 ? 'admin' : 'member';
  const user = await User.create({ username, email, password: passwordHash, role });

  bus.emit('user.signup', user);
  res.status(201).json({ message: 'User registered', id: user._id, username: user.username, email: user.email });
});

// POST /api/auth/login
export const login = route(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new HttpError(400, 'email and password are required');
  const key = email.toLowerCase();

  const wait = lockSecondsLeft(key);
  if (wait) throw new HttpError(429, `Too many failed attempts. Try again in ${wait} seconds`);

  const user = await User.findOne({ email: key });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    bus.emit('auth.failed', { email: key });
    throw new HttpError(401, 'Invalid credentials');
  }

  const token = signToken(user);
  res.cookie('token', token, { httpOnly: true, sameSite: 'strict', secure: config.isProd });
  bus.emit('user.login', user);
  res.json({ message: 'Login successful', token, user: { id: user._id, username: user.username, email: user.email, role: user.role } });
});

export const logout = (req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Logged out' });
};

export const me = (req, res) => res.json({ id: req.user.id, username: req.user.username, role: req.user.role });
