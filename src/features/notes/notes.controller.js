import Note from '../../models/Note.js';
import { HttpError, route } from '../../utils/http.js';
import { bus } from '../../events/activityBus.js';

// "work, ideas" or ["work","ideas"] -> ['work','ideas'] (lowercase, unique, max 5)
const toTags = (v) => {
  const list = Array.isArray(v) ? v : String(v || '').split(',');
  return [...new Set(list.map((t) => String(t).trim().toLowerCase()).filter(Boolean))].slice(0, 5);
};

// Finds a note and checks it belongs to the caller (admins may pass allowAdmin for deletes)
async function ownedNote(req, allowAdmin = false) {
  const note = await Note.findById(req.params.id);
  if (!note) throw new HttpError(404, 'Note not found');
  const mine = String(note.owner) === req.user.id;
  if (!mine && !(allowAdmin && req.user.role === 'admin')) throw new HttpError(403, 'You can only access your own notes');
  return note;
}

export const createNote = route(async (req, res) => {
  const { title, content, tags } = req.body;
  if (!title || !content) throw new HttpError(400, 'title and content are required');
  const note = await Note.create({ title, content, tags: toTags(tags), owner: req.user.id });
  bus.emit('note.created', { user: req.user, note });
  res.status(201).json(note);
});

// GET /api/notes?q=text&tag=work  (only the caller's notes, pinned first)
export const listNotes = route(async (req, res) => {
  const filter = { owner: req.user.id };
  if (req.query.q) {
    const safe = String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ title: new RegExp(safe, 'i') }, { content: new RegExp(safe, 'i') }];
  }
  if (req.query.tag) filter.tags = String(req.query.tag).toLowerCase();
  res.json(await Note.find(filter).sort({ pinned: -1, createdAt: 1 }));
});

export const getNote = route(async (req, res) => res.json(await ownedNote(req)));

export const updateNote = route(async (req, res) => {
  const note = await ownedNote(req);
  const { title, content, tags } = req.body;
  if (title !== undefined) note.title = title;
  if (content !== undefined) note.content = content;
  if (tags !== undefined) note.tags = toTags(tags);
  await note.save();
  res.json(note);
});

export const togglePin = route(async (req, res) => {
  const note = await ownedNote(req);
  note.pinned = !note.pinned;
  await note.save();
  res.json(note);
});

export const deleteNote = route(async (req, res) => {
  const note = await ownedNote(req, true);
  await note.deleteOne();
  bus.emit('note.deleted', { user: req.user, note });
  res.json({ message: 'Note deleted' });
});
