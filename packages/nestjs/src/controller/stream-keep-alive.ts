import type { Response } from 'express';

/** How often a silent SSE stream writes a comment, unless `streamKeepAliveMs` says otherwise. */
export const DEFAULT_STREAM_KEEPALIVE_MS = 15_000;

/**
 * Write an SSE comment (`: keepalive`) on `res` every `everyMs` while it is open, so a proxy or
 * load balancer that closes idle connections does not cut the stream while a long tool call runs.
 * Returns the function that stops it. `everyMs` 0 writes none. SSE clients ignore comments.
 */
export function startStreamKeepAlive(res: Response, everyMs: number | undefined): () => void {
  const ms = everyMs ?? DEFAULT_STREAM_KEEPALIVE_MS;
  if (ms <= 0) return () => {};
  const timer = setInterval(() => {
    if (!res.writableEnded) res.write(': keepalive\n\n');
  }, ms);
  timer.unref?.();
  return () => clearInterval(timer);
}
