import Conversation from '../../models/conversation.model.js';
import Message from '../../models/message.model.js';
import { runRagGraph } from '../graph/graph.js';
import { maskPii } from '../guardrails/pii.js';
import { summarizeUsage } from '../observability/cost.js';
import { logRequest } from '../observability/requestLog.service.js';

//neww
import { buildHistory } from './history.js';
import { updateSummary } from './summary.service.js';
//till here

//prev  const HISTORY_MESSAGES = 6; // last three exchanges

//changes to
const HISTORY_MESSAGES = 6; // last three exchanges, sent word for word
const HISTORY_FETCH = 16; // fetch extra so "not found" exchanges can be dropped and we still have 6
//till here
const HISTORY_CHARS = 500;

const httpError = (status, message) => Object.assign(new Error(message), { status });

export async function askInConversation({ userId, question, conversationId, documentIds, useWeb = true, onEvent }) {
  let conversation;
  if (conversationId) {
    conversation = await Conversation.findOne({ _id: conversationId, userId });
    if (!conversation) throw httpError(404, 'Conversation not found');
  } else {
    conversation = await Conversation.create({ userId, title: maskPii(question).text.slice(0, 60) });
  }

  //const recent = await Message.find({ conversationId: conversation._id, userId })
  //  .sort({ createdAt: -1 })
  //  .limit(HISTORY_MESSAGES)
  //  .select('role content');
  //const history = recent.reverse().map((m) => ({ role: m.role, content: m.content.slice(0, HISTORY_CHARS) }));

  const recent = await Message.find({ conversationId: conversation._id, userId })
    .sort({ createdAt: -1 })
    .limit(HISTORY_FETCH)
    .select('role content meta');
  const history = buildHistory(recent.reverse(), { limit: HISTORY_MESSAGES, chars: HISTORY_CHARS });

  let result;
  try {
    //result = await runRagGraph({ userId, question, documentIds, useWeb, history, conversationId: conversation._id });
    result = await runRagGraph({
      userId,
      question,
      documentIds,
      useWeb,
      history,
      summary: conversation.summary,
      conversationId: conversation._id,
      onEvent,
    });
  } catch (err) {
    logRequest({
      userId,
      conversationId: conversation._id,
      fallbackQuestion: maskPii(question).text.slice(0, 200),
      error: err.message,
    });
    throw err;
  }

  const totals = summarizeUsage(result.usage);
  logRequest({ userId, conversationId: conversation._id, result, totals }); // not awaited: logging adds no latency

  // Only masked text is stored. Blocked messages are not stored at all.
  const userText = result.blocked ? '[message blocked by guardrails]' : (result.question ?? maskPii(question).text).slice(0, 2000);
  await Message.insertMany([
    { conversationId: conversation._id, userId, role: 'user', content: userText },
    {
      conversationId: conversation._id,
      userId,
      role: 'assistant',
      content: result.answer,
      citations: result.citations,
      meta: {
        abstained: result.abstained,
        abstainReason: result.abstainReason ?? null,
        mode: result.mode ?? null,
        latencyMs: result.latencyMs,
      },
    },
  ]);
  await Conversation.updateOne({ _id: conversation._id }, { $set: { updatedAt: new Date() } });
  
  // refresh the rolling summary in the background: it must never slow down or fail the answer
  updateSummary(conversation._id, userId).catch((err) => console.warn('[summary] update failed:', err.message));

  return { conversationId: conversation.id, ...result, totals };
}