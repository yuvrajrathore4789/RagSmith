import { StateGraph, START, END } from '@langchain/langgraph';
import { GraphState } from './state.js';
import * as nodes from './nodes.js';
//added this
import { env } from '../../config/env.js';

// Records how long each node took (used for logs and the eval report).
const timed = (name, fn) => async (state, config) => {
  const started = Date.now();
  const out = await fn(state, config);
  return { ...out, trace: [{ node: name, ms: Date.now() - started }] };
};

const afterInputGuard = (s) => (s.final ? END : 'supervisor');
const afterSupervisor = (s) => (s.final ? END : s.useWeb ? ['docRetrieval', 'webSearch'] : ['docRetrieval']);
const afterMerge = (s) => (s.final ? END : 'generate');
const afterOutputGuard = (s) => {
  if (!s.verdict || s.verdict.passed) return 'finalize';
  return s.attempt < 1 ? 'prepareRetry' : 'failClosed'; // exactly one retry
};

// Note: node names must differ from state keys.
const graph = new StateGraph(GraphState)
  .addNode('inputGuard', timed('inputGuard', nodes.inputGuard))
  .addNode('supervisor', timed('supervisor', nodes.supervisor))
  .addNode('docRetrieval', timed('docRetrieval', nodes.docRetrieval))
  .addNode('webSearch', timed('webSearch', nodes.webSearch))
  .addNode('merge', timed('merge', nodes.merge))
  .addNode('generate', timed('generate', nodes.generateAnswer))
  .addNode('outputGuard', timed('outputGuard', nodes.outputGuard))
  .addNode('prepareRetry', nodes.prepareRetry)
  .addNode('failClosed', nodes.failClosed)
  .addNode('finalize', nodes.finalize)
  .addEdge(START, 'inputGuard')
  .addConditionalEdges('inputGuard', afterInputGuard, ['supervisor', END])
  .addConditionalEdges('supervisor', afterSupervisor, ['docRetrieval', 'webSearch', END])
  .addEdge('docRetrieval', 'merge')
  .addEdge('webSearch', 'merge')
  .addConditionalEdges('merge', afterMerge, ['generate', END])
  .addEdge('generate', 'outputGuard')
  .addConditionalEdges('outputGuard', afterOutputGuard, ['finalize', 'prepareRetry', 'failClosed'])
  .addEdge('prepareRetry', 'generate')
  .addEdge('failClosed', END)
  .addEdge('finalize', END)
  .compile();

/*export async function runRagGraph({ userId, question, documentIds, useWeb = true, history = [], conversationId = null }) {
  const started = Date.now();
  const state = await graph.invoke(
    { userId, rawQuestion: question, documentIds, useWeb, history },
    // shows up on the LangSmith trace (no user ids or question text)
    { runName: 'rag-request', tags: ['ragsmith'], metadata: { useWeb, conversationId: conversationId ? String(conversationId) : null } }
  );
  return { ...state.final, usage: state.usage, trace: state.trace, latencyMs: Date.now() - started };
}*/

export async function runRagGraph({ userId, question, documentIds, useWeb = true, history = [], summary = '', conversationId = null, onEvent}) {
  const started = Date.now();
  let state;
  try {
    state = await graph.invoke(
      { userId, rawQuestion: question, documentIds, useWeb, history, summary},
      {
        // shows up on the LangSmith trace (no user ids or question text)
        runName: 'rag-request',
        tags: ['ragsmith'],
        metadata: { useWeb, conversationId: conversationId ? String(conversationId) : null },
        configurable: { onEvent },
        // total time budget: stops the whole graph if providers are slow
        signal: AbortSignal.timeout(env.requestBudgetMs),
      }
    );
  } catch (err) {
    if (err.name === 'AbortError' || err.name === 'TimeoutError' || /abort/i.test(err.message)) {
      throw Object.assign(new Error('This is taking longer than expected. Please try again in a moment.'), { status: 504 });
    }
    throw err;
  }
  return { ...state.final, usage: state.usage, trace: state.trace, latencyMs: Date.now() - started };
}
