import { z } from 'zod';

export const commentValuesSchema = z.object({
  name: z.string(),
  email: z.string(),
  body: z.string(),
});

const comments = commentValuesSchema.extend({ key: z.string() }).array();

export const addCommentStateSchema = z.union([
  z.object({ status: z.enum(['idle', 'ok']), comments }),
  z.object({
    status: z.literal('error'),
    comments,
    values: commentValuesSchema,
    fieldErrors: z.partialRecord(
      commentValuesSchema.keyof(),
      z.string().array(),
    ),
  }),
  z.object({
    status: z.literal('error'),
    comments,
    values: commentValuesSchema,
    code: z.literal('request_failed'),
  }),
]);

export type AddCommentState = z.infer<typeof addCommentStateSchema>;

export const initialState: AddCommentState = { status: 'idle', comments: [] };
