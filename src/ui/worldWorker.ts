import { buildWorld, type NewGameOptions } from '../engine/game';

self.onmessage = (e: MessageEvent<NewGameOptions>) => {
  try {
    const it = buildWorld(e.data);
    for (;;) {
      const r = it.next();
      if (r.done) {
        self.postMessage({ state: JSON.stringify(r.value) });
        return;
      }
      self.postMessage({ progress: r.value });
    }
  } catch (err) {
    self.postMessage({ error: err instanceof Error ? err.message : 'World building failed.' });
  }
};
