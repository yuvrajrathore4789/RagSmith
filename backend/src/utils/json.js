// LLMs sometimes wrap JSON in extra text. Try a strict parse, then the first {...} block.
export function parseJsonLoose(text) {
  try {
    return JSON.parse(text);
  } catch {
    // fall through
  }
  const match = /\{[\s\S]*\}/.exec(text || '');
  if (match) {
    try {
      return JSON.parse(match[0]);
    } catch {
      // ignore
    }
  }
  return null;
}