import mongoose from 'mongoose';
import RequestLog from '../models/requestLog.model.js';

export async function listLogs(req, res, next) {
  try {
    const limit = Math.min(Number(req.query.limit) || 20, 100);
    const logs = await RequestLog.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(limit);
    res.json({
      logs: logs.map((l) => ({
        id: l.id,
        createdAt: l.createdAt,
        question: l.question,
        mode: l.mode,
        abstained: l.abstained,
        abstainReason: l.abstainReason,
        latencyMs: l.latencyMs,
        totalTokens: l.totalTokens,
        estimatedCostUsd: l.estimatedCostUsd,
        error: l.error,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function getLog(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Log not found' });
    const log = await RequestLog.findOne({ _id: req.params.id, userId: req.user.id });
    if (!log) return res.status(404).json({ error: 'Log not found' });
    res.json({ log });
  } catch (err) {
    next(err);
  }
}