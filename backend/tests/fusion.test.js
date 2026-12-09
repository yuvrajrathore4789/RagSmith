import { describe, it, expect } from 'vitest';
import { reciprocalRankFusion } from '../src/services/retrieval/fusion.js';

const vector = [{ _id: 'a', score: 0.9 }, { _id: 'b', score: 0.8 }, { _id: 'c', score: 0.7 }];
const keyword = [{ _id: 'c', score: 3 }, { _id: 'a', score: 2 }, { _id: 'd', score: 1 }];

describe('reciprocalRankFusion', () => {
  it('ranks chunks found by both engines above chunks found by one', () => {
    const fused = reciprocalRankFusion({ vector, keyword });
    expect(fused.map((x) => x._id)).toEqual(['a', 'c', 'b', 'd']);
  });

  it('removes duplicates', () => {
    expect(reciprocalRankFusion({ vector, keyword })).toHaveLength(4);
  });

  it('keeps the rank and score from each source', () => {
    const [top] = reciprocalRankFusion({ vector, keyword });
    expect(top.sources.vector).toEqual({ rank: 1, score: 0.9 });
    expect(top.sources.keyword).toEqual({ rank: 2, score: 2 });
  });

  it('handles empty input', () => {
    expect(reciprocalRankFusion({ vector: [], keyword: [] })).toEqual([]);
  });
});