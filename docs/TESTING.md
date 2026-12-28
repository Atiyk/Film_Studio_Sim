# Testing

## Suites

| Command | Covers | Last result |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint` | Strict TypeScript, ESLint | Clean |
| `npm test` | UNIT_ROW | All pass |
| `npm run e2e -- --trace off` | 13 workflows in the production build, each at phone (390 x 844) and desktop (1280 x 860), just over a minute | 26 of 26 pass |

`npm run e2e` reuses a server already running on port 4173. If one is running, rebuild first or it will test old code.

The engine tests check behavior, not only return values: a gifted unknown beats a famous average actor, money opens a bad film but cannot hold it, direct competition hurts more than unrelated competition, circuits book exactly the number agreed, a budget never grows unless the player raises it, exclusive people cannot be hired by anyone else, no research screen changes the game, a reloaded game continues identically, films do not get better every year, and every dollar of cash appears in the ledger.

The browser tests play whole workflows: a first romantic comedy from a blank page to its analysis, saved and reopened; a self-released film with an exact campaign and bargained theatres; a series with a roadmap; scouting and signing people; years of industry news, awards and changing demand; a delegated film with a distributor; a clash resolved by moving the shoot; and a run extension. Others cover export and import, a damaged save, offline play, and the fit and control names of every screen in a new game and a later one.

## Invariants

`src/sim/invariants.ts` runs inside the long simulations and the bots. It checks for double-booked people, oversold screens or seats, ratings out of range, gross that does not match its weeks, receipts that do not add up, overpaid contracts or investors, and any `NaN` or `undefined`.

## Industry runs

No player, Standard difficulty, final balance. Invariants held in all 50 runs. "Craft" is the average of the films that opened in a year.

| | 1 year | 5 years | 10 years | 20 years | 30 years |
| --- | --- | --- | --- | --- | --- |
| Seeds | 12 | 24 | 8 | 4 | 2 |
| Domestic box office, low / mean / high, $B | 5.8 / 6.2 / 6.6 | 5.8 / 7.6 / 9.8 | 6.0 / 8.3 / 9.9 | 6.0 / 8.9 / 10.2 | 6.0 / 9.2 / 10.2 |
| Worldwide, low / mean / high, $B | 15.4 / 16.3 / 17.0 | 15.4 / 19.7 / 24.7 | 15.5 / 21.3 / 24.9 | 15.8 / 22.4 / 25.1 | 15.8 / 22.9 / 25.1 |
| Films a year | 163 to 181 | 140 to 187 | 142 to 183 | 142 to 201 | 142 to 198 |
| Median return on a film | 2% | 10% | 3% | -4% | -7% |
| Hits / losses | 18% / 49% | 17% / 45% | 13% / 48% | 9% / 53% | 9% / 55% |
| Median run, multiple, second-week drop | 8 weeks, 3.42, 46% | 8 weeks, 3.55, 45% | 7 weeks, 3.53, 46% | 6 weeks, 3.48, 48% | 7 weeks, 3.44, 49% |
| Critics and audience, mean / spread | 50 / 23, 6.35 / 0.85 | 54 / 22, 6.59 / 0.90 | 55 / 22, 6.64 / 0.89 | 56 / 21, 6.69 / 0.89 | 56 / 21, 6.68 / 0.91 |
| Studios open / closed, series | 21 / 0.0, 4 | 23 / 0.1, 17 | 22 / 1.1, 28 | 24 / 3.0, 48 | 23 / 6.0, 64 |
| Craft, first / middle / last year | 63.3 / 63.3 / 63.3 | 63.3 / 65.2 / 65.5 | 63.2 / 65.8 / 66.7 | 63.2 / 66.6 / 66.9 | 63.4 / 66.7 / 68.2 |

The 20 and 30-year columns rest on few seeds. Film returns, critics, runs and outcomes describe the last four years of each run.

Commands: `npm run sim -- --years 5 --runs 24`, `npm run sim -- --years 10 --seeds alpha,bravo,charlie,delta,echo,foxtrot,golf,hotel`, and the same with fewer of those seeds for longer runs.

### Share of domestic distribution

| Company | Expected | First year | 5 years, 24 seeds | Lowest and highest seed | Films a year | Range in the brief |
| --- | --- | --- | --- | --- | --- | --- |
| Crownlight | 26.0% | 33.4% | 28.9% | 23.4 to 32.2% | 18.7 | 13 to 19 |
| Atlas | 20.0% | 15.0% | 19.4% | 16.8 to 22.3% | 23.8 | 19 to 27 |
| Meridian | 11.4% | 8.8% | 8.7% | 6.5 to 10.4% | 6.9 | 4 to 8 |
| Redwood | 10.4% | 10.7% | 11.0% | 8.3 to 13.8% | 13.6 | 10 to 16 |
| Stillwater | 7.0% | 5.2% | 5.7% | 3.6 to 7.8% | 15.1 | 10 to 16 |
| Summit Crest | 6.7% | 8.0% | 7.8% | 4.3 to 11.0% | 9.2 | 6 to 12 |
| Silvergate | 5.7% | 5.7% | 6.6% | 4.4 to 9.5% | 11.3 | 9 to 15 |
| Horizon | 3.9% | 2.9% | 3.6% | 2.5 to 4.8% | 17.5 | 18 to 28 |
| All others | 9.0% | 10.3% | 8.3% | 6.7 to 9.9% | 40.8 | 40 to 65 |

### Genres

| Genre | Reference | 5 years | 10 years | 20 years | 30 years | Median return, 5 years |
| --- | --- | --- | --- | --- | --- | --- |
| Action | 35% | 36.8% | 36.1% | 31.1% | 29.1% | 22% |
| Science fiction | 15% | 17.6% | 14.6% | 13.5% | 13.1% | 11% |
| Horror | 13% | 11.0% | 15.4% | 20.1% | 20.0% | 36% |
| Comedy | 12% | 10.8% | 13.4% | 15.6% | 17.3% | 7% |
| Drama | 9% | 7.0% | 6.9% | 6.9% | 6.0% | -11% |
| Musical | 8% | 9.7% | 7.1% | 5.8% | 6.2% | 3% |
| Thriller | 7% | 6.8% | 6.3% | 6.7% | 8.1% | -9% |
| Documentary | 1% | 0.2% | 0.2% | 0.4% | 0.2% | 37% |

### Quality and results

14,922 rival films over 24 seeds and five years. Target from the brief in brackets.

| Craft | Films | Severe flop | Under target | Meets target | Breakout |
| --- | --- | --- | --- | --- | --- |
| Poor, below 52 | 257 | 50% (45) | 27% (35) | 21% (17) | 2% (3) |
| Average, 52 to 65 | 8,032 | 22% (15) | 30% (35) | 40% (40) | 8% (10) |
| Strong, 66 to 76 | 6,317 | 9% (3) | 21% (17) | 52% (55) | 18% (25) |
| Exceptional, 77 and up | 316 | 2% (~0) | 9% (5) | 49% (55) | 40% (40) |

Good films fail more often than the brief asked, mostly on a crowded date or too large a budget.

## Player strategies

Eight automated plans, four seeds (`alpha` to `delta`), eight years, Standard difficulty, starting with $5M (`npm run sim -- --bots --years 8 --seeds alpha,bravo,charlie,delta`). Ending cash in $M.

| Plan | Still open | Worst | Median | Best | Median biggest film |
| --- | --- | --- | --- | --- | --- |
| Low-budget horror | 4 of 4 | 0.5 | 159.5 | 420.9 | 204.7 |
| Feel-good romcoms | 4 of 4 | -0.5 | 30.3 | 311.2 | 202.7 |
| Diversified indie | 4 of 4 | -3.1 | 24.4 | 118.5 | 167.4 |
| Talent discovery | 4 of 4 | -0.5 | 16.8 | 31.2 | 76.3 |
| Self-releaser | 4 of 4 | -0.5 | 14.0 | 121.8 | 28.3 |
| Franchise builder | 4 of 4 | -1.8 | 11.6 | 60.0 | 130.3 |
| Prestige dramas | 4 of 4 | -1.6 | -0.3 | -0.3 | 10.3 |
| Bigger mainstream | 4 of 4 | -2.9 | -1.7 | -1.5 | 9.2 |

Four seeds are too few to rank plans that are close together. The wide gap between horror and the last two is real: it also showed over eight other seeds before the final talent change. The bots follow a fixed recipe and never adapt.

## Size and speed

Development machine. The 20-year game is a player bot's.

| | Measured |
| --- | --- |
| One week, median and slowest, industry with a player, year 20 | 37 ms, 140 ms |
| Slowest week in 30 years, two seeds | 265 ms |
| State in memory at 5, 20 and 30 years | about 8, 21 and 29 MB |
| Saved file at 20 years | 4.6 MB |
| Opening any screen, year 20, desktop | under 50 ms |
| Opening any screen, year 20, phone size, processor slowed four times | under 200 ms |
| New week on screen after pressing Next week, year 20, desktop | about 70 ms, was about 330 |
| The same, phone size, processor slowed four times | about 250 ms, was about 1,500 |
| Autosave after that, year 20 | blocks for about 0.3 s, or 1.2 s when slowed |

## Not covered

Safari, Firefox, physical phones, real screen readers, and play by people other than the developer.
