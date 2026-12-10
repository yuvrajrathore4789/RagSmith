import mongoose from 'mongoose';
import Document from '../models/document.model.js';
import EvalRun from '../models/evalRun.model.js';
import { runUserEval } from '../services/eval/userEval.service.js';

const DAILY_LIMIT = 3;
const STALE_MS = 5 * 60 * 1000;
let busy = false; // one evaluation at a time on this server

const findDoc = (req) =>
  mongoose.isValidObjectId(req.params.documentId)
    ? Document.findOne({ _id: req.params.documentId, userId: req.user.id })
    : null;

export async function latestRun(req, res, next) {
  try {
    const doc = await findDoc(req);
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    const run = await EvalRun.findOne({ documentId: doc._id, userId: req.user.id }).sort({ createdAt: -1 });
    // a server restart leaves runs stuck on "running"
    if (run?.status === 'running' && Date.now() - run.updatedAt > STALE_MS) {
      run.status = 'failed';
      run.error = 'The evaluation was interrupted. Please run it again.';
      await run.save();
    }
    res.json({ run });
  } catch (err) {
    next(err);
  }
}

export async function startRun(req, res, next) {
  try {
    const doc = await findDoc(req);
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    if (doc.status !== 'ready') return res.status(409).json({ error: 'Document is not ready yet.' });
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    if ((await EvalRun.countDocuments({ userId: req.user.id, createdAt: { $gte: since } })) >= DAILY_LIMIT) {
      return res.status(429).json({ error: `Limit of ${DAILY_LIMIT} evaluations per day reached.` });
    }
    if (busy) return res.status(429).json({ error: 'Another evaluation is running. Try again in a few minutes.' });

    busy = true;
    let run;
    try {
      run = await EvalRun.create({ userId: req.user.id, documentId: doc._id });
    } catch (err) {
      busy = false;
      throw err;
    }
    // runs in the background; the page polls for progress
    runUserEval(run, doc)
      .catch((err) => EvalRun.updateOne({ _id: run._id }, { status: 'failed', error: err.message }))
      .catch((err) => console.error('[eval] could not save failure:', err.message))
      .finally(() => (busy = false));
    res.status(202).json({ run });
  } catch (err) {
    next(err);
  }
}
