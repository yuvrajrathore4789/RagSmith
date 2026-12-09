import { answerQuestion } from '../services/rag/answer.service.js';

export async function ask(req, res, next) {
  try {
    const { question, documentIds } = req.body;
    res.json(await answerQuestion({ userId: req.user.id, question, documentIds }));
  } catch (err) {
    next(err);
  }
}