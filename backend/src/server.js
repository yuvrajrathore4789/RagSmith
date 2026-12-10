import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { failInterruptedDocuments } from './services/ingestion/ingest.service.js';
import { loadCrossEncoder } from './services/retrieval/crossEncoder.js';

async function start() {
  try {
    await connectDB();
    await failInterruptedDocuments();
    if (env.reranker === 'local') {
      loadCrossEncoder().catch((err) => console.warn('[rerank] model preload failed:', err.message));
    }
    app.listen(env.port, () => console.log(`Server listening on port ${env.port}`));
  } catch (err) {
    console.error('Startup failed:', err.message);
    process.exit(1);
  }
}

start();