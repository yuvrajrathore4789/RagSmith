import multer from 'multer';
import path from 'path';
import { env } from '../config/env.js';

const upload = multer({
  storage: multer.memoryStorage(), // no disk writes: hosting disks are ephemeral
  limits: { fileSize: env.maxUploadMb * 1024 * 1024, files: 1 },
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.pdf' && ext !== '.docx') {
      return cb(Object.assign(new Error('Only PDF and DOCX files are allowed'), { status: 400 }));
    }
    cb(null, true);
  },
});

export function uploadSingle(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: `File too large (max ${env.maxUploadMb} MB)` });
    }
    next(err.status ? err : Object.assign(err, { status: 400 }));
  });
}