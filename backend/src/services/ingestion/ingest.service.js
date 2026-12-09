import Document from '../../models/document.model.js';
import Chunk from '../../models/chunk.model.js';
import { extractText } from './extract.service.js';
import { chunkPages } from './chunk.service.js';
import { embedTexts } from '../llm/embedding.service.js';

const EMBED_BATCH = 32;

export async function ingestDocument({ documentId, userId, docName, buffer, kind }) {
  try {
    const pages = await extractText(buffer, kind);
    const chunks = chunkPages(pages);
    if (chunks.length === 0) throw new Error('No usable text could be extracted from this file.');

    await Document.updateOne(
      { _id: documentId },
      { pageCount: kind === 'pdf' ? pages.length : null, 'progress.total': chunks.length, 'progress.done': 0 }
    );

    for (let i = 0; i < chunks.length; i += EMBED_BATCH) {
      const batch = chunks.slice(i, i + EMBED_BATCH);
      const vectors = await embedTexts(batch.map((c) => c.text));
      await Chunk.insertMany(
        batch.map((c, j) => ({
          userId,
          documentId,
          docName,
          chunkIndex: c.chunkIndex,
          page: c.page,
          text: c.text,
          embedding: vectors[j],
        }))
      );
      await Document.updateOne({ _id: documentId }, { 'progress.done': Math.min(i + EMBED_BATCH, chunks.length) });
    }

    await Document.updateOne({ _id: documentId }, { status: 'ready', chunkCount: chunks.length, error: null });
    console.log(`[ingest] ${docName}: ${chunks.length} chunks ready`);
  } catch (err) {
    console.error(`[ingest] ${docName} failed:`, err.message);
    await Chunk.deleteMany({ documentId }); // never leave half-indexed documents behind
    await Document.updateOne({ _id: documentId }, { status: 'failed', error: String(err.message).slice(0, 300) });
  }
}

// If the server restarts mid-upload, background jobs die. Mark those documents failed on startup.
export async function failInterruptedDocuments() {
  const stuck = await Document.find({ status: 'processing' }).select('_id');
  if (stuck.length === 0) return;
  const ids = stuck.map((d) => d._id);
  await Chunk.deleteMany({ documentId: { $in: ids } });
  await Document.updateMany(
    { _id: { $in: ids } },
    { status: 'failed', error: 'Processing was interrupted by a server restart. Please upload again.' }
  );
  console.log(`[ingest] marked ${ids.length} interrupted document(s) as failed`);
}