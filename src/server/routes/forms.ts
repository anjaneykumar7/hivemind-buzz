import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { oldestPending, queuePrompt, removePending } from '../core/store';

type ReviewValues = { prompt?: string; decision?: string[] };
type AddValues = { prompt?: string };

export const forms = new Hono();

const cleanPrompt = (v: unknown): string =>
  typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, 100) : '';

forms.post('/review-submit', async (c) => {
  const { prompt, decision } = await c.req.json<ReviewValues>();
  const next = await oldestPending();
  if (!next) return c.json<UiResponse>({ showToast: 'Nothing left to review.' });
  await removePending(next.member);
  if (decision?.[0] === 'reject') {
    return c.json<UiResponse>({ showToast: 'Rejected.' });
  }
  const text = cleanPrompt(prompt) || next.q.prompt;
  await queuePrompt(text, next.q.author);
  return c.json<UiResponse>({
    showToast: { text: `Queued: ${text}`, appearance: 'success' },
  });
});

forms.post('/add-submit', async (c) => {
  const { prompt } = await c.req.json<AddValues>();
  const text = cleanPrompt(prompt);
  if (text.length < 8) return c.json<UiResponse>({ showToast: 'Prompt is too short.' });
  await queuePrompt(text, context.username ?? null);
  return c.json<UiResponse>({
    showToast: { text: `Queued: ${text}`, appearance: 'success' },
  });
});
