import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { arg } from './args.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const mode = arg('mode', 'full');
const reportFile = path.join(here, 'results', `latest-${mode}.json`);

if (!fs.existsSync(reportFile)) {
  console.error(`No results at ${reportFile}. Run the ${mode} eval first.`);
  process.exit(1);
}
const report = JSON.parse(fs.readFileSync(reportFile, 'utf8'));
const limits = JSON.parse(fs.readFileSync(path.join(here, 'thresholds.json'), 'utf8'))[mode];

const failures = [];
for (const [metric, limit] of Object.entries(limits)) {
  const value = report.summary[metric];
  if (value === null || value === undefined) continue; // metric not measured in this run
  const isMax = metric.endsWith('_ms'); // latency limits are maximums, everything else a minimum
  const ok = isMax ? value <= limit : value >= limit;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${metric}: ${value}  (${isMax ? 'max' : 'min'} ${limit})`);
  if (!ok) failures.push(metric);
}

if (failures.length) {
  console.error(`\nEval gate FAILED for: ${failures.join(', ')}`);
  process.exit(1);
}
console.log(`\nEval gate passed (${mode}, run at ${report.runAt})`);