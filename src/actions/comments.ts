'use server';

import type { AddCommentState } from '@/actions/state';
import { commentSchema } from '@/domain/comments';
import { createComment } from '@/services/jsonplaceholder';

export async function addComment(
  postId: number,
  prevState: AddCommentState,
  formData: FormData,
): Promise<AddCommentState> {
  const values = commentSchema.parse(Object.fromEntries(formData));
  await createComment(postId, values);
  return {
    status: 'ok',
    comments: [...prevState.comments, { key: crypto.randomUUID(), ...values }],
  };
}
