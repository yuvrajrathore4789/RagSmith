import { env } from '../../config/env.js';

// Illustrative list prices in USD per 1M tokens. The project runs on free tiers ($0 actual spend);
// these numbers make the cost metric meaningful. Edit them to match your provider's price page.
const PRICES = {
  'openai/gpt-oss-120b': { in: 0.15, out: 0.6 },
  'openai/gpt-oss-20b': { in: 0.075, out: 0.3 },
};
const FALLBACK_PRICE = { in: 0.15, out: 0.6 };

// which model tier each pipeline step uses
const STEP_TIER = { supervisor: 'fast', rerank: 'fast', grounding: 'fast', answer: 'strong' };

export function summarizeUsage(usage = {}) {
  let promptTokens = 0;
  let completionTokens = 0;
  let cost = 0;
  for (const [step, u] of Object.entries(usage ?? {})) {
    if (!u) continue;
    const model = STEP_TIER[step] === 'strong' ? env.groqModelStrong : env.groqModelFast;
    const price = PRICES[model] ?? FALLBACK_PRICE;
    const p = u.promptTokens ?? 0;
    const c = u.completionTokens ?? 0;
    promptTokens += p;
    completionTokens += c;
    cost += (p * price.in + c * price.out) / 1e6;
  }
  return {
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
    estimatedCostUsd: Number(cost.toFixed(6)),
  };
}