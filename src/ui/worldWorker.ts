import { newGame, type NewGameOptions } from '../engine/game';

/** Loads the starting world and founds the studio away from the page, which stays responsive on slow phones. */
self.onmessage = (e: MessageEvent<NewGameOptions>) => {
  try {
    self.postMessage({ state: JSON.stringify(newGame(e.data)) });
  } catch (err) {
    self.postMessage({ error: err instanceof Error ? err.message : 'The studio could not be founded.' });
  }
};
