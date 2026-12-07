/**
 * Answer normalization shared by client (instant duplicate checks) and
 * server (counting). Keep it pure and deterministic.
 */

const ARTICLES = /^(a|an|the|my|your|some) /;

/** Blocked anywhere, even inside another word or with spaces removed. */
const BLOCK_ANYWHERE = ['fuck', 'shit', 'cunt', 'nigg', 'fagg', 'retard'];

/**
 * Blocked only as whole words: as substrings these hit innocent answers
 * ("grapes", "therapist", "drapes", "skyscraper").
 */
const BLOCK_WORDS = /\b(rape[sd]?|raping|rapist|fags?|nazis?|kys)\b/;

/** Lowercase, strip punctuation and emoji, collapse spaces, drop articles. */
export const cleanAnswer = (raw: string): string => {
  let k = raw
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[’']/g, "'")
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  k = k.replace(ARTICLES, '');
  return k;
};

/**
 * Simple English singular: keys -> key, boxes -> box, cherries -> cherry.
 * "-ie" words share the "-y" key so cookie and cookies (both "cooky") match,
 * like cherry and cherries. Keys are internal; players see what they typed.
 */
export const singular = (k: string): string => {
  if (k.length <= 3) return k;
  if (/ies$/.test(k)) return k.length <= 4 ? k.slice(0, -1) : k.replace(/ies$/, 'y');
  if (/ie$/.test(k)) return k.replace(/ie$/, 'y');
  if (/(ch|sh|x|ss)es$/.test(k)) return k.replace(/es$/, '');
  if (/[^s]s$/.test(k)) return k.slice(0, -1);
  return k;
};

/**
 * Canonical key for an answer. Aliases map common variants to one key
 * (e.g. "car keys" -> "keys"); they are written per prompt.
 */
export const answerKey = (
  raw: string,
  aliases: Record<string, string> = {}
): string => {
  const k = cleanAnswer(raw);
  if (aliases[k]) return aliases[k];
  const s = singular(k);
  if (aliases[s]) return aliases[s];
  return s;
};

/** True if the text contains a blocked word (spaces and punctuation ignored). */
export const isBlocked = (raw: string): boolean => {
  const clean = cleanAnswer(raw);
  const squashed = clean.replace(/[\s']/g, '');
  return BLOCK_ANYWHERE.some((b) => squashed.includes(b)) || BLOCK_WORDS.test(clean);
};

export type AnswerProblem = { index: number; message: string };

/** Validate a set of 3 answers. Returns the first problem, or null. */
export const checkAnswers = (
  raws: string[],
  aliases: Record<string, string> = {}
): AnswerProblem | null => {
  if (raws.length !== 3) return { index: 0, message: 'Give exactly 3 answers.' };
  const keys: string[] = [];
  for (let i = 0; i < raws.length; i++) {
    const raw = (raws[i] ?? '').trim();
    const k = answerKey(raw, aliases);
    if (k.length < 2) {
      return { index: i, message: 'Answers need at least 2 letters.' };
    }
    if (raw.length > 30) {
      return { index: i, message: 'Keep answers under 30 characters.' };
    }
    if (isBlocked(raw)) {
      return { index: i, message: "Let's keep the hive friendly. Try another answer." };
    }
    const dup = keys.indexOf(k);
    if (dup !== -1) {
      return {
        index: i,
        message: `"${raw}" counts the same as "${(raws[dup] ?? '').trim()}". Pick 3 different answers.`,
      };
    }
    keys.push(k);
  }
  return null;
};
