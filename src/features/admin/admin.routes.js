import { Router } from 'express';
import { listUsers, setRole, removeUser, allNotes, activityFeed } from './admin.controller.js';
import { authenticate, allowRoles } from '../../auth/middleware.js';

const router = Router();
router.use(authenticate, allowRoles('admin')); // RBAC gate for the whole admin area

router.get('/users', listUsers);
router.patch('/users/:id/role', setRole);
router.delete('/users/:id', removeUser);
router.get('/notes', allNotes);
router.get('/activity', activityFeed);
export default router;
