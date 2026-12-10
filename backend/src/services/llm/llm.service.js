import crypto from 'crypto';
import Groq from 'groq-sdk';
import { GoogleGenAI } from '@google/genai';
import { LRUCache } from 'lru-cache';
import { traceable } from 'langsmith/traceable';
import { env } from '../../config/env.js';
import { withRetry, isRetryable } from '../../utils/retry.js';
//adding this
import { withTimeout } from '../../utils/timeout.js';

//(removed this)const groq = new Groq({ apiKey: env.groqApiKey });

//added this
// maxRetries: 0 because withRetry below does the retrying (the SDK default of 2 would stack on top of it)
const groq = new Groq({ apiKey: env.groqApiKey, maxRetries: 0 });

const gemini = new GoogleGenAI({ apiKey: env.geminiApiKey });

const cache = new LRUCache({ max: 500, ttl: 60 * 60 * 1000 }); // 1 hour
const MODELS = { strong: env.groqModelStrong, fast: env.groqModelFast };
const isReasoningModel = (model) => model.startsWith('openai/gpt-oss');

const cacheKey = (payload) => crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');

//removed this
/*async function callGroq({ messages, tier, json, temperature, maxTokens }) {
  const model = MODELS[tier];
  const reasoning = isReasoningModel(model);
  const res = await withRetry(
    () =>
      groq.chat.completions.create({
        model,
        messages,
        temperature,
        // reasoning models spend part of this budget on thinking, so give them room
        max_tokens: reasoning ? Math.max(maxTokens, json ? 2500 : 1200) : maxTokens,
        ...(reasoning ? { reasoning_effort: 'low' } : {}),
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
    { retries: 2, baseMs: 1000, maxMs: 10000, label: `groq-${tier}` }
  );
  return {
    text: res.choices[0]?.message?.content ?? '',
    usage: { promptTokens: res.usage?.prompt_tokens ?? 0, completionTokens: res.usage?.completion_tokens ?? 0 },
    provider: 'groq',
    model,
  };
}
*/
//with this
async function callGroq({ messages, tier, json, temperature, maxTokens }) {
  const model = MODELS[tier];
  const reasoning = isReasoningModel(model);
  const res = await withRetry(
    () =>
      withTimeout(
        (signal) =>
          groq.chat.completions.create(
            {
              model,
              messages,
              temperature,
              // reasoning models spend part of this budget on thinking, so give them room
              max_tokens: reasoning ? Math.max(maxTokens, json ? 2500 : 1200) : maxTokens,
              ...(reasoning ? { reasoning_effort: 'low' } : {}),
              ...(json ? { response_format: { type: 'json_object' } } : {}),
            },
            { signal }
          ),
        env.llmTimeoutMs,
        `groq-${tier}`
      ),
    // a 429 fails at once so we fall back to Gemini instead of waiting for Groq's reset
    { retries: 1, baseMs: 500, maxMs: 4000, label: `groq-${tier}`, noRetryStatus: [429] }
  );
  return {
    text: res.choices[0]?.message?.content ?? '',
    usage: { promptTokens: res.usage?.prompt_tokens ?? 0, completionTokens: res.usage?.completion_tokens ?? 0 },
    provider: 'groq',
    model,
  };
}

async function callGemini({ messages, json, temperature, maxTokens }) {
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));

 //remove this
  /*const res = await withRetry(
    () =>
      gemini.models.generateContent({
        model: env.geminiModel,
        contents,
        config: {
          systemInstruction: system || undefined,
          temperature,
          maxOutputTokens: maxTokens,
          ...(json ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    { retries: 2, baseMs: 1000, maxMs: 15000, label: 'gemini-generate' }
  );*/
  const res = await withRetry(
    () =>
      withTimeout(
        (signal) =>
          gemini.models.generateContent({
            model: env.geminiModel,
            contents,
            config: {
              abortSignal: signal,
              systemInstruction: system || undefined,
              temperature,
              maxOutputTokens: maxTokens,
              ...(json ? { responseMimeType: 'application/json' } : {}),
            },
          }),
        env.llmTimeoutMs + 5000,
        'gemini-generate'
      ),
    { retries: 1, baseMs: 500, maxMs: 6000, label: 'gemini-generate' }
  );
  return {
    text: res.text ?? '',
    usage: {
      promptTokens: res.usageMetadata?.promptTokenCount ?? 0,
      completionTokens: res.usageMetadata?.candidatesTokenCount ?? 0,
    },
    provider: 'gemini',
    model: env.geminiModel,
  };
}
// Same request as callGroq, but passes text to onToken as it arrives. No retry: it would repeat tokens.
async function streamGroq({ messages, tier, temperature, maxTokens, onToken }) {
  const model = MODELS[tier];
  const reasoning = isReasoningModel(model);
  let text = '';
  let usage = null;
  await withTimeout(
    async (signal) => {
      const stream = await groq.chat.completions.create(
        {
          model,
          messages,
          temperature,
          max_tokens: reasoning ? Math.max(maxTokens, 1200) : maxTokens,
          ...(reasoning ? { reasoning_effort: 'low' } : {}),
          stream: true,
        },
        { signal }
      );
      for await (const chunk of stream) {
        if (signal.aborted) break;
        const piece = chunk.choices[0]?.delta?.content;
        if (piece) {
          text += piece;
          onToken(piece);
        }
        usage = chunk.x_groq?.usage ?? chunk.usage ?? usage;
      }
    },
    env.llmTimeoutMs,
    `groq-${tier}-stream`
  );
  return {
    text,
    usage: { promptTokens: usage?.prompt_tokens ?? 0, completionTokens: usage?.completion_tokens ?? 0 },
    provider: 'groq',
    model,
  };
}
// ---- LangSmith tracing: each provider call becomes an "llm" run with token counts. ----
// When LANGSMITH_TRACING is not "true", traceable() simply calls the function.
const withUsageMetadata = (r) => ({
  ...r,
  usage_metadata: {
    input_tokens: r.usage.promptTokens,
    output_tokens: r.usage.completionTokens,
    total_tokens: r.usage.promptTokens + r.usage.completionTokens,
  },
});

const tracedGroq = Object.fromEntries(
  Object.keys(MODELS).map((tier) => [
    tier,
    traceable(async (params) => withUsageMetadata(await (params.onToken ? streamGroq : callGroq)(params)),{
      name: `groq-${tier}`,
      run_type: 'llm',
      metadata: { ls_provider: 'groq', ls_model_name: MODELS[tier] },
    }),
  ])
);

const tracedGemini = traceable(async (params) => withUsageMetadata(await callGemini(params)), {
  name: 'gemini-fallback',
  run_type: 'llm',
  metadata: { ls_provider: 'google_genai', ls_model_name: env.geminiModel },
});



// tier: 'strong' (final answers) or 'fast' (supervisor, reranking, grading). json: ask for a JSON object.
export async function generate({ messages, tier = 'strong', json = false, temperature = 0.1, maxTokens = 800, onToken }) {
  const key = cacheKey({ messages, tier, json, temperature, maxTokens });
  const hit = cache.get(key);
  if (hit) {
    onToken?.(hit.text);
    return { ...hit, cached: true, latencyMs: 0 };
  }

  const started = Date.now();
  const params = { messages, tier, json, temperature, maxTokens };
  let result;
  try {
    result = await tracedGroq[tier]({ ...params, onToken });
  } catch (err) {
    // Fall back to Gemini on rate limits, outages, oversized requests or a missing model.
    const canFallBack = isRetryable(err) || err.status === 413 || err.status === 404;
    if (!canFallBack) throw err;
    console.warn(
      `[llm] groq failed (${err.status ?? 'no status'}): ${String(err.message).slice(0, 300)} -> falling back to gemini`
    );
    result = await tracedGemini(params);
    onToken?.(result.text, { reset: true }); // replaces anything Groq had already sent
  }

  // eslint-disable-next-line no-unused-vars
  const { usage_metadata, ...clean } = result;
  const out = { ...clean, latencyMs: Date.now() - started, cached: false };
  if (out.text) cache.set(key, out);
  return out;
}