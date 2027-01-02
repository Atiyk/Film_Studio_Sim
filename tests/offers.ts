import { rngFor } from '../src/engine/core';
import { makeProperty, offerProperty } from '../src/engine/systems/properties';
import type { GameState, Property } from '../src/engine/types';

/** A script at the player's door, made to order. */
export function onOffer(s: GameState, want: Partial<Property> = {}, kind: Property['kind'] = 'screenplay'): { id: number; p: Property } {
  const rng = rngFor(s, 'offers');
  const p = Object.assign(makeProperty(s, rng, { kind }), want);
  return { id: offerProperty(s, rng, p).id, p };
}
