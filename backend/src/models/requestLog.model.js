import mongoose from 'mongoose';

const requestLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    conversationId: { type: mongoose.Schema.Types.ObjectId, default: null },
    question: String, // masked text only
    standalone: String,
    intent: String,
    mode: String,
    abstained: Boolean,
    abstainReason: String,
    blocked: Boolean,
    retrieval: mongoose.Schema.Types.Mixed,
    chunks: mongoose.Schema.Types.Mixed,
    web: mongoose.Schema.Types.Mixed,
    guardrails: mongoose.Schema.Types.Mixed,
    model: mongoose.Schema.Types.Mixed,
    usage: mongoose.Schema.Types.Mixed,
    totalTokens: Number,
    estimatedCostUsd: Number,
    latencyMs: Number,
    trace: mongoose.Schema.Types.Mixed,
    error: String,
    // logs delete themselves after 30 days, which keeps the free Atlas tier from filling up
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 },
  },
  { versionKey: false }
);
requestLogSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model('RequestLog', requestLogSchema);