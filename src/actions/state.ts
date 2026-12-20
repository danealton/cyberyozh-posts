export type AddedComment = {
  key: string;
  name: string;
  email: string;
  body: string;
};
type CommentValues = { name: string; email: string; body: string };
type FieldErrors = Partial<Record<keyof CommentValues, string[]>>;

export type AddCommentState =
  | { status: 'idle'; comments: AddedComment[] }
  | { status: 'ok'; comments: AddedComment[] }
  | {
      status: 'error';
      comments: AddedComment[];
      values: CommentValues;
      fieldErrors: FieldErrors;
    }
  | {
      status: 'error';
      comments: AddedComment[];
      values: CommentValues;
      code: 'request_failed';
    };

export const initialState: AddCommentState = { status: 'idle', comments: [] };
