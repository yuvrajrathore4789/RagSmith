import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../evals/results');
const read = (name) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
  } catch {
    return null;
  }
};

export function latestEval(req, res) {
  const report = read('latest-full.json');
  if (!report) return res.status(404).json({ error: 'No evaluation results yet. Run: npm run eval' });
  res.json({ report, history: read('history.json') ?? [] });
}