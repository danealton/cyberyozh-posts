import { z } from 'zod';

export type Comment = {
  postId: number;
  id: number;
  name: string;
  email: string;
  body: string;
};

const text = z
  .string()
  .overwrite((value) => value.replaceAll('\r\n', '\n'))
  .trim()
  .min(1, 'required');

export const commentSchema = z.object({
  name: text.max(100, 'too_long'),
  email: text.max(254, 'too_long').pipe(z.email('invalid_email')),
  body: text.max(1000, 'too_long'),
});
