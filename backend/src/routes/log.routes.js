import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { listLogs, getLog } from '../controllers/log.controller.js';

const router = Router();

router.use(requireAuth);
router.get('/', listLogs);
router.get('/:id', getLog);

export default router;