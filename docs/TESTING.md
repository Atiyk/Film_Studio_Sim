# Testing

## Suites

| Command | Covers | Last result |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint` | Strict TypeScript, ESLint | Clean |
| `npm test` | 170 engine and save tests, about three minutes | All pass |
| `npm run e2e -- --trace off` | 21 scenarios in the production build, each at phone (390 x 844) and desktop (1280 x 860) | All 42 pass |

`npm run e2e` reuses a server already running on port 4173. If one is running, rebuild first or it will test old code.

The engine tests check behavior, not only return values: a gifted unknown beats a famous average actor, money opens a bad film but cannot hold it, direct competition hurts more than unrelated competition, circuits book exactly the number agreed, a budget never grows unless the player raises it, exclusive people cannot be hired by anyone else, no research screen changes the game, a reloaded game continues identically, films do not get better every year, and every dollar of cash appears in the ledger.

The browser tests play whole workflows: a first romantic comedy from a blank page to its analysis, saved and reopened; a self-released film with an exact campaign and bargained theatres; a series with a roadmap; scouting and signing people; years of industry news, awards and changing demand; a delegated film with a distributor; a clash resolved by moving the shoot; and a run extension. Others cover export and import, a damaged save, a full disk, offline play, and the fit and control names of every screen in a new game and a later one.

## Invariants

`src/sim/invariants.ts` runs inside the long simulations and the bots. It checks for double-booked people, oversold screens or seats, ratings out of range, gross that does not match its weeks, receipts that do not add up, overpaid contracts or investors, and any `NaN` or `undefined`.

## Industry runs

No player, final balance. Invariants hold in all 16 runs. "Craft" is the average of the films that opened in a year. Film returns, critics, runs and outcomes describe the last four years of each run. The first column is the old code, for comparison.

| | 0.2, 10 years | 10 years | 20 years | 30 years |
| --- | --- | --- | --- | --- |
| Seeds | 4 | 8 | 4 | 4 |
| Domestic box office, low / mean / high, $B | 5.9 / 8.1 / 9.5 | 7.8 / 10.2 / 11.5 | 7.8 / 10.6 / 11.6 | 7.8 / 10.7 / 11.6 |
| Worldwide, low / mean / high, $B | 15.4 / 20.9 / 24.1 | 19.9 / 25.9 / 29.1 | 19.9 / 26.7 / 29.3 | 19.9 / 27.1 / 29.3 |
| Films a year | 140 to 181 | 112 to 158 | 94 to 155 | 84 to 155 |
| Median cost / gross, $M | 47.5 / 70.3 | 56.7 / 74.4 | 81.0 / 107.5 | 85.3 / 122.3 |
| Median return on a film | 5% | 1% | 1% | 3% |
| Hits / losses | 14% / 47% | 10% / 50% | 10% / 50% | 11% / 49% |
| Median run, multiple, second-week drop | 7 weeks, 3.58, 46% | 9 weeks, 4.02, 39% | 9 weeks, 4.01, 41% | 9 weeks, 4.05, 39% |
| Critics, audience, mean / spread | 55 / 21, 6.67 / 0.90 | 58 / 20, 6.76 / 0.85 | 57 / 19, 6.77 / 0.86 | 56 / 20, 6.72 / 0.89 |
| Studios open / closed, series | 24 / 0.5, 32 | 18 / 6.1, 21 | 17 / 12.8, 41 | 17 / 18.5, 50 |
| Screens in use, digital only | 69%, 35% | 80%, 40% | 90%, 42% | 91%, 41% |
| Craft, first / middle / last year | 63.1 / 65.9 / 66.4 | 65.4 / 68.0 / 68.5 | 65.4 / 68.7 / 68.6 | 65.4 / 68.5 / 68.4 |

Commands: `npm run sim -- --years 10 --seeds a,b,c,d,e,f,g,h`, and `--years 20` or `--years 30` with `--seeds a,b,c,d`.

### Share of domestic distribution

| Company | Expected | 0.2, 10 years | First year | 10 years | Lowest and highest seed | 20 years | 30 years | Films a year | Range in the brief |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Crownlight Entertainment | 26.0% | 27.4% | 29.7% | 28.0% | 22.8 to 31.2% | 27.6% | 28.7% | 18.5 | 13 to 19 |
| Atlas Motion Pictures | 20.0% | 20.9% | 17.6% | 22.4% | 16.7 to 27.3% | 25.3% | 26.2% | 20.2 | 19 to 27 |
| Meridian Entertainment | 11.4% | 8.8% | 11.4% | 12.1% | 11.2 to 14.3% | 12.3% | 12.2% | 7.0 | 4 to 8 |
| Redwood Studios | 10.4% | 11.5% | 9.8% | 10.1% | 7.9 to 12.4% | 9.2% | 8.7% | 13.7 | 10 to 16 |
| Stillwater Pictures | 7.0% | 5.6% | 6.6% | 6.7% | 4.0 to 8.1% | 5.9% | 5.4% | 14.1 | 10 to 16 |
| Summit Crest Pictures | 6.7% | 8.6% | 7.7% | 7.6% | 5.2 to 9.6% | 8.5% | 8.3% | 9.0 | 6 to 12 |
| Silvergate Entertainment | 5.7% | 6.9% | 5.6% | 6.4% | 4.1 to 7.8% | 6.0% | 5.9% | 10.2 | 9 to 15 |
| Horizon Pictures | 3.9% | 3.8% | 4.2% | 3.2% | 2.3 to 4.8% | 3.4% | 3.2% | 10.2 | 18 to 28 |
| Other companies | 9.0% | 6.6% | 7.3% | 3.5% | 2.4 to 5.5% | 1.8% | 1.4% | 29.9 | 40 to 65 |

### Genres

| Genre | Reference | 0.2, 10 years | 10 years | 20 years | 30 years | Median return, 10 years |
| --- | --- | --- | --- | --- | --- | --- |
| Drama | 9% | 8.7% | 9.9% | 7.7% | 7.7% | -9% |
| Comedy | 12% | 13.5% | 16.4% | 16.6% | 16.6% | 6% |
| Action | 35% | 35.1% | 24.7% | 27.8% | 29.8% | 12% |
| Science fiction | 15% | 15.2% | 18.1% | 16.4% | 16.1% | 8% |
| Thriller | 7% | 6.3% | 8.8% | 7.5% | 7.3% | -10% |
| Horror | 13% | 11.7% | 14.1% | 15.4% | 14.3% | 10% |
| Musical | 8% | 9.4% | 7.8% | 8.0% | 7.6% | 19% |
| Documentary | 1% | 0.2% | 0.2% | 0.6% | 0.6% | -6% |

### Quality and results

3,849 rival films from the last four years of eight 10-year runs. Target from the brief in brackets.

| Craft | Films | Severe flop | Under target | Meets target | Breakout |
| --- | --- | --- | --- | --- | --- |
| Poor, below 52 | 13 | 85% (45) | 15% (35) | 0% (17) | 0% (3) |
| Average, 52 to 65 | 1,215 | 30% (15) | 35% (35) | 33% (40) | 2% (10) |
| Strong, 66 to 76 | 2,465 | 11% (3) | 28% (17) | 53% (55) | 8% (25) |
| Exceptional, 77 and up | 156 | 1% (0) | 11% (5) | 58% (55) | 29% (40) |

What these figures mean, and what falls short, is in [BALANCE.md](BALANCE.md).

## Player strategies

Eight automated plans on 32 seeds: `npm run sim -- --bots --years 8 --runs 32`. Bigger starts: `npm run sim -- --bots --years 6 --runs 8 --stage established` (or `mini`, `major`). Results are in [BALANCE.md](BALANCE.md). The Easy and Hard starts were not run again after the last balance change.

## Size and speed

Development machine with other work running, so these are on the slow side.

| | 10 years | 20 years | 30 years |
| --- | --- | --- | --- |
| One week, median / slowest | 28 / 79 ms | 28 / 74 ms | 37 / 250 ms |
| State as text | 11.6 MB | 19.6 MB | 27.6 MB |
| Saved file | 2.5 MB | 4.2 MB | 5.9 MB |
| Packing / opening a save | 0.5 / 0.4 s | 0.7 / 0.5 s | 1.0 / 0.8 s |

Opening any screen takes at most 111 ms on a desktop and 478 ms at phone size with the processor slowed four times. Next week takes 100 to 150 ms on a desktop and 250 to 700 ms on the slowed phone. In the industry runs, with four going at once, the slowest single week was 380 ms.

## Not covered

Safari, Firefox, physical phones, real screen readers, and play by people other than the developer.
