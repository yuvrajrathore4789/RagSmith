import RequestLog from '../../models/requestLog.model.js';

// Logging must never break a request: failures are swallowed with a warning.
export function logRequest({ userId, conversationId, result, totals, fallbackQuestion, error }) {
  const entry = {
    userId,
    conversationId,
    question: result?.blocked ? '[blocked]' : (result?.question ?? fallbackQuestion ?? null),
    standalone: result?.standalone ?? null,
    intent: result?.intent ?? null,
    mode: result?.mode ?? null,
    abstained: result?.abstained ?? null,
    abstainReason: result?.abstainReason ?? null,
    blocked: result?.blocked ?? false,
    retrieval: result?.retrieval ?? null,
    chunks: result?.retrievedChunks ?? [],
    web: result?.web ?? null,
    guardrails: result?.guardrails ?? null,
    model: result?.model ?? null,
    usage: result?.usage ?? null,
    totalTokens: totals?.totalTokens ?? 0,
    estimatedCostUsd: totals?.estimatedCostUsd ?? 0,
    latencyMs: result?.latencyMs ?? null,
    trace: result?.trace ?? null,
    error: error ?? null,
  };

  console.log(
    `[ask] intent=${entry.intent} mode=${entry.mode} abstained=${entry.abstained} blocked=${entry.blocked} ` +
      `${entry.latencyMs}ms tokens=${entry.totalTokens} cost=$${entry.estimatedCostUsd}${error ? ` error=${error}` : ''}`
  );

  return RequestLog.create(entry).catch((err) => console.warn('[log] could not save request log:', err.message));
}