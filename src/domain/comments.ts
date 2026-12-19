import { z } from 'zod';

const text = z
  .string()
  .overwrite((value) => value.replaceAll('\r\n', '\n'))
  .trim()
  .min(1, 'required');

export const commentSchema = z.object({ name: text, email: text, body: text });
