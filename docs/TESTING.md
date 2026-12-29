# Testing

## Suites

| Command | Covers | Last result |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint` | Strict TypeScript, ESLint | Clean |
| `npm test` | 215 engine and save tests in 16 files, about six minutes on a busy machine | All pass |
| `npm run e2e -- --trace off` | 27 scenarios in the production build, each at phone (390 x 844) and desktop (1280 x 860) | All 54 pass |

`npm run e2e` reuses a server already running on port 4173. If one is running, rebuild first or it will test old code.

The engine tests check behavior, not only return values: a gifted unknown beats a famous average actor, money opens a bad film but cannot hold it, direct competition hurts more than unrelated competition, circuits book exactly the number agreed, a budget never grows unless the player raises it, exclusive people cannot be hired by anyone else, no research screen changes the game, a reloaded game continues identically, the best market research always matches the market, a department costs what it says, no rival is lost to bankruptcy, a concept never drops what the player chose, a rival bid is a real film with real money, films do not get better every year, and every dollar of cash appears in the ledger.

The browser tests play whole workflows: a first romantic comedy from a blank page to its analysis, saved and reopened; a self-released film with an exact campaign and bargained theatres; a series with a roadmap; scouting and signing people; years of industry news, awards and changing demand; a delegated film with a distributor; a clash resolved by moving the shoot; and a run extension. The newest cover the first-film guide, market research that shows words and no money, opening and canceling a department, the date picker, a film's profit and loss, and the trades in an empty and a busy industry. Others cover export and import, a damaged save, a full disk, offline play, and the fit and control names of every screen in a new game and a later one.

## Invariants

`src/sim/invariants.ts` runs inside the long simulations and the bots. It checks for double-booked people, oversold screens or seats, ratings out of range, gross that does not match its weeks, receipts that do not add up, overpaid contracts or investors, and any `NaN` or `undefined`.

## Industry runs

No player, final economy. Invariants hold in all 16 runs. "Craft" is the average of the films that opened in a year. Film returns, critics, runs and outcomes describe the last four years of each run. Each pair compares version 0.3 with 0.4 on the same seeds. A changed number reshuffles every world, so compare the averages and not single films.

| | 10 years, 0.3 | 0.4 | 20 years, 0.3 | 0.4 | 30 years, 0.3 | 0.4 |
| --- | --- | --- | --- | --- | --- | --- |
| Seeds | 8 | 8 | 4 | 4 | 4 | 4 |
| Domestic box office, mean, $B | 10.2 | 11.1 | 10.6 | 11.6 | 10.7 | 11.9 |
| Worldwide, low / mean / high, $B | 19.9 / 25.9 / 29.1 | 20.5 / 28.4 / 31.5 | 19.9 / 26.7 / 29.3 | 21.8 / 29.7 / 32.8 | 19.9 / 27.1 / 29.3 | 21.8 / 30.5 / 34.0 |
| Films a year | 112 to 158 | 130 to 170 | 94 to 155 | 118 to 170 | 84 to 155 | 114 to 170 |
| Median cost / gross, $M | 56.7 / 74.4 | 56.8 / 86.0 | 81.0 / 107.5 | 72.6 / 122.8 | 85.3 / 122.3 | 91.9 / 135.1 |
| Median return on a film | 1% | 12% | 1% | 25% | 3% | 21% |
| Hits / losses | 10% / 50% | 18% / 43% | 10% / 50% | 24% / 39% | 11% / 49% | 20% / 39% |
| Largest opening weekend, $M | 106 | 102 | 113 | 84 | 142 | 96 |
| Median run, multiple, second-week drop | 9 weeks, 4.02, 39% | 11 weeks, 4.22, 37% | 9 weeks, 4.01, 41% | 12 weeks, 4.14, 38% | 9 weeks, 4.05, 39% | 12 weeks, 4.05, 39% |
| Critics, audience, mean / spread | 58 / 20, 6.76 / 0.85 | 57 / 20, 6.73 / 0.86 | 57 / 19, 6.77 / 0.86 | 57 / 20, 6.70 / 0.88 | 56 / 20, 6.72 / 0.89 | 57 / 20, 6.68 / 0.87 |
| Studios open / closed | 18 / 6.1 | 21 / 0 | 17 / 12.8 | 21 / 0 | 17 / 18.5 | 21 / 0 |
| Screens in use | 80% | 65% | 90% | 66% | 91% | 66% |
| Films straight to digital | 40% | 39% | 42% | 42% | 41% | 42% |
| Of those, no theatre plan worked at any price | not kept | 30% | not kept | 32% | not kept | 36% |
| Craft, first / middle / last year | 65.4 / 68.0 / 68.5 | 64.8 / 67.8 / 68.3 | 65.4 / 68.7 / 68.6 | 64.8 / 68.3 / 69.1 | 65.4 / 68.5 / 68.4 | 64.8 / 68.9 / 68.8 |

Commands: `npm run sim -- --years 10 --seeds a,b,c,d,e,f,g,h`, and `--years 20` or `--years 30` with `--seeds a,b,c,d`.

### Share of domestic distribution

| Company | Expected | First year | 10 years, 0.3 | 10 years | Lowest and highest seed | 20 years | 30 years | Films a year | Range in the brief |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Crownlight Entertainment | 26.0% | 24.3% | 28.0% | 27.4% | 22.5 to 30.6% | 29.5% | 29.3% | 20.3 | 13 to 19 |
| Atlas Motion Pictures | 20.0% | 20.9% | 22.4% | 24.6% | 21.5 to 27.7% | 25.9% | 26.3% | 23.6 | 19 to 27 |
| Meridian Entertainment | 11.4% | 9.9% | 12.1% | 10.8% | 6.7 to 14.2% | 10.5% | 10.2% | 7.4 | 4 to 8 |
| Redwood Studios | 10.4% | 10.6% | 10.1% | 9.9% | 8.6 to 12.8% | 10.4% | 11.2% | 15.0 | 10 to 16 |
| Stillwater Pictures | 7.0% | 8.8% | 6.7% | 8.5% | 6.4 to 10.0% | 7.8% | 8.1% | 16.1 | 10 to 16 |
| Summit Crest Pictures | 6.7% | 5.2% | 7.6% | 5.5% | 4.0 to 6.7% | 5.4% | 5.4% | 9.0 | 6 to 12 |
| Silvergate Entertainment | 5.7% | 6.3% | 6.4% | 6.0% | 3.5 to 9.0% | 5.1% | 4.9% | 11.1 | 9 to 15 |
| Horizon Pictures | 3.9% | 4.0% | 3.2% | 2.9% | 1.6 to 3.9% | 2.4% | 2.1% | 11.0 | 18 to 28 |
| Other companies | 9.0% | 10.1% | 3.5% | 4.5% | 3.8 to 5.3% | 3.1% | 2.7% | 32.7 | 40 to 65 |

### Genres

| Genre | Reference | 10 years, 0.3 | 10 years | 20 years | 30 years | Median return, 10 years, 0.3 | 0.4 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Drama | 9% | 9.9% | 11.5% | 10.7% | 11.2% | -9% | 6% |
| Comedy | 12% | 16.4% | 13.3% | 14.6% | 14.4% | 6% | 14% |
| Action | 35% | 24.7% | 28.0% | 29.2% | 26.7% | 12% | 19% |
| Science fiction | 15% | 18.1% | 18.1% | 14.4% | 14.7% | 8% | 19% |
| Thriller | 7% | 8.8% | 8.8% | 9.8% | 10.7% | -10% | -2% |
| Horror | 13% | 14.1% | 11.3% | 12.7% | 13.9% | 10% | 33% |
| Musical | 8% | 7.8% | 8.9% | 8.2% | 8.1% | 19% | 36% |
| Documentary | 1% | 0.2% | 0.2% | 0.3% | 0.2% | -6% | -35% |

### Quality and results

Rival films from the last four years of the eight 10-year runs: 3,849 in 0.3 and 4,344 in 0.4. Films that opened in theatres only. The target from the brief is a benchmark, not a quota.

| Craft | Films | Severe flop, 0.3 | 0.4 | Target | Under target, 0.4 | Meets target, 0.4 | Breakout, 0.3 | 0.4 | Target |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Poor, below 52 | 8 | 85% | 75% | 45% | 25% | 0% | 0% | 0% | 3% |
| Average, 52 to 65 | 1,421 | 30% | 33% | 15% | 31% | 33% | 2% | 4% | 10% |
| Strong, 66 to 76 | 2,724 | 11% | 9% | 3% | 23% | 51% | 8% | 18% | 25% |
| Exceptional, 77 and up | 191 | 1% | 0% | 0% | 5% | 38% | 29% | 57% | 40% |

Over 20 and 30 years, strong films flop badly 8% of the time and break out 22% and 17%.

What these figures mean, and what falls short, is in [BALANCE.md](BALANCE.md).

## Player strategies

Eight automated plans on 32 seeds: `npm run sim -- --bots --years 8 --runs 32`, and 16 seeds with `--difficulty easy` and `--difficulty hard`. Bigger starts: `npm run sim -- --bots --years 6 --runs 8 --stage established` (or `mini`, `major`). Market research: `npx tsx scripts/research.ts 6 3`. Results are in [BALANCE.md](BALANCE.md).

## Notices

In nine automated careers, news about a rival's date near one of the player's films came 0 to 16 times in the last year. It never stops time. Notices of one film moving back and forth are at least three weeks apart.

## Size and speed

One world on the development machine with other work running, so these are on the slow side.

| | 10 years | 20 years | 30 years |
| --- | --- | --- | --- |
| One week, median / slowest | 47 / 102 ms | 50 / 214 ms | 50 / 316 ms |
| State as text | 13.4 MB | 22.8 MB | 32.0 MB |
| Saved file | 3.1 MB | 5.3 MB | 7.3 MB |
| Packing / opening a save | 0.6 / 0.5 s | 0.9 / 0.8 s | 1.2 / 1.0 s |

In the industry runs, with four going at once, the slowest single week was 460 ms. Saves are about a fifth larger than in 0.3, because no company closes and each keeps making films. A save now waits for a pause of up to ten seconds in a long career, so it does not interrupt a click.

## Not covered

Safari and Firefox were not available. Nor were physical phones, real screen readers, or play by people other than the developer.
