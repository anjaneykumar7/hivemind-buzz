import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import {
  ensureStarted,
  oldestPending,
  pendingCount,
  postUrl,
  rollover,
} from '../core/store';

export const menu = new Hono();

menu.post('/start', async (c) => {
  try {
    const postId = await ensureStarted();
    return c.json<UiResponse>({ navigateTo: postUrl(postId) });
  } catch (error) {
    console.error('start failed', error);
    return c.json<UiResponse>({ showToast: 'Could not create the Hivemind post' }, 400);
  }
});

menu.post('/force-rollover', async (c) => {
  try {
    const postId = await rollover();
    return c.json<UiResponse>({
      showToast: { text: 'Day closed. New prompt is live.', appearance: 'success' },
      navigateTo: postUrl(postId),
    });
  } catch (error) {
    console.error('force rollover failed', error);
    return c.json<UiResponse>({ showToast: 'Rollover failed. Check the logs.' }, 400);
  }
});

menu.post('/review-prompts', async (c) => {
  const next = await oldestPending();
  if (!next) return c.json<UiResponse>({ showToast: 'No suggested prompts waiting.' });
  const left = await pendingCount();
  return c.json<UiResponse>({
    showForm: {
      name: 'reviewPrompt',
      form: {
        title: `Suggested by u/${next.q.author ?? 'unknown'}`,
        description: `${left} waiting. Edit the wording if needed before approving.`,
        acceptLabel: 'Save decision',
        fields: [
          { type: 'string', name: 'prompt', label: 'Prompt', required: true },
          {
            type: 'select',
            name: 'decision',
            label: 'Decision',
            options: [
              { label: 'Approve and queue', value: 'approve' },
              { label: 'Reject', value: 'reject' },
            ],
          },
        ],
      },
      data: { prompt: next.q.prompt, decision: ['approve'] },
    },
  });
});

menu.post('/add-prompt', async (c) => {
  return c.json<UiResponse>({
    showForm: {
      name: 'addPrompt',
      form: {
        title: 'Queue a Hivemind prompt',
        description: 'Queued prompts run before the starter bank, oldest first.',
        acceptLabel: 'Queue it',
        fields: [{ type: 'string', name: 'prompt', label: 'Prompt', required: true }],
      },
    },
  });
});
