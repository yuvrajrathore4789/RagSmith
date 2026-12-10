import path from 'path';
import mongoose from 'mongoose';
import Document from '../models/document.model.js';
import Chunk from '../models/chunk.model.js';
import EvalRun from '../models/evalRun.model.js';
import { ingestDocument } from '../services/ingestion/ingest.service.js';

const toDto = (d) => ({
  id: d.id,
  name: d.originalName,
  kind: d.kind,
  sizeBytes: d.sizeBytes,
  pageCount: d.pageCount,
  chunkCount: d.chunkCount,
  status: d.status,
  error: d.error,
  progress: d.progress,
  createdAt: d.createdAt,
});

// Trust the file's bytes, not its extension or browser-reported MIME type.
function detectKind(file) {
  const ext = path.extname(file.originalname).toLowerCase();
  const head = file.buffer.subarray(0, 5);
  if (ext === '.pdf' && head.toString('latin1') === '%PDF-') return 'pdf';
  if (ext === '.docx' && head[0] === 0x50 && head[1] === 0x4b) return 'docx';
  return null;
}

const notFound = (res) => res.status(404).json({ error: 'Document not found' });

export async function uploadDocument(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded (form field name must be "file")' });
    const kind = detectKind(req.file);
    if (!kind) return res.status(400).json({ error: 'File content is not a valid PDF or DOCX' });

    const doc = await Document.create({
      userId: req.user.id,
      originalName: req.file.originalname,
      kind,
      sizeBytes: req.file.size,
    });

    // fire and forget: the client polls GET /api/documents/:id for status
    ingestDocument({
      documentId: doc._id,
      userId: req.user.id,
      docName: doc.originalName,
      buffer: req.file.buffer,
      kind,
    }).catch((err) => console.error('[ingest] unhandled error', err));

    res.status(202).json({ document: toDto(doc) });
  } catch (err) {
    next(err);
  }
}

export async function listDocuments(req, res, next) {
  try {
    const docs = await Document.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.json({ documents: docs.map(toDto) });
  } catch (err) {
    next(err);
  }
}

export async function getDocument(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const doc = await Document.findOne({ _id: req.params.id, userId: req.user.id });
    if (!doc) return notFound(res);
    res.json({ document: toDto(doc) });
  } catch (err) {
    next(err);
  }
}

export async function deleteDocument(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const doc = await Document.findOne({ _id: req.params.id, userId: req.user.id });
    if (!doc) return notFound(res);
    if (doc.status === 'processing') {
      return res.status(409).json({ error: 'Document is still processing. Try again when it finishes.' });
    }
    await Chunk.deleteMany({ documentId: doc._id, userId: req.user.id });
    await EvalRun.deleteMany({ documentId: doc._id, userId: req.user.id });
    await doc.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}