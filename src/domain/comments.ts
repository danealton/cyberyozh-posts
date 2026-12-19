import { z } from 'zod';

const text = z
  .string()
  .overwrite((value) => value.replaceAll('\r\n', '\n'))
  .trim()
  .min(1, 'required');

export const commentSchema = z.object({
  name: text,
  email: text.pipe(z.email('invalid_email')),
  body: text,
});
