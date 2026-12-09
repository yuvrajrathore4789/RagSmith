// Reciprocal Rank Fusion. Input: named lists, each ordered best-first.
// A chunk's fused score is the sum of 1 / (k + rank) over every list it appears in.
export function reciprocalRankFusion(lists, { k = 60 } = {}) {
  const merged = new Map();

  for (const [name, list] of Object.entries(lists)) {
    list.forEach((item, index) => {
      const id = String(item._id);
      const { score, ...rest } = item;
      const entry = merged.get(id) ?? { ...rest, _id: id, rrfScore: 0, sources: {} };
      entry.rrfScore += 1 / (k + index + 1);
      entry.sources[name] = { rank: index + 1, score };
      merged.set(id, entry);
    });
  }

  return [...merged.values()].sort((a, b) => b.rrfScore - a.rrfScore);
}