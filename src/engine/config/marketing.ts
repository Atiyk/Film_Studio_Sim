import type { Angle, Channel } from '../types';

export interface ChannelDef {
  label: string;
  note: string;
  /** Reach across audience segments: Families, Teens, Date night, Thrill, Horror, Grown-ups, Cinephiles, Event. */
  seg: number[];
  /** Spend, in North American dollars, where the channel starts to run out of new people. */
  depth: number;
  /** Effect on interest as well as awareness. */
  persuasion: number;
}
export const CHANNELS: Record<Channel, ChannelDef> = {
  social: { label: 'Social media', note: 'Teens, horror and date-night crowds. Cheap to start, tops out early.', seg: [0.5, 1.6, 1.3, 1.1, 1.5, 0.5, 0.9, 1], depth: 7e6, persuasion: 0.5 },
  digital: { label: 'Digital ads', note: 'Precise at any size.', seg: [0.9, 1.1, 1.1, 1.1, 1.2, 0.9, 1, 1], depth: 12e6, persuasion: 0.3 },
  tv: { label: 'Television', note: 'Broad reach for families and grown-ups. Needs real money.', seg: [1.4, 0.6, 1, 1.1, 0.6, 1.5, 0.7, 1.4], depth: 34e6, persuasion: 0.45 },
  trailers: { label: 'Theatrical trailers', note: 'Reaches people who already go to the movies.', seg: [1.1, 1.1, 1.1, 1.3, 1.2, 1, 1.2, 1.4], depth: 6e6, persuasion: 0.9 },
  outdoor: { label: 'Outdoor', note: 'Makes a film feel like an event.', seg: [1, 0.9, 1, 1, 0.7, 1, 0.7, 1.4], depth: 14e6, persuasion: 0.25 },
  press: { label: 'Press and publicity', note: 'Works for good reviews, serious subjects and talked-about casts.', seg: [0.5, 0.4, 0.9, 0.7, 0.7, 1.5, 1.9, 0.6], depth: 4e6, persuasion: 0.8 },
  previews: { label: 'Preview screenings', note: 'Word of mouth before opening. Only helps if people like the film.', seg: [0.9, 0.9, 1, 0.9, 1.2, 1.2, 1.4, 0.6], depth: 2.5e6, persuasion: 1.2 },
  talent: { label: 'Talent interviews', note: 'Depends on how famous, charming and willing your cast is.', seg: [0.8, 1.2, 1.3, 0.9, 0.8, 1.2, 0.8, 1.1], depth: 5e6, persuasion: 0.7 },
};
export const CHANNEL_IDS = Object.keys(CHANNELS) as Channel[];

export const ANGLES: Record<Angle, { label: string; note: string }> = {
  humor: { label: 'Humor', note: 'Sell the laughs.' },
  action: { label: 'Action', note: 'Sell the set pieces.' },
  romance: { label: 'Romance', note: 'Sell the couple.' },
  emotion: { label: 'Emotional story', note: 'Sell the feeling.' },
  suspense: { label: 'Suspense', note: 'Sell the dread and the question.' },
  star: { label: 'Star power', note: 'Sell the names on the poster.' },
  spectacle: { label: 'Spectacle', note: 'Sell the scale.' },
  acclaim: { label: 'Critical acclaim', note: 'Sell the reviews.' },
  franchise: { label: 'Franchise', note: 'Sell the return.' },
};
/** Whom each pitch speaks to, by audience segment, around 1. */
export const ANGLE_SEG: Record<Angle, number[]> = {
  humor: [1.1, 1.15, 1.15, 0.95, 0.85, 0.95, 0.85, 1],
  action: [0.95, 1.15, 0.9, 1.25, 1, 0.9, 0.75, 1.15],
  romance: [0.9, 1, 1.35, 0.75, 0.75, 1.15, 1, 0.85],
  emotion: [1.1, 0.85, 1.05, 0.8, 0.75, 1.25, 1.2, 0.9],
  suspense: [0.75, 1, 1, 1.25, 1.25, 1.05, 1.05, 0.95],
  star: [1, 1.05, 1.15, 1, 0.95, 1.1, 0.8, 1.1],
  spectacle: [1.15, 1.1, 0.9, 1.1, 0.95, 0.85, 0.8, 1.3],
  acclaim: [0.8, 0.8, 1, 0.85, 0.85, 1.2, 1.5, 0.85],
  franchise: [1.1, 1.15, 0.95, 1.05, 1.05, 0.9, 0.85, 1.2],
};
export const ANGLE_IDS = Object.keys(ANGLES) as Angle[];
