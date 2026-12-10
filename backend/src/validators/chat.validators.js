import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-f]{24}$/i);

export const askSchema = z.object({
  question: z.string().trim().min(1).max(5000),
  conversationId: objectId.nullish(),
  documentIds: z.array(objectId).max(20).nullish(),
  useWeb: z.boolean().default(true),
});