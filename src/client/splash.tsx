import './index.css';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { context, requestExpandedMode } from '@devvit/web/client';
import type { StateResponse } from '../shared/api';
import { getState } from './api';
import { Hive } from './components/Hive';

const initialPrompt = (): string => {
  const p = context.postData?.['prompt'];
  return typeof p === 'string' ? p : '';
};

export const Splash = () => {
  const [state, setState] = useState<StateResponse | null>(null);

  useEffect(() => {
    void getState().then((r) => {
      if (r.ok) setState(r.data);
    });
  }, []);

  const prompt = state?.day.prompt ?? initialPrompt();
  const closed = state?.day.status === 'closed';
  const played = state?.me.played ?? false;
  const label = closed ? 'See the reveal' : played ? "You're locked in" : 'Play: give 3 answers';
  const count = state?.players ?? 0;
  const hiveLabel = closed
    ? count === 1
      ? 'mind played'
      : 'minds played'
    : count === 0
      ? 'be the first mind'
      : count === 1
        ? 'mind so far'
        : 'minds so far';

  return (
    <main className="game splash">
      <div className="screen">
        <div className="eyebrow">
          {closed ? 'Results are in' : "Today's prompt"}
          {state ? ` · #${state.day.num}` : ''}
        </div>
        <h1 className="prompt">{prompt || 'Hivemind'}</h1>
        <Hive count={count} label={hiveLabel} />
        <button className="btn" onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}>
          {label}
        </button>
        <div className="note">Match the most popular answers. Results reveal at 00:00 UTC.</div>
      </div>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
