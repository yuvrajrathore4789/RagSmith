import { Annotation } from '@langchain/langgraph';

// "last value wins" channel
const last = (fallback = null) => Annotation({ reducer: (_old, next) => next, default: () => fallback });

const mergeUsage = (a, b) => {
  const out = { ...a };
  for (const [key, u] of Object.entries(b ?? {})) {
    out[key] = {
      promptTokens: (out[key]?.promptTokens ?? 0) + (u?.promptTokens ?? 0),
      completionTokens: (out[key]?.completionTokens ?? 0) + (u?.completionTokens ?? 0),
    };
  }
  return out;
};

export const GraphState = Annotation.Root({
  // request
  userId: last(),
  rawQuestion: last(),
  documentIds: last(),
  useWeb: last(false),
  history: last([]),
  //added summary
  summary: last(''),
  // input guard + supervisor
  question: last(),
  inputInfo: last(),
  intent: last(),
  standalone: last(),
  webQuery: last(),
  // retrieval
  prefetched: last(null),
  docChunks: last([]),
  retrievalStats: last(null),
  reranked: last(false),
  webResults: last([]),
  webError: last(null),
  
  // generation
  sources: last([]),
  mode: last('documents'),
  answer: last(''),
  attempt: last(0),
  verdict: last(null),
  model: last(null),
  // accumulators (parallel branches write to these safely)
  usage: Annotation({ reducer: mergeUsage, default: () => ({}) }),
  trace: Annotation({ reducer: (a, b) => a.concat(b), default: () => [] }),
  // the response sent to the user
  final: last(null),
});