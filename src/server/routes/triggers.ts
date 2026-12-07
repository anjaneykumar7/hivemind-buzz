import { Hono } from 'hono';
import type { OnAppInstallRequest, TriggerResponse } from '@devvit/web/shared';
import { ensureStarted } from '../core/store';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    const input = await c.req.json<OnAppInstallRequest>();
    const postId = await ensureStarted();
    return c.json<TriggerResponse>({
      status: 'success',
      message: `Hivemind started with post ${postId} (trigger: ${input.type})`,
    });
  } catch (error) {
    console.error('install trigger failed', error);
    return c.json<TriggerResponse>({ status: 'error', message: 'Failed to start Hivemind' }, 400);
  }
});
