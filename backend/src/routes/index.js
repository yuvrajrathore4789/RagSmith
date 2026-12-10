import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import documentRoutes from './document.routes.js';
import chatRoutes from './chat.routes.js';
import logRoutes from './log.routes.js';
import evalRoutes from './eval.routes.js';

const router = Router();

router.use(healthRoutes);
router.use('/api/auth', authRoutes);
router.use('/api/documents', documentRoutes);
router.use('/api/chat', chatRoutes);
router.use('/api/logs', logRoutes);
router.use('/api/eval', evalRoutes);

export default router;