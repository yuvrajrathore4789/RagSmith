import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { uploadSingle } from '../middlewares/upload.middleware.js';
import {
  uploadDocument,
  listDocuments,
  getDocument,
  deleteDocument,
} from '../controllers/document.controller.js';

const router = Router();

router.use(requireAuth); // every route below needs a logged-in user

router.post('/', uploadSingle, uploadDocument);
router.get('/', listDocuments);
router.get('/:id', getDocument);
router.delete('/:id', deleteDocument);

export default router;