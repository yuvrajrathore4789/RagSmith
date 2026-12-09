import mongoose from 'mongoose';
import Conversation from '../models/conversation.model.js';
import Message from '../models/message.model.js';
import { askInConversation } from '../services/chat/chat.service.js';

const notFound = (res) => res.status(404).json({ error: 'Conversation not found' });

export async function ask(req, res, next) {
  try {
    res.json(await askInConversation({ userId: req.user.id, ...req.body }));
  } catch (err) {
    next(err);
  }
}

export async function listConversations(req, res, next) {
  try {
    const items = await Conversation.find({ userId: req.user.id }).sort({ updatedAt: -1 }).limit(50);
    res.json({ conversations: items.map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt })) });
  } catch (err) {
    next(err);
  }
}

export async function getMessages(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const conversation = await Conversation.findOne({ _id: req.params.id, userId: req.user.id });
    if (!conversation) return notFound(res);
    const messages = await Message.find({ conversationId: conversation._id, userId: req.user.id }).sort({ createdAt: 1 });
    res.json({
      conversation: { id: conversation.id, title: conversation.title },
      messages: messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        citations: m.citations,
        meta: m.meta,
        createdAt: m.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function removeConversation(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const conversation = await Conversation.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!conversation) return notFound(res);
    await Message.deleteMany({ conversationId: conversation._id, userId: req.user.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}