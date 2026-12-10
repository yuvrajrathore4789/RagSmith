// Rule-based intent detection: instant and free. Used when there is no conversation context to resolve.
const GREETING =
  /^\s*(hi+|hello+|hey+|good\s+(morning|afternoon|evening)|namaste|thanks?(\s+you)?|thank\s+you(\s+so\s+much)?|thx|ok(ay)?|bye|goodbye)\s*[!.?,]*\s*$/i;

const CREATIVE =
  /^\s*(please\s+)?(write|compose|create|generate|make|tell)\s+(me\s+)?(a|an|some)\s+((short|funny|long|quick|simple)\s+)?(poem|story|essay|song|joke|haiku|limerick|riddle|email|cover\s+letter|python|javascript|java|c\+\+|script|program|function|code)\b/i;

export function quickRoute(text) {
  const t = String(text ?? '').trim();
  if (GREETING.test(t)) return 'greeting';
  if (CREATIVE.test(t)) return 'off_topic';
  return 'question';
}

// The supervisor LLM is only needed to resolve follow-ups ("it", "the second one") from history.
export const needsSupervisor = ({ history = [], summary = '' } = {}) => history.length > 0 || Boolean(summary);