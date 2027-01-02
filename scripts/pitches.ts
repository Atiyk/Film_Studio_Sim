/**
 * Prints new ideas the way the game would, to read rather than to count: `npx tsx scripts/pitches.ts 24 [genre]`. Ends with how often a title, an idea and a
 * second sentence came back in a thousand more.
 */
import { GENRES, type Genre } from '../src/engine/config/genres';
import { newGame } from '../src/engine/game';
import { generateConcept } from '../src/engine/gen/concept';
import { synopsisText } from '../src/engine/gen/synopsis';
import { Rng, seedState } from '../src/engine/rng';

const [n, only] = [Number(process.argv[2] ?? 24), process.argv[3] as Genre | undefined];
const s = newGame({ seed: 'pitches', studioName: 'Test', color: '#2f43c4', mark: 0, difficulty: 'normal', historyYears: 0 });
const rng = new Rng(seedState(only ?? 'pitches'));
for (let i = 0; i < n; i++) {
  const c = generateConcept(s, rng, { genre: only ?? GENRES[i % GENRES.length]!, blend: true });
  console.log(`${c.title}  [${[c.genre, c.genre2].filter(Boolean).join(' + ')}; ${[c.theme, c.theme2].filter(Boolean).join(' + ')}; ${c.structure}, ${c.tone}, ${c.scope}]\n  ${synopsisText(c.synopsis, c.characters)}\n`);
}
const many = Array.from({ length: 1000 }, () => generateConcept(s, rng, { ...(only ? { genre: only } : {}), blend: true }));
const kinds = (f: (c: (typeof many)[number]) => string) => new Set(many.map(f)).size;
const words = many.map((c) => c.synopsis.split(/\s+/).length).sort((a, b) => a - b);
console.log(`In 1,000 more: ${kinds((c) => c.title)} titles, ${kinds((c) => `${c.theme}${c.idea?.idea}`)} ideas, ${kinds((c) => c.synopsis.replace(/\{#\d+\}/g, 'X'))} premises. Words: middle ${words[500]}, longest ${words[999]}.`);
