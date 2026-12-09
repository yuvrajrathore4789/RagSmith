import { retrieveContext } from '../retrieval/retrieval.service.js';
import { rerank } from '../retrieval/rerank.service.js';
import { generate } from '../llm/llm.service.js';
import { checkInput } from '../guardrails/input.guard.js';
import { verifyAnswer } from '../guardrails/output.guard.js';
import { extractCitations, normalizeCitationMarkers, removeCitations } from './citations.js';
import {
  NOT_FOUND_MESSAGE,
  UNVERIFIED_MESSAGE,
  SYSTEM_PROMPT,
  buildUserPrompt,
  buildRetryPrompt,
} from './prompt.js';
import { env } from '../../config/env.js';

const ZERO = { promptTokens: 0, completionTokens: 0 };
const addUsage = (a, b) => ({
  promptTokens: (a?.promptTokens ?? 0) + (b?.promptTokens ?? 0),
  completionTokens: (a?.completionTokens ?? 0) + (b?.completionTokens ?? 0),
});
const saysNotFound = (text) => text.toLowerCase().includes("couldn't find this in your documents");

export async function answerQuestion({ userId, question: rawQuestion, documentIds }) {
  const started = Date.now();

  // ---- input guardrails ----
  const input = checkInput(rawQuestion);
  if (!input.allowed) {
    return {
      answer: input.message,
      abstained: true,
      blocked: true,
      abstainReason: `blocked_${input.reason}`,
      citations: [],
      guardrails: { input: { allowed: false, reason: input.reason, matches: input.matches ?? [] }, output: null },
      latencyMs: Date.now() - started,
    };
  }
  const question = input.sanitized;
  const inputInfo = { allowed: true, pii: input.pii };

  // ---- retrieval ----
  const retrieval = await retrieveContext({ userId, query: question, documentIds });
  const ranked = await rerank({ query: question, candidates: retrieval.candidates, topK: 5 });
  const chunks = ranked.chunks;
  const topRerankScore = chunks[0]?.rerankScore ?? null;

  const weak =
    chunks.length === 0 ||
    (ranked.reranked ? topRerankScore < env.minRerankScore : retrieval.stats.weakEvidence);

  const base = {
    question,
    retrieval: { ...retrieval.stats, reranked: ranked.reranked, topRerankScore },
  };
  const usage = { rerank: ranked.usage, answer: ZERO, grounding: ZERO };

  if (weak) {
    return {
      ...base,
      answer: NOT_FOUND_MESSAGE,
      abstained: true,
      abstainReason: 'weak_evidence',
      citations: [],
      guardrails: { input: inputInfo, output: null },
      usage,
      latencyMs: Date.now() - started,
    };
  }

  // ---- generation ----
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: buildUserPrompt(question, chunks) },
  ];
  let res = await generate({ tier: 'strong', temperature: 0.1, maxTokens: 700, messages });
  let answer = normalizeCitationMarkers(res.text.trim());
  usage.answer = addUsage(usage.answer, res.usage);

  // ---- output guardrails: verify, retry once, then fail closed ----
  let verdict = null;
  let retried = false;

  if (!saysNotFound(answer)) {
    verdict = await verifyAnswer({ answer, chunks });
    usage.grounding = addUsage(usage.grounding, verdict.usage);

    if (!verdict.passed) {
      retried = true;
      res = await generate({
        tier: 'strong',
        temperature: 0,
        maxTokens: 700,
        messages: [
          ...messages,
          { role: 'assistant', content: answer },
          { role: 'user', content: buildRetryPrompt(verdict) },
        ],
      });
      answer = normalizeCitationMarkers(res.text.trim());
      usage.answer = addUsage(usage.answer, res.usage);

      if (!saysNotFound(answer)) {
        verdict = await verifyAnswer({ answer, chunks });
        usage.grounding = addUsage(usage.grounding, verdict.usage);

        if (!verdict.passed) {
          return {
            ...base,
            answer: UNVERIFIED_MESSAGE,
            abstained: true,
            abstainReason: 'failed_verification',
            citations: [],
            guardrails: { input: inputInfo, output: summarize(verdict, true) },
            model: { provider: res.provider, name: res.model },
            usage,
            latencyMs: Date.now() - started,
          };
        }
      }
    }
  }

  const abstained = saysNotFound(answer);
  if (!abstained && verdict?.wrongCitations.length) {
    answer = removeCitations(answer, verdict.wrongCitations); // drop citations the judge says do not support the text
  }
  const { valid } = extractCitations(answer, chunks.length);

  return {
    ...base,
    answer,
    abstained,
    abstainReason: abstained ? 'model_found_no_answer' : null,
    citations: abstained
      ? []
      : valid.map((n) => {
          const c = chunks[n - 1];
          return { n, chunkId: c._id, documentId: c.documentId, docName: c.docName, page: c.page, snippet: c.text.slice(0, 400) };
        }),
    guardrails: { input: inputInfo, output: verdict ? summarize(verdict, retried) : null },
    model: { provider: res.provider, name: res.model, cached: res.cached },
    usage,
    latencyMs: Date.now() - started,
  };
}

const summarize = (verdict, retried) => ({
  passed: verdict.passed,
  retried,
  grounding: verdict.grounding,
  unsupportedClaims: verdict.unsupportedClaims,
  invalidCitations: verdict.invalidCitations,
  prunedCitations: verdict.wrongCitations,
});