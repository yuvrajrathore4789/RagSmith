import Conversation from '../../models/conversation.model.js';
import Message from '../../models/message.model.js';
import { runRagGraph } from '../graph/graph.js';
import { maskPii } from '../guardrails/pii.js';

const HISTORY_MESSAGES = 6; // last three exchanges
const HISTORY_CHARS = 500;

const httpError = (status, message) => Object.assign(new Error(message), { status });

export async function askInConversation({ userId, question, conversationId, documentIds, useWeb = true }) {
  let conversation;
  if (conversationId) {
    conversation = await Conversation.findOne({ _id: conversationId, userId });
    if (!conversation) throw httpError(404, 'Conversation not found');
  } else {
    conversation = await Conversation.create({ userId, title: maskPii(question).text.slice(0, 60) });
  }

  const recent = await Message.find({ conversationId: conversation._id, userId })
    .sort({ createdAt: -1 })
    .limit(HISTORY_MESSAGES)
    .select('role content');
  const history = recent.reverse().map((m) => ({ role: m.role, content: m.content.slice(0, HISTORY_CHARS) }));

  const result = await runRagGraph({ userId, question, documentIds, useWeb, history });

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

  return { conversationId: conversation.id, ...result };
}