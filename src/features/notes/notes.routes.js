import { Router } from 'express';
import { createNote, listNotes, getNote, updateNote, togglePin, deleteNote } from './notes.controller.js';
import { authenticate } from '../../auth/middleware.js';

const router = Router();
router.use(authenticate); // everything under /api/notes needs a valid token

router.route('/').get(listNotes).post(createNote);
router.route('/:id').get(getNote).put(updateNote).delete(deleteNote);
router.patch('/:id/pin', togglePin);
export default router;
