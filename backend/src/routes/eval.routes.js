import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { latestEval } from '../controllers/eval.controller.js';

const router = Router();
router.get('/latest', requireAuth, latestEval);

export default router;