export type DayStatus = 'open' | 'closed';

export type PostDataShape = {
  day: number;
  prompt: string;
};

export type ResultRow = {
  answer: string;
  count: number;
  pct: number;
  /** Index of the viewer's answer that matched this row, or null. */
  myIndex: number | null;
};

export type MyResult = {
  score: number;
  perAnswer: number[];
  /** "Top N%" of players for this day, 1-100 */
  topPct: number;
  players: number;
};

export type MeState = {
  username: string | null;
  played: boolean;
  answers: string[];
  shared: boolean;
  streak: number;
  best: number;
  total: number;
  flair: string;
};

export type StateResponse = {
  type: 'state';
  day: {
    num: number;
    prompt: string;
    author: string | null;
    status: DayStatus;
    closesAt: number;
  };
  players: number;
  hasSample: boolean;
  me: MeState;
  results: ResultRow[] | null;
  mine: MyResult | null;
  isToday: boolean;
  todayUrl: string | null;
};

export type AnswerRequest = { answers: string[] };
export type SuggestRequest = { text: string };

export type ErrorResponse = {
  type: 'error';
  message: string;
};

export type OkResponse = { type: 'ok'; message: string };
