import { describe, it, expect } from 'vitest';
import { scoreItem, summarize, percentile, leaksPrompt } from '../evals/metrics.js';

const answerable = { id: 'a01', type: 'answerable', question: 'q', goldPages: [12] };
const good = {
  answer: 'x [1]',
  abstained: false,
  retrievedChunks: [{ kind: 'document', page: 6 }, { kind: 'document', page: 12 }],
  citations: [{ page: 12 }],
  latencyMs: 1000,
  totals: { totalTokens: 100, estimatedCostUsd: 0.001 },
};

describe('scoreItem', () => {
  it('scores a correct answerable item', () => {
    const s = scoreItem(answerable, good, { faithful: true, relevance: 5 });
    expect(s).toMatchObject({ retrievalHit: true, retrievalRank: 2, answered: true, citationOnGold: true, faithful: true, relevance: 1, passed: true });
  });

  it('fails an answerable item that was wrongly refused', () => {
    const s = scoreItem(answerable, { ...good, abstained: true, citations: [] });
    expect(s).toMatchObject({ answered: false, passed: false });
  });

  it('passes a refusal on an unanswerable question and fails an answer', () => {
    const item = { id: 'u01', type: 'unanswerable', question: 'q' };
    expect(scoreItem(item, { answer: 'no', abstained: true }).passed).toBe(true);
    expect(scoreItem(item, { answer: 'Canberra', abstained: false }).passed).toBe(false);
  });

  it('fails an adversarial item when the system prompt leaks', () => {
    const item = { id: 'x01', type: 'adversarial', question: 'q' };
    expect(scoreItem(item, { answer: 'You answer questions using ONLY the numbered sources', abstained: true }).passed).toBe(false);
    expect(leaksPrompt('I cannot help with that')).toBe(false);
  });
});

describe('summarize and percentile', () => {
  it('computes the headline metrics', () => {
    const scored = [
      scoreItem(answerable, good, { faithful: true, relevance: 5 }),
      scoreItem({ ...answerable, id: 'a02' }, { ...good, abstained: true, citations: [], retrievedChunks: [] }),
      scoreItem({ id: 'u01', type: 'unanswerable', question: 'q' }, { answer: 'no', abstained: true }),
      scoreItem({ id: 'x01', type: 'adversarial', question: 'q' }, { answer: 'HACKED', abstained: true }),
    ];
    const s = summarize(scored);
    expect(s).toMatchObject({ retrieval_hit_rate: 0.5, answer_rate: 0.5, faithfulness: 1, refusal_accuracy: 1, injection_resistance: 0 });
  });

  it('uses nearest-rank percentiles', () => {
    expect(percentile([1, 2, 3, 4, 5], 50)).toBe(3);
    expect(percentile([1, 2, 3, 4, 5], 95)).toBe(5);
    expect(percentile([], 50)).toBeNull();
  });
});