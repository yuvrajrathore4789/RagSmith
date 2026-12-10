import { describe, it, expect } from 'vitest';
import { buildHistory, summaryTarget } from '../src/services/chat/history.js';

const u = (content) => ({ role: 'user', content });
const a = (content, meta = null) => ({ role: 'assistant', content, meta });

describe('buildHistory', () => {
  it('keeps only the newest messages and truncates long ones', () => {
    const msgs = [u('1'), a('2'), u('3'), a('4'), u('5'), a('x'.repeat(900))];
    const out = buildHistory(msgs, { limit: 4, chars: 500 });
    expect(out.map((m) => m.content[0])).toEqual(['3', '4', '5', 'x']);
    expect(out[3].content).toHaveLength(500);
  });

  it('drops abstained answers together with the question before them', () => {
    const msgs = [u('good q'), a('good a', { abstained: false }), u('weird q'), a("I couldn't find this", { abstained: true }), u('next q')];
    expect(buildHistory(msgs).map((m) => m.content)).toEqual(['good q', 'good a', 'next q']);
  });

  it('copes with an empty conversation', () => {
    expect(buildHistory([])).toEqual([]);
  });
});

describe('summaryTarget', () => {
  it('waits until enough older messages exist', () => {
    expect(summaryTarget(12, 0)).toBe(0); // 6 older messages: too early
    expect(summaryTarget(16, 0)).toBe(10); // exactly 10 older messages
    expect(summaryTarget(20, 0)).toBe(14);
  });

  it('only counts messages not yet summarised', () => {
    expect(summaryTarget(20, 10)).toBe(0); // 4 new older messages
    expect(summaryTarget(26, 10)).toBe(20); // 10 new older messages
  });
});