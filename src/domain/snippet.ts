const LIMIT = 100;

export function snippet(text: string): string {
  if (text.length <= LIMIT) return text;
  const start = text.slice(0, LIMIT);
  return `${start.slice(0, start.lastIndexOf(' '))}…`;
}
