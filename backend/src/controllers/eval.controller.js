import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../evals/results');
const read = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

export function latestEval(req, res) {
  const report = read(path.join(dir, 'latest-full.json'));
  if (!report) return res.status(404).json({ error: 'No evaluation results yet. Run: npm run eval' });
  res.json({
    report,
    history: read(path.join(dir, 'history.json')) ?? [],
    thresholds: read(path.join(dir, '..', 'thresholds.json'))?.full ?? {},
  });
}