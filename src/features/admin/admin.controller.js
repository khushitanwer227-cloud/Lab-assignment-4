import User from '../../models/User.js';
import Note from '../../models/Note.js';
import { HttpError, route } from '../../utils/http.js';
import { bus, activity } from '../../events/activityBus.js';

export const listUsers = route(async (req, res) => {
  res.json(await User.find().select('-password').sort({ createdAt: 1 }));
});

// PATCH /api/admin/users/:id/role   { role: "admin" | "member" }
export const setRole = route(async (req, res) => {
  const { role } = req.body;
  if (!['member', 'admin'].includes(role)) throw new HttpError(400, 'role must be "member" or "admin"');
  if (req.params.id === req.user.id) throw new HttpError(400, 'You cannot change your own role');
  const target = await User.findByIdAndUpdate(req.params.id, { role }, { new: true, runValidators: true }).select('-password');
  if (!target) throw new HttpError(404, 'User not found');
  bus.emit('admin.roleChanged', { admin: req.user, target });
  res.json(target);
});

// DELETE /api/admin/users/:id  (also removes that user's notes)
export const removeUser = route(async (req, res) => {
  if (req.params.id === req.user.id) throw new HttpError(400, 'You cannot delete your own account');
  const target = await User.findByIdAndDelete(req.params.id);
  if (!target) throw new HttpError(404, 'User not found');
  await Note.deleteMany({ owner: target._id });
  bus.emit('admin.userDeleted', { admin: req.user, target });
  res.json({ message: `User ${target.username} and their notes were deleted` });
});

export const allNotes = route(async (req, res) => {
  res.json(await Note.find().populate('owner', 'username email').sort({ createdAt: -1 }));
});

export const activityFeed = (req, res) => res.json(activity);
