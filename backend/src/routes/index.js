import { Router } from 'express';
import healthRoutes from './health.routes.js';

const router = Router();

router.use(healthRoutes);
// later phases: '/api/auth', '/api/documents', '/api/chat', ...

export default router;