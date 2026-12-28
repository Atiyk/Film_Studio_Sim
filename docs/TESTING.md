# Testing

## Suites

| Command | Covers | Last result |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint` | Strict TypeScript, ESLint | Clean |
| `npm test` | 128 engine and save tests in 13 files, about two minutes | All pass |
| `npm run e2e -- --trace off` | 14 scenarios in the production build, each at phone (390 x 844) and desktop (1280 x 860), just over a minute | 28 of 28 pass |

`npm run e2e` reuses a server already running on port 4173. If one is running, rebuild first or it will test old code.

The engine tests check behavior, not only return values: a gifted unknown beats a famous average actor, money opens a bad film but cannot hold it, direct competition hurts more than unrelated competition, circuits book exactly the number agreed, a budget never grows unless the player raises it, exclusive people cannot be hired by anyone else, no research screen changes the game, a reloaded game continues identically, films do not get better every year, and every dollar of cash appears in the ledger.

The browser tests play whole workflows: a first romantic comedy from a blank page to its analysis, saved and reopened; a self-released film with an exact campaign and bargained theatres; a series with a roadmap; scouting and signing people; years of industry news, awards and changing demand; a delegated film with a distributor; a clash resolved by moving the shoot; and a run extension. Others cover export and import, a damaged save, a full disk, offline play, and the fit and control names of every screen in a new game and a later one.

## Invariants

`src/sim/invariants.ts` runs inside the long simulations and the bots. It checks for double-booked people, oversold screens or seats, ratings out of range, gross that does not match its weeks, receipts that do not add up, overpaid contracts or investors, and any `NaN` or `undefined`.

## Industry runs

No player, Standard difficulty, final balance. Invariants hold in all 50 runs. One 20-year run first broke a rule about a closed studio's listings; that was fixed and the run repeated. "Craft" is the average of the films that opened in a year.

| | 1 year | 5 years | 10 years | 20 years | 30 years |
| --- | --- | --- | --- | --- | --- |
| Seeds | 12 | 24 | 8 | 4 | 2 |
| Domestic box office, low / mean / high, $B | 5.8 / 6.2 / 6.6 | 5.8 / 7.6 / 9.9 | 6.0 / 8.3 / 10.1 | 6.0 / 8.9 / 10.3 | 6.0 / 9.1 / 10.3 |
| Worldwide, low / mean / high, $B | 15.4 / 16.3 / 17.0 | 15.4 / 19.6 / 24.5 | 15.5 / 21.2 / 24.7 | 15.8 / 22.3 / 25.8 | 15.8 / 22.6 / 25.8 |
| Films a year | 162 to 181 | 127 to 188 | 139 to 189 | 139 to 193 | 148 to 186 |
| Median return on a film | 2% | 12% | 4% | -11% | -7% |
| Hits / losses | 18% / 49% | 17% / 44% | 14% / 48% | 9% / 56% | 9% / 54% |
| Median run, multiple, second-week drop | 8 weeks, 3.44, 46% | 8 weeks, 3.55, 46% | 7 weeks, 3.54, 45% | 6 weeks, 3.50, 47% | 7 weeks, 3.44, 48% |
| Critics and audience, mean / spread | 50 / 23, 6.35 / 0.85 | 54 / 22, 6.60 / 0.89 | 55 / 22, 6.67 / 0.89 | 55 / 21, 6.68 / 0.89 | 55 / 21, 6.67 / 0.87 |
| Studios open / closed, series | 21 / 0.0, 4 | 22 / 0.2, 17 | 24 / 0.6, 29 | 24 / 3.5, 51 | 24 / 5.0, 70 |
| Craft, first / middle / last year | 63.3 / 63.3 / 63.3 | 63.3 / 65.0 / 65.7 | 63.2 / 65.7 / 66.8 | 63.2 / 66.6 / 67.0 | 63.4 / 66.1 / 67.4 |

The 20 and 30-year columns rest on few seeds. Film returns, critics, runs and outcomes describe the last four years of each run.

Commands: `npm run sim -- --years 5 --runs 24`, `npm run sim -- --years 10 --seeds alpha,bravo,charlie,delta,echo,foxtrot,golf,hotel`, and the same with fewer of those seeds for longer runs.

### Share of domestic distribution

| Company | Expected | First year | 5 years, 24 seeds | Lowest and highest seed | Films a year | Range in the brief |
| --- | --- | --- | --- | --- | --- | --- |
| Crownlight | 26.0% | 33.1% | 28.6% | 23.6 to 31.7% | 18.7 | 13 to 19 |
| Atlas | 20.0% | 15.0% | 19.8% | 17.5 to 22.4% | 23.8 | 19 to 27 |
| Meridian | 11.4% | 8.9% | 8.5% | 6.5 to 10.8% | 6.8 | 4 to 8 |
| Redwood | 10.4% | 10.7% | 11.2% | 6.9 to 13.9% | 13.6 | 10 to 16 |
| Stillwater | 7.0% | 5.2% | 5.5% | 4.2 to 7.1% | 14.9 | 10 to 16 |
| Summit Crest | 6.7% | 8.0% | 7.8% | 5.0 to 10.0% | 9.1 | 6 to 12 |
| Silvergate | 5.7% | 5.7% | 6.5% | 4.4 to 8.6% | 11.4 | 9 to 15 |
| Horizon | 3.9% | 3.0% | 3.8% | 2.1 to 5.2% | 17.4 | 18 to 28 |
| All others | 9.0% | 10.4% | 8.2% | 6.6 to 10.6% | 40.5 | 40 to 65 |

### Genres

| Genre | Reference | 5 years | 10 years | 20 years | 30 years | Median return, 5 years |
| --- | --- | --- | --- | --- | --- | --- |
| Action | 35% | 35.3% | 36.1% | 36.3% | 32.4% | 25% |
| Science fiction | 15% | 17.1% | 13.6% | 10.8% | 10.9% | 7% |
| Horror | 13% | 11.5% | 14.5% | 14.7% | 17.4% | 35% |
| Comedy | 12% | 10.8% | 13.4% | 16.5% | 16.5% | 13% |
| Drama | 9% | 7.6% | 6.6% | 7.0% | 5.8% | -12% |
| Musical | 8% | 9.9% | 9.2% | 7.4% | 7.9% | 10% |
| Thriller | 7% | 7.5% | 6.4% | 7.2% | 8.9% | -3% |
| Documentary | 1% | 0.2% | 0.2% | 0.2% | 0.2% | 38% |

### Quality and results

14,767 rival films over 24 seeds and five years. Target from the brief in brackets.

| Craft | Films | Severe flop | Under target | Meets target | Breakout |
| --- | --- | --- | --- | --- | --- |
| Poor, below 52 | 248 | 47% (45) | 30% (35) | 21% (17) | 2% (3) |
| Average, 52 to 65 | 7,933 | 21% (15) | 29% (35) | 42% (40) | 8% (10) |
| Strong, 66 to 76 | 6,292 | 8% (3) | 21% (17) | 53% (55) | 19% (25) |
| Exceptional, 77 and up | 294 | 2% (~0) | 7% (5) | 50% (55) | 41% (40) |

Good films still fail more often than the brief asked, and break out a little less.

## Player strategies

Eight automated plans, eight seeds (`alpha` to `hotel`), eight years, Standard difficulty, starting with $5M (`npm run sim -- --bots --years 8 --seeds alpha,bravo,charlie,delta,echo,foxtrot,golf,hotel`). Ending cash in $M.

| Plan | Still open | Ended above the $5M start | Worst | Median | Best | Median biggest film |
| --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 8 of 8 | 6 of 8 | -0.4 | 152.6 | 524.6 | 133.4 |
| Feel-good romcoms | 8 of 8 | 6 of 8 | -1.1 | 28.6 | 202.0 | 94.8 |
| Franchise builder | 8 of 8 | 5 of 8 | -1.6 | 21.8 | 256.3 | 85.1 |
| Self-releaser | 8 of 8 | 4 of 8 | -0.6 | 5.3 | 137.3 | 29.6 |
| Talent discovery | 8 of 8 | 1 of 8 | -2.2 | -0.1 | 41.8 | 14.4 |
| Diversified indie | 8 of 8 | 2 of 8 | -2.1 | -0.5 | 337.5 | 30.4 |
| Prestige dramas | 8 of 8 | 1 of 8 | -1.3 | -0.8 | 7.8 | 10.4 |
| Bigger mainstream | 8 of 8 | 0 of 8 | -2.5 | -0.9 | 0.9 | 11.8 |

Eight seeds are enough to see that horror is the easiest start and that prestige drama and big mainstream films are the hardest, and too few to rank the plans in between. The bots follow a fixed recipe and never adapt.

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
