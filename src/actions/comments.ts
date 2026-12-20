'use server';

import { z } from 'zod';
import type { AddCommentState } from '@/actions/state';
import { commentSchema } from '@/domain/comments';
import { createComment } from '@/services/jsonplaceholder';

const formSchema = z.object({
  name: z.string(),
  email: z.string(),
  body: z.string(),
});

export async function addComment(
  postId: number,
  prevState: AddCommentState,
  formData: FormData,
): Promise<AddCommentState> {
  const { comments } = prevState;
  const values = formSchema.parse(Object.fromEntries(formData));
  const result = commentSchema.safeParse(values);
  if (!result.success) {
    const { fieldErrors } = z.flattenError(result.error);
    return { status: 'error', comments, values, fieldErrors };
  }
  await createComment(postId, result.data);
  return {
    status: 'ok',
    comments: [...comments, { key: crypto.randomUUID(), ...result.data }],
  };
}
