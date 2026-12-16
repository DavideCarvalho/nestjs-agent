import 'reflect-metadata';
import { afterEach } from 'vitest';

// The dashboard keeps its filters in the URL hash (`#/reliability?status=failed`). The test
// environment keeps one `location` per file, so reset it after each test: a filter left by one test
// must not open the next one filtered. (Node-environment specs have no `window`.)
afterEach(() => {
  if (typeof window !== 'undefined') window.history.replaceState(null, '', '/');
});

// Vitest 5 cannot convert a jsdom 31 Blob to a Node Blob inside URL.createObjectURL (its jsdom
// integration no longer finds jsdom's internal Blob impl). The object URL string is all the DOM
// APIs and our preview code need, so give jsdom environments a deterministic stub.
if (typeof window !== 'undefined' && typeof URL !== 'undefined') {
  let sequence = 0;
  URL.createObjectURL = () => `blob:vitest/${++sequence}`;
  URL.revokeObjectURL = () => undefined;
}
