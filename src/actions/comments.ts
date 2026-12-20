'use server';

import type { AddCommentState } from '@/actions/state';

export async function addComment(
  _postId: number,
  _prevState: AddCommentState,
  _formData: FormData,
): Promise<AddCommentState> {
  throw new Error('Not implemented');
}
