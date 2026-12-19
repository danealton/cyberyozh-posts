import { z } from 'zod';

export const commentSchema = z
  .object({ name: z.string(), email: z.string(), body: z.string() })
  .refine(() => {
    throw new Error('Not implemented');
  });
