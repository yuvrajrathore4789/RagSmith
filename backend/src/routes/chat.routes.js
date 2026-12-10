import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { chatLimiter } from '../middlewares/rateLimit.middleware.js';
import { askSchema } from '../validators/chat.validators.js';
import { ask, askStream, listConversations, getMessages, removeConversation } from '../controllers/chat.controller.js';

const router = Router();

router.use(requireAuth);
router.post('/ask', chatLimiter, validate(askSchema), ask);
router.post('/ask/stream', chatLimiter, validate(askSchema), askStream);
router.get('/conversations', listConversations);
router.get('/conversations/:id/messages', getMessages);
router.delete('/conversations/:id', removeConversation);

export default router;