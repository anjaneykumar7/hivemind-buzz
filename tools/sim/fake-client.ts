/**
 * Stand-in for `@devvit/web/client` in the local preview (tools/sim). Toasts
 * render like Reddit's, and navigation stays inside the preview.
 */

type ToastInput = string | { text: string; appearance?: 'neutral' | 'success' };

export const context: { postData: Record<string, unknown> | undefined } = { postData: undefined };

export const showToast = (t: ToastInput): void => {
  const { text, appearance } = typeof t === 'string' ? { text: t, appearance: 'neutral' } : t;
  const el = document.createElement('div');
  el.textContent = text;
  el.setAttribute('role', 'status');
  el.style.cssText = [
    'position:fixed',
    'left:50%',
    'bottom:24px',
    'transform:translateX(-50%)',
    'max-width:90vw',
    'padding:10px 16px',
    'border-radius:999px',
    'font:600 14px system-ui,sans-serif',
    'z-index:9999',
    `background:${appearance === 'success' ? '#0a7d33' : '#1a1a1b'}`,
    'color:#fff',
    'box-shadow:0 4px 16px rgba(0,0,0,.3)',
  ].join(';');
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
};

/** Reddit post URLs map back to the preview: /game.html?post=<id>. */
export const navigateTo = (url: string): void => {
  const id = /comments\/([a-z0-9]+)/i.exec(url)?.[1];
  const q = new URLSearchParams(location.search);
  if (id) q.set('post', `t3_${id}`);
  location.href = `/game.html?${q}`;
};

export const requestExpandedMode = (_e: unknown, entry: string): void => {
  // Inside the preview's feed iframe, open the game in the top window.
  window.top!.location.href = `/${entry}.html${location.search}`;
};
