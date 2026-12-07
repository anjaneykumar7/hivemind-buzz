import type { ErrorResponse, OkResponse, StateResponse } from '../shared/api';

type ApiResult<T> = { ok: true; data: T } | { ok: false; message: string };

const call = async <T>(path: string, body?: unknown): Promise<ApiResult<T>> => {
  try {
    const res = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? null : JSON.stringify(body),
    });
    const json: unknown = await res.json();
    if (!res.ok) {
      const err = json as Partial<ErrorResponse>;
      return { ok: false, message: err.message ?? `Request failed (${res.status})` };
    }
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, message: 'Network hiccup. Try again.' };
  }
};

export const getState = () => call<StateResponse>('/api/state');
export const postAnswers = (answers: string[]) =>
  call<StateResponse>('/api/answer', { answers });
export const postShare = () => call<StateResponse>('/api/share', {});
export const postSuggest = (text: string) => call<OkResponse>('/api/suggest', { text });
