import { useEffect, useRef, useState, type FormEvent } from 'react';
import { checkAnswers } from '../../shared/normalize';
import type { StateResponse } from '../../shared/api';
import { cap, plural } from '../format';

const pad = (n: number) => String(n).padStart(2, '0');

export const Countdown = ({ to }: { to: number }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((to - now) / 1000));
  // The midnight job can take a minute; don't sit on 00:00:00.
  if (s === 0) return <>Any moment</>;
  return (
    <>
      {pad(Math.floor(s / 3600))}:{pad(Math.floor((s % 3600) / 60))}:{pad(s % 60)}
    </>
  );
};

type AnswerProps = {
  state: StateResponse;
  busy: boolean;
  serverError: string | null;
  onSubmit: (answers: string[]) => void;
};

export const AnswerScreen = ({ state, busy, serverError, onSubmit }: AnswerProps) => {
  const [vals, setVals] = useState(['', '', '']);
  const refs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];
  const filled = vals.every((v) => v.trim());
  const shownProblem = filled ? checkAnswers(vals) : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!filled || shownProblem || busy) return;
    onSubmit(vals.map((v) => v.trim()));
  };

  return (
    <form className="screen" onSubmit={submit}>
      <div className="eyebrow">#{state.day.num} · think like the hive</div>
      <h1 className="prompt">{state.day.prompt}</h1>
      <div className="cells">
        {vals.map((v, i) => (
          <label key={i} className={`answer${shownProblem?.index === i ? ' bad' : ''}`}>
            <span className="n">{i + 1}</span>
            <input
              ref={refs[i]}
              autoFocus={i === 0}
              value={v}
              maxLength={30}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint={i < 2 ? 'next' : 'done'}
              aria-label={`Answer ${i + 1}`}
              onChange={(e) => setVals(vals.map((x, j) => (j === i ? e.target.value : x)))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && i < 2) {
                  e.preventDefault();
                  refs[i + 1]?.current?.focus();
                }
              }}
            />
          </label>
        ))}
      </div>
      <div className="msg" role="alert">
        {shownProblem?.message ?? serverError ?? ''}
      </div>
      <button className="btn" disabled={!filled || !!shownProblem || busy}>
        {busy ? 'Locking in…' : 'Lock in my answers'}
      </button>
      <div className="note">One play per day. One or two words work best.</div>
    </form>
  );
};

type LockedProps = {
  state: StateResponse;
  busy: boolean;
  onShare: () => void;
  onSuggest: (text: string) => Promise<string>;
};

export const LockedScreen = ({ state, busy, onShare, onSuggest }: LockedProps) => {
  const [idea, setIdea] = useState('');
  const [ideaMsg, setIdeaMsg] = useState('');
  return (
    <div className="screen">
      <div className="eyebrow">Locked in · #{state.day.num}</div>
      <h1 className="prompt">{state.day.prompt}</h1>
      <div className="chips">
        {state.me.answers.map((a) => (
          <span key={a} className="chip">
            {a}
          </span>
        ))}
      </div>
      <div className="stats">
        <div>
          <b>{state.me.streak}</b>
          <span>day streak</span>
        </div>
        <div>
          <b>
            <Countdown to={state.day.closesAt} />
          </b>
          <span>until reveal</span>
        </div>
        <div>
          <b>{state.players.toLocaleString()}</b>
          <span>{state.players === 1 ? 'player' : 'players'}</span>
        </div>
      </div>
      <button className="btn" onClick={onShare} disabled={busy || state.me.shared}>
        {state.me.shared ? '✓ Shared to the comments' : 'Share my answers in the comments'}
      </button>
      <form
        className="suggest"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!idea.trim()) return;
          const m = await onSuggest(idea);
          setIdeaMsg(m);
          if (m.startsWith('Sent')) setIdea('');
        }}
      >
        <input
          value={idea}
          maxLength={100}
          placeholder="Suggest a future prompt: Name something…"
          aria-label="Suggest a prompt"
          onChange={(e) => setIdea(e.target.value)}
        />
        <button className="ghost" disabled={busy}>
          Send
        </button>
      </form>
      <div className="note">{ideaMsg || `Your flair: ${state.me.flair}. Results reveal at 00:00 UTC.`}</div>
    </div>
  );
};

type RevealProps = { state: StateResponse; onToday: () => void };

export const RevealScreen = ({ state, onToday }: RevealProps) => {
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(t);
  }, []);
  const rows = state.results ?? [];
  const max = rows[0]?.pct || 1;
  const mine = state.mine;

  return (
    <div className="screen">
      <div className="eyebrow">The hive has spoken · #{state.day.num}</div>
      <h1 className="prompt small">{state.day.prompt}</h1>
      {mine ? (
        <div className="stats">
          <div>
            <b>{mine.score}</b>
            <span>points</span>
          </div>
          <div>
            <b>Top {mine.topPct}%</b>
            <span>of {plural(mine.players, 'player')}</span>
          </div>
          <div>
            <b>{state.me.streak}</b>
            <span>day streak</span>
          </div>
        </div>
      ) : (
        <div className="note">You didn't play this one. Today's prompt is open.</div>
      )}
      <ol className="bars">
        {rows.map((r, i) => {
          const mi = r.myIndex ?? -1;
          return (
            <li key={r.answer} className={`bar${mi >= 0 ? ' me' : ''}`}>
              <i style={{ width: grown ? `${Math.max(6, (r.pct / max) * 100)}%` : '0%' }} />
              <span>
                {i + 1}. {cap(r.answer)}
              </span>
              <em>
                {r.pct}%{mi >= 0 && mine ? ` · +${mine.perAnswer[mi] ?? 0}` : ''}
              </em>
            </li>
          );
        })}
      </ol>
      {rows.length === 0 && <div className="note">Not enough answers to show a board yet.</div>}
      {mine && (
        <div className="note">
          Your answers:{' '}
          {state.me.answers.map((a, i) => `${a} +${mine.perAnswer[i] ?? 0}`).join(' · ')}
          {state.hasSample ? '. Board includes launch sample answers.' : ''}
        </div>
      )}
      {state.todayUrl && (
        <button className="btn" onClick={onToday}>
          Play today's prompt
        </button>
      )}
    </div>
  );
};
