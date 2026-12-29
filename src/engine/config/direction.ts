import type { Direction } from '../types';

/** What a studio asks of a film before anyone shoots it. Each one is worth something only to a film that can deliver it. */
export const DIRECTIONS: Record<Direction, { label: string; note: string }> = {
  balanced: { label: 'Balanced', note: 'No special instruction. Everyone does their job.' },
  commercial: { label: 'Commercial entertainment', note: 'Broad and quick on its feet. Crowds tend to like it more than critics do.' },
  artistic: { label: 'Artistic ambition', note: 'Takes risks with form. A strong director and script gain most, and some of the crowd is left behind.' },
  character: { label: 'Character driven', note: 'Time goes to performances instead of scale. It needs actors who can carry it.' },
  spectacle: { label: 'Spectacle', note: 'Built around what it looks like. It needs a full budget, and shows when it does not have one.' },
  filmmaker: { label: "Director's vision", note: 'The director decides. Directors like being asked, and the result is as good as they are.' },
};
export const DIRECTION_IDS = Object.keys(DIRECTIONS) as Direction[];
