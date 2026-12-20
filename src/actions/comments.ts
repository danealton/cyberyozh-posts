'use server';

import { z } from 'zod';
import {
  type AddCommentState,
  addCommentStateSchema,
  commentValuesSchema,
} from '@/actions/state';
import { commentSchema } from '@/domain/comments';
import { createComment } from '@/services/jsonplaceholder';

const postIdSchema = z.number().int().positive();

export async function addComment(
  postId: number,
  prevState: AddCommentState,
  formData: FormData,
): Promise<AddCommentState> {
  const id = postIdSchema.parse(postId);
  const { comments } = addCommentStateSchema.parse(prevState);
  const values = commentValuesSchema.parse(Object.fromEntries(formData));
  const result = commentSchema.safeParse(values);
  if (!result.success) {
    const { fieldErrors } = z.flattenError(result.error);
    return { status: 'error', comments, values, fieldErrors };
  }
  try {
    await createComment(id, result.data);
  } catch {
    return { status: 'error', comments, values, code: 'request_failed' };
  }
  return {
    status: 'ok',
    comments: [...comments, { key: crypto.randomUUID(), ...result.data }],
  };
}
