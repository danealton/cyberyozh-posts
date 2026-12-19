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

  test.each([
    {
      label: 'a name of 101 characters',
      field: 'name',
      value: 'a'.repeat(101),
    },
    {
      label: 'a valid email of 255 characters',
      field: 'email',
      value: `${'a'.repeat(250)}@b.co`,
    },
    {
      label: 'a malformed email of 255 characters',
      field: 'email',
      value: 'x'.repeat(255),
    },
    {
      label: 'a body of 1001 characters',
      field: 'body',
      value: 'a'.repeat(1001),
    },
  ])('[AC-05.3] returns only too_long for $label', ({ field, value }) => {
    const { error } = commentSchema.safeParse({
      name: 'Ann Lee',
      email: 'a@b.co',
      body: 'Nice post',
      [field]: value,
    });
    expect(error && z.flattenError(error).fieldErrors).toEqual({
      [field]: ['too_long'],
    });
  });

  test.each([
    {
      label: 'a name of 100 characters',
      field: 'name',
      value: 'a'.repeat(100),
    },
    {
      label: 'an email of 254 characters',
      field: 'email',
      value: `${'a'.repeat(249)}@b.co`,
    },
    {
      label: 'a body of 1000 characters',
      field: 'body',
      value: 'a'.repeat(1000),
    },
  ])('[AC-05.3] accepts $label', ({ field, value }) => {
    const values = {
      name: 'Ann Lee',
      email: 'a@b.co',
      body: 'Nice post',
      [field]: value,
    };
    expect(commentSchema.safeParse(values)).toEqual({
      success: true,
      data: values,
    });
  });

  test('[AC-05.3] counts a CRLF in the body as one character of the limit', () => {
    const start = 'a'.repeat(499);
    const end = 'a'.repeat(500);
    expect(
      commentSchema.safeParse({
        name: 'Ann Lee',
        email: 'a@b.co',
        body: `${start}\r\n${end}`,
      }),
    ).toEqual({
      success: true,
      data: { name: 'Ann Lee', email: 'a@b.co', body: `${start}\n${end}` },
    });
  });

  test('[AC-05.3] does not count the spaces around the body towards the limit', () => {
    const body = 'a'.repeat(1000);
    expect(
      commentSchema.safeParse({
        name: 'Ann Lee',
        email: 'a@b.co',
        body: ` ${body} `,
      }),
    ).toEqual({
      success: true,
      data: { name: 'Ann Lee', email: 'a@b.co', body },
    });
  });
});
