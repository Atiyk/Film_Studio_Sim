# Testing

## Suites

| Command | Covers | Last result |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint` | Strict TypeScript, ESLint | Clean |
| `npm test` | 304 engine and save tests in 20 files, about ten minutes with nothing else running | All pass |
| `npm run e2e -- --trace off` | 47 scenarios in the production build, each at phone (390 x 844) and desktop (1280 x 860) | All 94 pass |

`npm run e2e` reuses a server already running on port 4173. If one is running, rebuild first or it will test old code.

The engine tests check behavior, not only return values: a gifted unknown beats a famous average actor, money opens a bad film but cannot hold it, direct competition hurts more than unrelated competition, circuits book exactly the number agreed, a budget never grows unless the player raises it, exclusive people cannot be hired by anyone else, no research screen changes the game, a reloaded game continues identically, the best market research always matches the market, a department costs what it says, no rival is lost to bankruptcy, a concept never drops what the player chose, a rival bid is a real film with real money, films do not get better every year, and every dollar of cash appears in the ledger.

The newest engine tests cover the spread of results for the same film, runs that add up to their total and survive a reload, moments that cannot be fished for, late bids, digital offers, recasting and rest in a series, directions, test screenings, awards that follow the credits, and saves from every earlier version.

Since 0.6 they also cover what a tenth of a point is worth, near-copies against films that only share a genre, contracts that bring an actor back in a named part, a long series and a recast one, distributors who remember, milestones written once and kept after a reload, readiness and dates, starter films, passing time until a decision, and a real save from 0.5 opened and played on.

Since 0.7 they cover the first film through the default button to the exact week it opens (`tests/release.test.ts`), what does and does not stop time around an opening, and an opening report that stays as it was. `tests/sprint6.test.ts` covers a real save from 0.6, every ticket counted in one crowd, characters played by several actors, new generations, two series in one film counted once in every total, offers compared on the same ground, team priorities that change who is hired, warnings on a full slate, records that keep who held them before, the yearly review, partnerships from the credits, old research kept word for word, rivals who follow public hits, and what more money does for a mid-size film.

The browser tests play whole workflows: a first romantic comedy from a blank page to its analysis, saved and reopened; a self-released film with an exact campaign and bargained theatres; a series with a roadmap; scouting and signing people; years of industry news, awards and changing demand; a delegated film with a distributor; a clash resolved by moving the shoot; and a run extension. The newest cover the start screen after a first game, the tutorial through a stop and a reload, a creative direction and a private test screening, a digital offer and an opening weekend that is shown once. Others cover market research that shows words and no money, opening and canceling a department, the date picker, a film's profit and loss, and the trades in an empty and a busy industry. The rest cover export and import, a damaged save, a full disk, offline play, and the fit and control names of every screen in a new game and a later one.

The 0.6 scenarios are a first film made with a team from a starter idea, every story choice still reachable and kept, openings told once each with reduced motion, a digital-only film, milestones after a reload, a series contract used in the next film, and past films filtered by size. Some start from a prepared save, such as the one with two openings in one week. The two first-film stories are played from a new game.

The 0.7 scenarios are a first film with a priority chosen before anybody is hired, a 0.6 save that stops at its opening weekend, offers compared, countered and signed, a sequel, a new generation and a crossover, a full slate sorted, filtered and handed over, and the year in review, records, partnerships and old research with their empty states. The first and second start from a new game and a real old save. The other four start from states built by the engine's own commands for the test, not from natural play.

An automated accessibility check (axe, WCAG 2.1 A and AA) on nine new or changed screens, light and dark, at both sizes, found one contrast fault, now fixed. It is not part of the suite.

## Invariants

`src/sim/invariants.ts` runs inside the long simulations and the bots. It checks for double-booked people, oversold screens or seats, ratings out of range, gross that does not match its weeks, receipts that do not add up, overpaid contracts or investors, and any `NaN` or `undefined`. Since 0.7 also yearly and studio totals that do not add up, crowds that do not match tickets, a shared film counted twice, and records out of order.

## Industry runs

No player, final economy. Invariants hold in all 36 runs on each side. Each pair compares version 0.6 with 0.7 on the same seeds. A changed number reshuffles every world, so compare the averages and not single films.

| | 8 years, 0.6 | 0.7 | 30 years, 0.6 | 0.7 |
| --- | --- | --- | --- | --- |
| Seeds | 32 | 32 | 4 | 4 |
| Domestic box office, mean, $B | 12.3 | 12.0 | 13.3 | 13.0 |
| Worldwide, low / mean / high, $B | 26.0 / 31.3 / 35.1 | 26.3 / 31.0 / 35.3 | 27.1 / 34.0 / 37.0 | 27.4 / 33.3 / 36.3 |
| Films a year | 142 to 200 | 145 to 208 | 147 to 198 | 145 to 206 |
| Median return on a film | -1% | 10% | 7% | 11% |
| Hits / losses | 19% / 50% | 22% / 46% | 18% / 47% | 20% / 45% |
| Median run, multiple, second-week drop | 12 weeks, 4.26, 44% | 11 weeks, 4.10, 45% | 12 weeks, 3.92, 48% | 11 weeks, 3.69, 50% |
| Critics, audience, mean / spread | 60 / 19, 6.95 / 0.88 | 59 / 20, 6.90 / 0.90 | 60 / 19, 6.99 / 0.86 | 60 / 19, 6.98 / 0.86 |
| Studios open / closed | 21 / 0 | 21 / 0 | 21 / 0 | 21 / 0 |
| Series running | 53 | 59 | 136 | 149 |
| Screens in use | 80% | 79% | 81% | 80% |
| Films straight to digital | 37% | 37% | 46% | 45% |
| Average acting skill | 58.4 | 58.7 | 58.7 | 58.7 |
| Craft, first / middle / last year | 66.2 / 69.9 / 70.4 | 66.2 / 69.4 / 69.8 | 66.1 / 70.9 / 70.7 | 66.1 / 70.5 / 70.7 |

Craft settles by the middle of a 30-year run and does not climb after it.

Commands: `npm run sim -- --years 8 --runs 32 --from 3000 --csv films.csv`, then `--years 30 --runs 4 --from 2200`. `npx tsx scripts/outcomes.ts films.csv` prints the tables in BALANCE.md. For the "before" side, check out commit `cd81307` and run the same line there. An 8-year run took 60 to 75 seconds for each world and a 30-year run about seven minutes, four at a time on four cores.

### Share of domestic distribution

| Company | Expected | 8 years, 0.6 | 8 years | Lowest and highest seed | 30 years, 0.6 | 30 years | Films a year |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Crownlight Entertainment | 26.0% | 26.2% | 26.3% | 21.6 to 31.7% | 27.0% | 26.8% | 20.3 |
| Atlas Motion Pictures | 20.0% | 20.8% | 19.5% | 15.9 to 23.1% | 19.3% | 17.9% | 23.0 |
| Meridian Entertainment | 11.4% | 10.9% | 10.5% | 8.6 to 13.3% | 10.4% | 7.3% | 7.8 |
| Redwood Studios | 10.4% | 11.8% | 11.3% | 9.7 to 14.0% | 12.1% | 12.1% | 16.6 |
| Stillwater Pictures | 7.0% | 7.9% | 8.4% | 6.8 to 10.5% | 7.8% | 7.9% | 15.8 |
| Summit Crest Pictures | 6.7% | 5.7% | 6.6% | 5.1 to 8.7% | 6.8% | 7.4% | 10.3 |
| Silvergate Entertainment | 5.7% | 7.2% | 7.0% | 4.2 to 9.4% | 7.4% | 7.8% | 12.0 |
| Horizon Pictures | 3.9% | 3.1% | 3.8% | 2.5 to 5.6% | 2.6% | 4.2% | 12.2 |
| Other companies | 9.0% | 6.3% | 6.7% | 5.2 to 8.8% | 6.7% | 8.5% | 46.8 |

Smaller companies now gain ground over the decades, and Meridian, which makes few and large films, loses some.

### Genres

Share of domestic gross, and the median return on a film.

| Genre | Reference | 8 years, 0.6 | 8 years | 30 years | Median return, 0.6 | 0.7 |
| --- | --- | --- | --- | --- | --- | --- |
| Drama | 9% | 12.0% | 10.9% | 13.8% | -2% | 12% |
| Comedy | 12% | 13.4% | 12.3% | 11.3% | -1% | 11% |
| Action | 35% | 28.4% | 32.0% | 32.1% | 2% | 12% |
| Science fiction | 15% | 14.5% | 15.9% | 14.4% | 11% | 23% |
| Thriller | 7% | 10.3% | 8.2% | 7.9% | -14% | -3% |
| Horror | 13% | 11.6% | 10.7% | 12.5% | 5% | 13% |
| Musical | 8% | 9.4% | 9.7% | 7.9% | 12% | 34% |
| Documentary | 1% | 0.4% | 0.3% | 0.2% | 38% | 60% |

Percentiles by budget, execution and kind of film, and what falls short, are in [BALANCE.md](BALANCE.md).

## Player strategies

Eight fixed plans: `npm run sim -- --bots --years 6 --runs 12 --from 2100`. One kind of film only: `--bots --stress --years 6 --runs 6 --from 2500`. By difficulty: `--bots --years 5 --runs 4 --from 2400 --difficulty easy` or `hard`. Long careers: `--bots --learners --plans "Learner, careful/Learner, ambitious" --years 15 --runs 4 --from 2300`. One decision at a time: `npx tsx scripts/effects.ts pairs 6`. What a score is worth: `npx tsx scripts/effects.ts ratings 6`. What more money does: `npx tsx scripts/spend.ts 4`. Runs worth reading: `npx tsx scripts/stories.ts 4 sprint6a`. Market research, not measured again in 0.7: `npx tsx scripts/research.ts 6 3`. Results are in [BALANCE.md](BALANCE.md).

## Notices

In nine automated careers, news about a rival's date near one of the player's films came 0 to 16 times in the last year. It never stops time. Notices of one film moving back and forth are at least three weeks apart.

## Size and speed

One career of the careful learner in each version, on the development machine, played for 30 years by the program.

| Year | State as text, 0.6 | 0.7 | Saved file, 0.6 | 0.7 | One week, median, 0.6 | 0.7 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 3.5 MB | 3.6 MB | 0.83 MB | 0.85 MB | 72 ms | 85 ms |
| 5 | 10.1 MB | 10.1 MB | 2.4 MB | 2.4 MB | not timed | not timed |
| 10 | 17.7 MB | 17.8 MB | 4.1 MB | 4.1 MB | 123 ms | 116 ms |
| 20 | 32.5 MB | 33.3 MB | 7.4 MB | 7.5 MB | 145 ms | 133 ms |
| 30 | 47.9 MB | 49.5 MB | 10.9 MB | 11.1 MB | 155 ms | 140 ms |

Times are the average of two runs of 26 weeks in each version, taken in turn with nothing else running. They move by about 15% between runs, so read them as no slower than 0.6. Early versions of this sprint were a third slower, until three lists that were rebuilt for every campaign and actor were built once a week. A 30-year save is 2 to 3% larger than in 0.6: who came to each film, who played each part, the record book and one page a year.

## Not covered

Safari and Firefox were not available. Nor were physical phones, real screen readers, or play by people other than the developer.
