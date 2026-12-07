/** "1 player", "2 players". */
export const plural = (n: number, one: string, many = `${one}s`): string =>
  `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** Capitalize the first letter for display ("milk" -> "Milk"). */
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
