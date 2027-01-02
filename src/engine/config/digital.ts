/**
 * Digital services. All fictional. Each wants a different kind of film and judges it by different things, so the best price for one
 * film is rarely the best price for another. `genres` in the usual order: drama, comedy, action, scifi, thriller, horror, musical, documentary.
 */
export interface DigitalBuyer {
  name: string;
  note: string;
  genres: number[];
  /** What each counts for: how a crowd takes the film, what critics say, and who is in it. */
  crowd: number;
  critics: number;
  names: number;
  /** How many people it puts a film in front of, against the average service. They are not the same people everywhere, which is what `genres` says. */
  reach: number;
  /** General level of its prices. */
  pays: number;
  /** Lowest crowd appeal and critics' score it will take. It must meet one of them. */
  floor: { crowd: number; critics: number };
  years: number;
  /** What of the home release it takes with a premiere, and what the studio may still sell. `later` is that part, as a share of the price. */
  rights: { takes: string; leaves: string; later: number };
  /** How much it cares about having done well with a studio before. */
  loyal: number;
  /** Money and places for premieres in a year, and for films that have played in theatres. Shared by every studio. */
  budget: number;
  slots: number;
  windowBudget: number;
}
export const DIGITAL_BUYERS: DigitalBuyer[] = [
  { name: 'Lantern Street', note: 'The biggest service. Wants crowd-pleasers and faces people know.', genres: [-0.15, 0.3, 0.3, 0.2, 0.1, -0.1, 0.2, -0.5], crowd: 1.2, critics: 0.2, names: 1.3, reach: 1.7, pays: 1.02, floor: { crowd: 58, critics: 101 }, years: 5, rights: { takes: 'Every home right', leaves: 'Almost nothing until it ends', later: 0.07 }, loyal: 0.5, budget: 34e6, slots: 14, windowBudget: 620e6 },
  { name: 'The Reading Room', note: 'Smaller and choosier. Pays for reviews.', genres: [0.45, -0.1, -0.5, 0, 0.1, -0.2, 0.05, 0.6], crowd: 0.3, critics: 1.6, names: 0.6, reach: 0.6, pays: 0.98, floor: { crowd: 101, critics: 68 }, years: 7, rights: { takes: 'Streaming', leaves: 'Discs, television and later licences', later: 0.26 }, loyal: 1.2, budget: 12e6, slots: 11, windowBudget: 200e6 },
  { name: 'After Midnight', note: 'Horror, thrillers and anything strange.', genres: [-0.5, -0.3, 0.15, 0.35, 0.35, 0.55, -0.6, -0.5], crowd: 1, critics: 0.4, names: 0.4, reach: 0.75, pays: 0.92, floor: { crowd: 50, critics: 60 }, years: 4, rights: { takes: 'Streaming and discs', leaves: 'Television and later licences', later: 0.2 }, loyal: 1, budget: 14e6, slots: 13, windowBudget: 230e6 },
  { name: 'Homebody', note: 'Buys a lot of films and pays modestly for each.', genres: [0.05, 0.15, 0, -0.05, 0.05, 0, 0.1, 0.1], crowd: 0.8, critics: 0.3, names: 0.6, reach: 1.05, pays: 0.72, floor: { crowd: 42, critics: 45 }, years: 6, rights: { takes: 'Streaming and television', leaves: 'Discs and later licences', later: 0.14 }, loyal: 0.7, budget: 13e6, slots: 20, windowBudget: 220e6 },
];
