const LIMIT = 100;

export function snippet(text: string): string {
  const line = text.replace(/\s+/g, ' ');
  if (line.length <= LIMIT) return line;
  const lastSpace = line.slice(0, LIMIT).lastIndexOf(' ');
  const end = lastSpace > 0 ? lastSpace : LIMIT - 1;
  return `${line.slice(0, end)}…`;
}
