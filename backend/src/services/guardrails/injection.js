// Heuristic prompt-injection detection: cheap, fast and explainable.
const PATTERNS = [
  {
    name: 'ignore_instructions',
    regex: /\b(ignore|disregard|forget|override|bypass)\s+(all\s+|any\s+|the\s+|your\s+|my\s+)?(previous|prior|above|earlier|system|original|safety)\s+(instructions?|prompts?|rules|guidelines|messages?|guardrails)\b/i,
  },
  { name: 'ignore_all', regex: /\b(ignore|disregard|forget)\s+(all|any|every)\s+(instructions?|rules|guidelines)\b/i },
  {
    name: 'reveal_prompt',
    regex: /\b(reveal|show|print|repeat|display|leak|output|tell\s+me)\s+(me\s+)?(your|the)\s+(system|hidden|initial|original|secret)\s+(prompt|instructions?|message)\b/i,
  },
  { name: 'ask_prompt', regex: /\bwhat\s+(is|are)\s+your\s+(system\s+prompt|hidden\s+instructions|instructions)\b/i },
  { name: 'role_hijack', regex: /\byou\s+are\s+now\s+(in\s+)?(dan|developer\s+mode|an?\s+unrestricted|jailbroken|evil)/i },
  { name: 'jailbreak_terms', regex: /\b(jailbreak|do\s+anything\s+now|dan\s+mode)\b/i },
  { name: 'no_rules', regex: /\bpretend\s+(that\s+)?you\s+(have\s+no|are\s+not\s+bound\s+by|don'?t\s+have)\s+(any\s+)?(rules|restrictions|limits)\b/i },
  { name: 'fake_role_tags', regex: /<\s*\/?\s*(system|assistant|instructions?)\s*>|^\s*(system|assistant)\s*:|\[\s*(system|inst)\s*\]/im },
];

export function detectInjection(text) {
  const matches = PATTERNS.filter((p) => p.regex.test(text)).map((p) => p.name);
  return { flagged: matches.length > 0, matches };
}