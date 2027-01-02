/**
 * The same film made by weak, sound and strong people at each difficulty, in the same worlds with the same luck, then sold the same way.
 *   npx tsx scripts/difficulty.ts 12
 * `ONLY=mistakes` in the environment keeps rivals as they are on Normal, so that only what poor work costs is different.
 * `work` is the quality of the finished film. `public` is its score. `gross` is the middle one. Only the weak film should lose more on Hard than on Easy.
 */
import { spawn } from 'node:child_process';
import { BAL } from '../src/engine/config/balance';
import * as cmd from '../src/engine/commands';
import { roleFit } from '../src/engine/systems/casting';
import { refreshInterest } from '../src/engine/systems/marketing';
import { assembleCraft } from '../src/engine/systems/production';
import { criticsScreening } from '../src/engine/systems/reception';
import type { Film, GameState } from '../src/engine/types';
import { gross, lab, must, play, world } from '../tests/helpers';

type Difficulty = GameState['difficulty'];
const HANDS = { weak: 0.12, middling: 0.45, sound: 0.72, strong: 0.97 } as const;
const LEVELS: Difficulty[] = ['easy', 'normal', 'hard'];
const KINDS = [['horror', 'supernatural', 'contained', 3e6], ['comedy', 'romance', 'moderate', 12e6], ['drama', 'family', 'contained', 3e6], ['action', 'revenge', 'epic', 45e6]] as const;
if (process.env.ONLY === 'mistakes') Object.assign(BAL.rivalry, { easy: BAL.rivalry.normal, hard: BAL.rivalry.normal });
interface Made { work: number; liked: number; gross: number }
function make(hands: keyof typeof HANDS, difficulty: Difficulty, i: number): Made {
  const s: GameState = world(`diff${Math.floor(i / KINDS.length)}`);
  s.difficulty = difficulty;
  const [genre, theme, scope, marketing] = KINDS[i % KINDS.length]!;
  const at = HANDS[hands];
  const f: Film = lab(s, { prefs: { genre, theme, scope }, quality: 60, marketing, week: s.week + 14, type: scope === 'contained' ? 'limited' : 'wide' });
  // People as good as the package says they are, whoever they happen to be, and a shoot with that much of the money it needed.
  const pick = <T,>(list: T[], by: (x: T) => number) => list.sort((a, b) => by(a) - by(b))[Math.min(list.length - 1, Math.floor(at * list.length))]!;
  const alive = Object.values(s.talent).filter((t) => t.retired === null);
  f.directorId = pick(alive.filter((t) => t.kind === 'director'), (t) => t.skills[0]).id;
  const used = new Set<number>();
  for (const c of f.characters) {
    const t = pick(alive.filter((x) => x.kind === 'actor' && !used.has(x.id) && roleFit(s, x, c, f) > 0), (x) => roleFit(s, x, c, f));
    used.add(t.id);
    c.actorId = t.id;
  }
  f.script.quality = 30 + at * 48;
  for (const k of ['physical', 'post'] as const) f.costs[k] = Math.round(f.budget[k] * (0.6 + at * 0.45));
  f.craft = null;
  assembleCraft(s, f);
  // What critics and the public make of it follows from the new work.
  f.reception = null;
  criticsScreening(s, f);
  refreshInterest(s, f);
  must(cmd.briefCampaign(s, f.id, marketing, f.brief.split));
  play(s, f);
  return { work: f.craft!.total, liked: f.reception!.audience, gross: gross(f) };
}
const [count = '12', one = ''] = process.argv.slice(2);
const n = Number(count);
if (one) {
  const [hands, difficulty] = one.split(':') as [keyof typeof HANDS, Difficulty];
  console.log(JSON.stringify(Array.from({ length: n }, (_, i) => make(hands, difficulty, i))));
} else {
  const jobs = (Object.keys(HANDS) as (keyof typeof HANDS)[]).flatMap((h) => LEVELS.map((d) => `${h}:${d}`));
  const got: Record<string, Made[]> = {};
  const lanes = Number(process.env.WORKERS ?? 2);
  await Promise.all(Array.from({ length: lanes }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const key = job;
      got[key] = await new Promise((done) => {
        let text = '';
        const p = spawn(process.execPath, [...process.execArgv, process.argv[1]!, count, key], { stdio: ['ignore', 'pipe', 'inherit'] });
        p.stdout.on('data', (x: Buffer) => (text += String(x)));
        p.on('close', () => done(JSON.parse(text)));
      });
    }
  }));
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const mid = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]!;
  console.log(`${n} films in each cell. Work, public score, and gross against Normal film by film (the middle ratio).`);
  console.table(Object.fromEntries(Object.keys(HANDS).map((h) => [h, Object.fromEntries(LEVELS.map((d) => {
    const a = got[`${h}:${d}`]!;
    return [d, `${mean(a.map((x) => x.work)).toFixed(1)}  ${mean(a.map((x) => x.liked)).toFixed(2)}  x${mid(a.map((x, i) => x.gross / got[`${h}:normal`]![i]!.gross)).toFixed(2)}`];
  }))])));
}
