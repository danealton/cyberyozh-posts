import { describe, expect, test } from 'vitest';
import { z } from 'zod';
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

  test.each([
    { name: '', email: '', body: '' },
    { name: ' ', email: '  ', body: ' \r\n ' },
  ])('[AC-05.3] returns only required for every field of %j', (values) => {
    const { error } = commentSchema.safeParse(values);
    expect(error && z.flattenError(error).fieldErrors).toEqual({
      name: ['required'],
      email: ['required'],
      body: ['required'],
    });
  });

  test('[AC-05.3] accepts a name and a body of one character', () => {
    const values = { name: 'A', email: 'a@b.co', body: 'x' };
    expect(commentSchema.safeParse(values)).toEqual({
      success: true,
      data: values,
    });
  });

  test('[AC-05.3] returns only invalid_email for a malformed email', () => {
    const { error } = commentSchema.safeParse({
      name: 'Ann Lee',
      email: 'x',
      body: 'Nice post',
    });
    expect(error && z.flattenError(error).fieldErrors).toEqual({
      email: ['invalid_email'],
    });
  });
});
