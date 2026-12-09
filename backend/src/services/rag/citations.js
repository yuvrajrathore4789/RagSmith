// Finds citation markers like [1], [2][3] or [1, 2] and checks them against the sources we gave the model.
export function extractCitations(answer, sourceCount) {
  const numbers = new Set();
  for (const match of answer.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)) {
    match[1].split(',').forEach((n) => numbers.add(Number(n.trim())));
  }
  const valid = [];
  const invalid = [];
  for (const n of [...numbers].sort((a, b) => a - b)) {
    (n >= 1 && n <= sourceCount ? valid : invalid).push(n);
  }
  return { valid, invalid };
}