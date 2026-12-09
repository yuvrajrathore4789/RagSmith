import { z } from 'zod';

export const askSchema = z.object({
  question: z.string().trim().min(1).max(5000),
  documentIds: z.array(z.string().regex(/^[0-9a-f]{24}$/i)).max(20).optional(),
});