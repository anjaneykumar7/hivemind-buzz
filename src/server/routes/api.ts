import { Hono, type Context as HonoContext } from 'hono';
import { context, reddit } from '@devvit/web/server';
import type {
  AnswerRequest,
  ErrorResponse,
  OkResponse,
  StateResponse,
  SuggestRequest,
} from '../../shared/api';
import {
  GameError,
  buildState,
  dayForPost,
  shareAnswers,
  submitAnswers,
  suggestPrompt,
} from '../core/store';

export const api = new Hono();

const fail = (c: HonoContext, err: unknown) => {
  if (err instanceof GameError) {
    return c.json<ErrorResponse>({ type: 'error', message: err.message }, 400);
  }
  console.error('API error', err);
  return c.json<ErrorResponse>(
    { type: 'error', message: 'Something went wrong. Try again in a moment.' },
    500
  );
};

const who = async () => {
  const userId = context.userId;
  const username = context.username ?? (await reddit.getCurrentUsername()) ?? null;
  return { userId, username };
};

const needUser = async () => {
  const { userId, username } = await who();
  if (!userId || !username) throw new GameError('Log in to play Hivemind.');
  return { userId, username };
};

api.get('/state', async (c) => {
  try {
    const n = await dayForPost(context.postId);
    const { userId, username } = await who();
    return c.json<StateResponse>(await buildState(n, userId, username));
  } catch (err) {
    return fail(c, err);
  }
});

api.post('/answer', async (c) => {
  try {
    const { userId, username } = await needUser();
    const body = await c.req.json<AnswerRequest>();
    if (!Array.isArray(body.answers) || !body.answers.every((a) => typeof a === 'string')) {
      throw new GameError('Send 3 answers.');
    }
    const n = await dayForPost(context.postId);
    await submitAnswers(n, userId, username, body.answers);
    return c.json<StateResponse>(await buildState(n, userId, username));
  } catch (err) {
    return fail(c, err);
  }
});

api.post('/share', async (c) => {
  try {
    const { userId, username } = await needUser();
    const n = await dayForPost(context.postId);
    await shareAnswers(n, userId, username);
    return c.json<StateResponse>(await buildState(n, userId, username));
  } catch (err) {
    return fail(c, err);
  }
});

api.post('/suggest', async (c) => {
  try {
    const { userId, username } = await needUser();
    const body = await c.req.json<SuggestRequest>();
    const n = await dayForPost(context.postId);
    await suggestPrompt(n, userId, username, String(body.text ?? ''));
    return c.json<OkResponse>({ type: 'ok', message: 'Sent to the mods. Thanks!' });
  } catch (err) {
    return fail(c, err);
  }
});
