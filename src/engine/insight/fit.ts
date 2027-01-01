/**
 * How well somebody suits a part, a script or a film, in the only words the player ever sees. The simulation goes on using the exact figure; this is the one
 * place that turns it into a word, and no screen prints the figure, a bar made from it or the edge of a band.
 *
 * The edges come from the real scores of 118,000 actors and parts, at the start and after three years: about a fifth are poor, a third questionable, three in
 * ten reasonable, one in eight good and one in twenty excellent. The people rivals really hire sit on the line between reasonable and good.
 */
export type FitBand = 'poor' | 'questionable' | 'reasonable' | 'good' | 'excellent';
export const FIT_BANDS: { id: FitBand; label: string; from: number }[] = [
  { id: 'excellent', label: 'Excellent fit', from: 75 },
  { id: 'good', label: 'Good fit', from: 64 },
  { id: 'reasonable', label: 'Reasonable fit', from: 52 },
  { id: 'questionable', label: 'Questionable fit', from: 40 },
  { id: 'poor', label: 'Poor fit', from: -Infinity },
];
/** Null for somebody who cannot take the part at all, which is not the same as a poor fit. */
export const fitBand = (score: number | null): FitBand | null => (score === null || score <= 0 ? null : FIT_BANDS.find((b) => score >= b.from)!.id);
export const fitLabel = (score: number | null): string => { const b = fitBand(score); return b ? FIT_BANDS.find((x) => x.id === b)!.label : 'Cannot play this part'; };
/** 0 for the best band. Cannot play it at all comes last. */
export const fitRank = (score: number | null): number => { const b = fitBand(score); return b ? FIT_BANDS.findIndex((x) => x.id === b) : FIT_BANDS.length; };
