import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './features/auth/auth.routes.js';
import noteRoutes from './features/notes/notes.routes.js';
import adminRoutes from './features/admin/admin.routes.js';
import { notFound, errorHandler } from './utils/http.js';
import './events/activityBus.js';
import './auth/loginGuard.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(express.json());
app.use(express.static(path.join(here, '..', 'public')));

app.use('/api/auth', authRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', notFound);
app.use(errorHandler);

export default app;
