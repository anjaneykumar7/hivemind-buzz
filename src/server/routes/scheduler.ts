import { Hono } from 'hono';
import type { TaskRequest, TaskResponse } from '@devvit/web/server';
import { scheduledRollover } from '../core/store';

export const scheduler = new Hono();

/** Runs daily at 00:00 UTC (see devvit.json). */
scheduler.post('/daily-rollover', async (c) => {
  const task = await c.req.json<TaskRequest>();
  try {
    const postId = await scheduledRollover();
    console.log(
      postId
        ? `[${task.name}] new day post ${postId}`
        : `[${task.name}] today is not due yet (a mod rolled over recently); skipped`
    );
  } catch (error) {
    console.error(`[${task.name}] rollover failed`, error);
  }
  return c.json<TaskResponse>({});
});
