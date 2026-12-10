//new file

// Pure helpers for conversation memory (no database or LLM imports, so they are easy to test).

export const KEEP_RECENT = 6; // newest messages are never summarised: they are sent word for word
export const SUMMARIZE_AFTER = 10; // wait until this many older messages are unsummarised, then summarise them together

// messages: oldest first. Drops "not found" and blocked exchanges (the abstained answer and the question before it),
// because they carry no facts and can mislead the next question rewrite.
export function buildHistory(messages, { limit = 6, chars = 500 } = {}) {
  const kept = [];
  for (const m of messages) {
    if (m.role === 'assistant' && m.meta?.abstained) {
      if (kept.length && kept[kept.length - 1].role === 'user') kept.pop();
      continue;
    }
    kept.push(m);
  }
  return kept.slice(-limit).map((m) => ({ role: m.role, content: String(m.content).slice(0, chars) }));
}

// How many older messages should the summary cover now? Returns 0 when it is too early.
export function summaryTarget(totalMessages, summarizedCount) {
  const upTo = totalMessages - KEEP_RECENT;
  return upTo - summarizedCount >= SUMMARIZE_AFTER ? upTo : 0;
}