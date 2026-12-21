import { z } from 'zod';

export type Comment = {
  postId: number;
  id: number;
  name: string;
  email: string;
  body: string;
};

export const COMMENT_LIMITS = { name: 100, email: 254, body: 1000 };

const text = z
  .string()
  .overwrite((value) => value.replaceAll('\r\n', '\n'))
  .trim()
  .min(1, 'required');

export const commentSchema = z.object({
  name: text.max(COMMENT_LIMITS.name, 'too_long'),
  email: text
    .max(COMMENT_LIMITS.email, 'too_long')
    .pipe(z.email('invalid_email')),
  body: text.max(COMMENT_LIMITS.body, 'too_long'),
});
