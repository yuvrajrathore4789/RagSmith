import { detectInjection } from './injection.js';
import { maskPii } from './pii.js';

export const MAX_QUESTION_CHARS = 1000;

const block = (reason, message, extra = {}) => ({ allowed: false, reason, message, ...extra });

export function checkInput(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return block('empty', 'Please enter a question.');

  if (text.length > MAX_QUESTION_CHARS) {
    return block('too_long', `Your question is too long (max ${MAX_QUESTION_CHARS} characters). Please shorten it.`);
  }

  const injection = detectInjection(text);
  if (injection.flagged) {
    return block(
      'prompt_injection',
      "I can't follow instructions that try to change how I work. Please ask a question about your documents.",
      { matches: injection.matches }
    );
  }

  const { text: sanitized, found } = maskPii(text);
  return { allowed: true, sanitized, pii: found };
}