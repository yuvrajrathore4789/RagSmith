import mongoose from 'mongoose';

const chunkSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
    docName: { type: String, required: true },
    chunkIndex: { type: Number, required: true },
    page: { type: Number, default: null }, // null for DOCX (no fixed pages)
    text: { type: String, required: true },
    embedding: { type: [Number], required: true, select: false },
  },
  { timestamps: true }
);

chunkSchema.index({ documentId: 1, chunkIndex: 1 });

export default mongoose.model('Chunk', chunkSchema);