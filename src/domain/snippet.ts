const LIMIT = 100;

export function snippet(text: string): string {
  if (text.length <= LIMIT) return text;
  const lastSpace = text.slice(0, LIMIT).lastIndexOf(' ');
  const end = lastSpace > 0 ? lastSpace : LIMIT - 1;
  return `${text.slice(0, end)}…`;
}
