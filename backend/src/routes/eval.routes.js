import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { latestRun, startRun } from '../controllers/eval.controller.js';

const router = Router();
router.use(requireAuth);
router.get('/documents/:documentId', latestRun);
router.post('/documents/:documentId/run', startRun);

export default router;
