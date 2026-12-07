import './index.css';

import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { navigateTo, showToast } from '@devvit/web/client';
import type { StateResponse } from '../shared/api';
import { getState, postAnswers, postShare, postSuggest } from './api';
import { AnswerScreen, LockedScreen, RevealScreen } from './components/Screens';

const NEW_FLAIR_AT = new Set([3, 7, 14, 30]);

export const App = () => {
  const [state, setState] = useState<StateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await getState();
    if (r.ok) {
      setState(r.data);
      setError(null);
    } else setError(r.message);
  }, []);

  useEffect(() => {
    let alive = true;
    void getState().then((r) => {
      if (!alive) return;
      if (r.ok) setState(r.data);
      else setError(r.message);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!state) {
    return (
      <main className="game">
        <div className="screen center">
          {error ? (
            <>
              <p className="msg">{error}</p>
              <button className="btn" onClick={() => void load()}>
                Try again
              </button>
            </>
          ) : (
            <div className="loader" aria-label="Loading" />
          )}
        </div>
      </main>
    );
  }

  const submit = async (answers: string[]) => {
    setBusy(true);
    const r = await postAnswers(answers);
    setBusy(false);
    if (!r.ok) {
      setError(r.message);
      return;
    }
    setError(null);
    setState(r.data);
    const s = r.data.me.streak;
    if (NEW_FLAIR_AT.has(s)) {
      showToast({ text: `New flair unlocked: ${r.data.me.flair}`, appearance: 'success' });
    } else {
      showToast('Locked in. See you at the reveal');
    }
  };

  const share = async () => {
    setBusy(true);
    const r = await postShare();
    setBusy(false);
    if (r.ok) {
      setState(r.data);
      showToast({ text: 'Posted to the comments', appearance: 'success' });
    } else showToast(r.message);
  };

  const suggest = async (text: string) => {
    const r = await postSuggest(text);
    return r.ok ? r.data.message : r.message;
  };

  const goToday = () => {
    if (state.todayUrl) navigateTo(state.todayUrl);
  };

  let screen;
  if (state.day.status === 'closed') {
    screen = <RevealScreen state={state} onToday={goToday} />;
  } else if (!state.me.username) {
    screen = (
      <div className="screen center">
        <h1 className="prompt">{state.day.prompt}</h1>
        <p className="note">Log in to Reddit to play today's Hivemind.</p>
      </div>
    );
  } else if (state.me.played) {
    screen = <LockedScreen state={state} busy={busy} onShare={share} onSuggest={suggest} />;
  } else {
    screen = <AnswerScreen state={state} busy={busy} serverError={error} onSubmit={submit} />;
  }

  return (
    <main className="game">
      {screen}
      {state.day.author && <div className="credit">Prompt by u/{state.day.author}</div>}
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
