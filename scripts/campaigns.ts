/**
 * The same finished film with the same advertising money, divided five ways and then sold on four different promises, in the same worlds with the same luck.
 * Every cell is what the film took compared with the balanced division, or with the promise its marketing people would pick: 1.10 is a tenth more.
 *
 *   npx tsx scripts/campaigns.ts 4 [horror,romcom,...]
 */
import { spawn } from 'node:child_process';
import * as cmd from '../src/engine/commands';
import { SPLITS } from '../src/engine/config/marketing';
import { angleFit, bestAngle } from '../src/engine/systems/marketing';
import type { Angle, GameState } from '../src/engine/types';
import { byFame, gross, lab, type Lab, must, play, world } from '../tests/helpers';

const KINDS: Record<string, Omit<Lab, 'week'> & { known?: boolean; promises: Angle[] }> = {
  horror: { prefs: { genre: 'horror', theme: 'supernatural', scope: 'contained' }, quality: 64, crowd: 68, critics: 58, marketing: 3e6, promises: ['suspense', 'humor', 'star', 'spectacle'] },
  romcom: { prefs: { genre: 'comedy', theme: 'romance', tone: 'feelgood', scope: 'moderate' }, quality: 66, crowd: 74, critics: 58, marketing: 12e6, promises: ['romance', 'humor', 'star', 'action'] },
  starvehicle: { prefs: { genre: 'comedy', theme: 'romance', tone: 'feelgood', scope: 'moderate' }, quality: 66, crowd: 74, critics: 58, marketing: 12e6, known: true, promises: ['romance', 'humor', 'star', 'action'] },
  prestige: { prefs: { genre: 'drama', theme: 'family', scope: 'contained' }, quality: 82, crowd: 72, critics: 92, marketing: 3e6, promises: ['emotion', 'acclaim', 'star', 'action'] },
  letdown: { prefs: { genre: 'comedy', theme: 'romance', tone: 'feelgood', scope: 'moderate' }, quality: 56, crowd: 50, critics: 30, marketing: 12e6, promises: ['romance', 'humor'] },
  emptyevent: { prefs: { genre: 'action', theme: 'revenge', scope: 'epic' }, quality: 58, crowd: 50, critics: 32, marketing: 45e6, known: true, promises: ['action', 'star'] },
  event: { prefs: { genre: 'action', theme: 'revenge', scope: 'epic' }, quality: 72, crowd: 82, critics: 62, marketing: 45e6, known: true, promises: ['action', 'spectacle', 'star', 'romance'] },
  family: { prefs: { genre: 'musical', theme: 'animals', tone: 'feelgood', scope: 'moderate', format: 'animation', rating: 'G' }, quality: 68, crowd: 74, critics: 64, marketing: 25e6, promises: ['emotion', 'humor', 'spectacle', 'action'] },
};
const DRAWS = 3;
type Way = { split: keyof typeof SPLITS; angle?: Angle };
interface Took { gross: number; hold: number; liked: number }
function takes(kind: string, way: Way, worlds: number): Took[] {
  const { known, ...film } = KINDS[kind]!;
  return Array.from({ length: worlds * DRAWS }, (_, i) => {
    const s: GameState = world(`camp${Math.floor(i / DRAWS)}`);
    s.nextId += (i % DRAWS) * 37;
    const f = lab(s, { ...film, week: s.week + 14, type: film.prefs?.scope === 'contained' ? 'limited' : 'wide', ...(known ? { stars: byFame(s, -1).slice(4, 10) } : {}) });
    must(cmd.briefCampaign(s, f.id, film.marketing, SPLITS[way.split].split, way.angle ? { angle: way.angle } : {}));
    play(s, f);
    const w = f.release!.weeks;
    return { gross: gross(f), hold: (w[1]?.tickets[0] ?? 0) / Math.max(1, w[0]!.tickets[0]!), liked: f.reception!.audience };
  });
}
const [count = '3', only = '', one = ''] = process.argv.slice(2);
if (one) {
  const splits = Object.fromEntries((Object.keys(SPLITS) as (keyof typeof SPLITS)[]).map((k) => [k, takes(one, { split: k }, Number(count))]));
  const angles = Object.fromEntries(KINDS[one]!.promises.map((a) => [a, takes(one, { split: 'usual', angle: a }, Number(count))]));
  const s = world('camp0');
  const { known, promises, ...film } = KINDS[one]!;
  const f = lab(s, { ...film, week: s.week + 14, ...(known ? { stars: byFame(s, -1).slice(4, 10) } : {}) });
  console.log(JSON.stringify({ splits, angles, best: bestAngle(s, f), fit: Object.fromEntries(promises.map((a) => [a, angleFit(s, f, a)])) }));
} else {
  const list = Object.keys(KINDS).filter((k) => !only || only.split(',').includes(k));
  const got = await Promise.all(list.map((k) => new Promise<{ splits: Record<string, Took[]>; angles: Record<string, Took[]>; best: string; fit: Record<string, number> }>((done) => {
    let text = '';
    const p = spawn(process.execPath, [...process.execArgv, process.argv[1]!, count, only || 'all', k], { stdio: ['ignore', 'pipe', 'inherit'] });
    p.stdout.on('data', (x: Buffer) => (text += String(x)));
    p.on('close', () => done(JSON.parse(text)));
  })));
  /** Same world, same luck, so films are compared one with one. The middle ratio, because one film can be adored. */
  const against = (a: Took[], b: Took[]) => a.map((x, i) => x.gross / b[i]!.gross).sort((x, y) => x - y)[Math.floor(a.length / 2)]!.toFixed(2);
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const felt = (a: Took[]) => `${mean(a.map((x) => x.hold)).toFixed(2)} ${mean(a.map((x) => x.liked)).toFixed(1)}`;
  console.log('The same money, divided differently');
  console.table(got.map((g, i) => ({ film: list[i], ...Object.fromEntries(Object.entries(g.splits).map(([k, x]) => [SPLITS[k as keyof typeof SPLITS].label, against(x, g.splits.usual!)])) })));
  console.log('The same money, sold on a different promise (how true the promise is, then the result against the first one)');
  console.table(got.map((g, i) => ({ film: list[i], 'its team picks': g.best, ...Object.fromEntries(Object.entries(g.angles).map(([a, x], n) => [n + 1, `${a} ${g.fit[a]!.toFixed(2)}: ${against(x, Object.values(g.angles)[0]!)}`])) })));
  console.log('What the home crowd did in the second week against the first, and the public score, for each division and each promise');
  console.table(got.map((g, i) => ({ film: list[i], ...Object.fromEntries(Object.entries(g.splits).map(([k, x]) => [k, felt(x)])) })));
  console.table(got.map((g, i) => ({ film: list[i], ...Object.fromEntries(Object.entries(g.angles).map(([a, x], n) => [n + 1, `${a}: ${felt(x)}`])) })));
}
