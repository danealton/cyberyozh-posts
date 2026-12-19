import { describe, expect, test } from 'vitest';
import { commentSchema } from './comments';

describe('commentSchema', () => {
  test('[AC-05.3] removes the spaces around every field', () => {
    expect(
      commentSchema.safeParse({
        name: '  Ann Lee  ',
        email: '  a@b.co  ',
        body: '  Nice post  ',
      }),
    ).toEqual({
      success: true,
      data: { name: 'Ann Lee', email: 'a@b.co', body: 'Nice post' },
    });
  });

  test('[AC-05.3] replaces every CRLF in the body with LF', () => {
    expect(
      commentSchema.safeParse({
        name: 'Ann Lee',
        email: 'a@b.co',
        body: 'a\r\nb\r\nc',
      }),
    ).toEqual({
      success: true,
      data: { name: 'Ann Lee', email: 'a@b.co', body: 'a\nb\nc' },
    });
  });

  test('[AC-05.3] replaces a CRLF inside the name with LF', () => {
    expect(
      commentSchema.safeParse({
        name: 'Ann\r\nLee',
        email: 'a@b.co',
        body: 'Nice post',
      }),
    ).toEqual({
      success: true,
      data: { name: 'Ann\nLee', email: 'a@b.co', body: 'Nice post' },
    });
  });
});
