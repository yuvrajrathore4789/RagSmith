import { describe, it, expect } from 'vitest';
import { extractCitations } from '../src/services/rag/citations.js';

describe('extractCitations', () => {
  it('finds valid citations and removes duplicates', () => {
    expect(extractCitations('A [1]. B [2][1].', 3)).toEqual({ valid: [1, 2], invalid: [] });
  });

  it('flags citation numbers that do not exist', () => {
    expect(extractCitations('A [1]. B [7].', 3)).toEqual({ valid: [1], invalid: [7] });
  });

  it('understands comma lists', () => {
    expect(extractCitations('A [1, 3].', 3)).toEqual({ valid: [1, 3], invalid: [] });
  });

  it('treats 0 as invalid and ignores text without citations', () => {
    expect(extractCitations('A [0].', 3)).toEqual({ valid: [], invalid: [0] });
    expect(extractCitations('No citations here.', 3)).toEqual({ valid: [], invalid: [] });
  });
});