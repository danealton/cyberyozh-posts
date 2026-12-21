import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { COMMENT_LIMITS } from '@/domain/comments';

type CommentFieldProps = {
  name: keyof typeof COMMENT_LIMITS;
  defaultValue?: string;
  errorCode?: string;
  readOnly: boolean;
};

export function CommentField({
  name,
  defaultValue,
  errorCode,
  readOnly,
}: CommentFieldProps) {
  const t = useTranslations('Comments');
  // Next.js keeps the forms of visited posts in the document.
  const id = useId();
  const errorId = `${id}-error`;
  const props = {
    id,
    name,
    readOnly,
    defaultValue,
    maxLength: COMMENT_LIMITS[name],
    'aria-required': true,
    'aria-invalid': errorCode !== undefined,
    'aria-describedby': errorCode && errorId,
  };
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {t(name)}
      </label>
      {name === 'body' ? (
        <Textarea {...props} />
      ) : (
        <Input
          {...props}
          type={name === 'email' ? 'email' : 'text'}
          autoComplete={name}
        />
      )}
      {errorCode && (
        <p id={errorId} className="text-sm text-destructive">
          {/* The codes of `commentSchema`. */}
          {t(
            `errors.${errorCode as 'required' | 'too_long' | 'invalid_email'}`,
          )}
        </p>
      )}
    </div>
  );
}
