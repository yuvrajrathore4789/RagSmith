import mongoose from 'mongoose';

const evalRunSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true, index: true },
    status: { type: String, enum: ['running', 'done', 'failed'], default: 'running' },
    progress: { done: { type: Number, default: 0 }, total: { type: Number, default: 0 } },
    summary: { type: Object, default: null },
    items: { type: [Object], default: [] },
    error: { type: String, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('EvalRun', evalRunSchema);
