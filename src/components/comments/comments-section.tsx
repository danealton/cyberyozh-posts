'use client';

import { useTranslations } from 'next-intl';
import {
  type FormEvent,
  startTransition,
  useActionState,
  useEffect,
  useOptimistic,
  useRef,
} from 'react';
import { requestFormReset } from 'react-dom';
import { toast } from 'sonner';
import {
  type AddCommentState,
  commentValuesSchema,
  initialState,
} from '@/actions/state';
import { CommentField } from '@/components/comments/comment-field';
import { CommentItem } from '@/components/comments/comment-item';
import { Button } from '@/components/ui/button';
import { type Comment, commentSchema } from '@/domain/comments';

type AddedComment = AddCommentState['comments'][number];
type CommentAction = (
  prevState: AddCommentState,
  formData: FormData,
) => Promise<AddCommentState>;
type CommentsSectionProps = {
  /**
   * `addComment` with the post ID, bound in a Server Component. With `bind`
   * here, a submission without JavaScript renders this component on the server
   * in an endless loop: React waits for a promise that every render recreates.
   */
  action: CommentAction;
  initialComments: Comment[];
};

/** Keeps the form when the application itself does not answer. */
function withNetworkErrors(action: CommentAction): CommentAction {
  return async (prevState, formData) => {
    try {
      return await action(prevState, formData);
    } catch {
      return {
        status: 'error',
        comments: prevState.comments,
        values: commentValuesSchema.parse(Object.fromEntries(formData)),
        code: 'request_failed',
      };
    }
  };
}

export function CommentsSection({
  action,
  initialComments,
}: CommentsSectionProps) {
  const t = useTranslations('Comments');
  const formRef = useRef<HTMLFormElement>(null);
  const reportedState = useRef(initialState);
  const [state, submit, isPending] = useActionState(
    // The server needs the action itself: the HTML of the form refers to it.
    typeof window === 'undefined' ? action : withNetworkErrors(action),
    initialState,
  );
  const [added, addOptimistic] = useOptimistic(
    state.comments,
    (comments, comment: AddedComment) => [...comments, comment],
  );
  const values = state.status === 'error' ? state.values : undefined;
  const fieldErrors =
    state.status === 'error' && 'fieldErrors' in state
      ? state.fieldErrors
      : undefined;

  useEffect(() => {
    // Next.js keeps a page that the visitor has left and runs its effects again
    // on return, but the result has already been reported.
    if (reportedState.current === state) return;
    reportedState.current = state;
    if (state.status === 'ok') toast.success(t('added'));
    if (state.status !== 'error') return;
    if ('code' in state) toast.error(t('requestFailed'));
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus();
  }, [state, t]);

  // Without JavaScript the browser sends the form to `action` instead.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const comment = commentSchema.safeParse(Object.fromEntries(formData));
    // Not by ID: a new notification with the ID of a closing one is lost.
    toast.dismiss();
    startTransition(() => {
      if (comment.success) addOptimistic({ key: 'pending', ...comment.data });
      submit(formData);
      requestFormReset(form);
    });
  }

  return (
    <>
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-medium">
          {t('count', { count: initialComments.length + added.length })}
        </h2>
        <ul className="flex flex-col gap-4">
          {initialComments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} />
          ))}
          {added.map((comment) => (
            <CommentItem key={comment.key} comment={comment} />
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-medium">{t('add')}</h2>
        <form
          ref={formRef}
          action={submit}
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-4"
        >
          {(['name', 'email', 'body'] as const).map((name) => (
            <CommentField
              key={name}
              name={name}
              defaultValue={values?.[name]}
              errorCode={fieldErrors?.[name]?.[0]}
              // The answer resets the form, with any text typed meanwhile.
              readOnly={isPending}
            />
          ))}
          {state.status === 'error' && 'code' in state && (
            // With JavaScript there is a notification instead.
            <noscript>
              <p className="text-sm text-destructive">{t('requestFailed')}</p>
            </noscript>
          )}
          <Button
            type="submit"
            size="lg"
            className="self-start data-disabled:opacity-50"
            disabled={isPending}
            // Otherwise the button loses the keyboard focus while it sends.
            focusableWhenDisabled
          >
            {t('submit')}
          </Button>
        </form>
      </section>
    </>
  );
}
