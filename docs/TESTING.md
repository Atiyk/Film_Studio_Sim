# Testing

## Suites

| Command | Covers | Last result |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint` | Strict TypeScript, ESLint | Clean |
| `npm test` | 265 engine and save tests in 18 files, eight to ten minutes with nothing else running | All pass |
| `npm run e2e -- --trace off` | 41 scenarios in the production build, each at phone (390 x 844) and desktop (1280 x 860) | All 82 pass |

`npm run e2e` reuses a server already running on port 4173. If one is running, rebuild first or it will test old code.

The engine tests check behavior, not only return values: a gifted unknown beats a famous average actor, money opens a bad film but cannot hold it, direct competition hurts more than unrelated competition, circuits book exactly the number agreed, a budget never grows unless the player raises it, exclusive people cannot be hired by anyone else, no research screen changes the game, a reloaded game continues identically, the best market research always matches the market, a department costs what it says, no rival is lost to bankruptcy, a concept never drops what the player chose, a rival bid is a real film with real money, films do not get better every year, and every dollar of cash appears in the ledger.

The newest engine tests cover the spread of results for the same film, runs that add up to their total and survive a reload, moments that cannot be fished for, late bids, digital offers, recasting and rest in a series, directions, test screenings, awards that follow the credits, and saves from every earlier version.

Since 0.6 they also cover what a tenth of a point is worth, near-copies against films that only share a genre, contracts that bring an actor back in a named part, a long series and a recast one, distributors who remember, milestones written once and kept after a reload, readiness and dates, starter films, passing time until a decision, and a real save from 0.5 opened and played on.

The browser tests play whole workflows: a first romantic comedy from a blank page to its analysis, saved and reopened; a self-released film with an exact campaign and bargained theatres; a series with a roadmap; scouting and signing people; years of industry news, awards and changing demand; a delegated film with a distributor; a clash resolved by moving the shoot; and a run extension. The newest cover the start screen after a first game, the tutorial through a stop and a reload, a creative direction and a private test screening, a digital offer and an opening weekend that is shown once. Others cover market research that shows words and no money, opening and canceling a department, the date picker, a film's profit and loss, and the trades in an empty and a busy industry. The rest cover export and import, a damaged save, a full disk, offline play, and the fit and control names of every screen in a new game and a later one.

The 0.6 scenarios are a first film made with a team from a starter idea, every story choice still reachable and kept, openings told once each with reduced motion, a digital-only film, milestones after a reload, a series contract used in the next film, and past films filtered by size. Some start from a prepared save, such as the one with two openings in one week. The two first-film stories are played from a new game.

## Invariants

`src/sim/invariants.ts` runs inside the long simulations and the bots. It checks for double-booked people, oversold screens or seats, ratings out of range, gross that does not match its weeks, receipts that do not add up, overpaid contracts or investors, and any `NaN` or `undefined`.

## Industry runs

No player, final economy. Invariants hold in all 40 runs. Each pair compares version 0.5 with 0.6 on the same seeds. A changed number reshuffles every world, so compare the averages and not single films.

| | 8 years, 0.5 | 0.6 | 20 years, 0.5 | 0.6 | 30 years, 0.5 | 0.6 |
| --- | --- | --- | --- | --- | --- | --- |
| Seeds | 32 | 32 | 4 | 4 | 4 | 4 |
| Domestic box office, mean, $B | 12.8 | 12.2 | 13.4 | 12.9 | 13.5 | PENDING |
| Worldwide, low / mean / high, $B | 27.7 / 32.5 / 36.5 | 26.0 / 31.2 / 35.7 | 28.4 / 34.1 / 36.4 | 27.3 / 32.9 / 36.8 | 28.4 / 34.5 / 37.2 | PENDING |
| Films a year | 142 to 193 | 145 to 197 | 136 to 198 | 147 to 196 | 132 to 198 | PENDING |
| Median return on a film | -6% | -2% | 4% | 4% | 1% | PENDING |
| Hits / losses | 18% / 53% | 19% / 51% | 19% / 48% | 19% / 48% | 18% / 50% | PENDING |
| Median run, multiple, second-week drop | 12 weeks, 4.36, 45% | 12 weeks, 4.23, 44% | 13 weeks, 4.10, 48% | 12 weeks, 4.00, 48% | 12 weeks, 3.93, 50% | PENDING |
| Critics, audience, mean / spread | 58 / 20, 6.87 / 0.90 | 60 / 19, 6.94 / 0.88 | 60 / 19, 6.97 / 0.88 | 61 / 19, 7.02 / 0.85 | 58 / 19, 6.91 / 0.90 | PENDING |
| Studios open / closed | 21 / 0 | 21 / 0 | 21 / 0 | 21 / 0 | 21 / 0 | PENDING |
| Series running | 54 | 56 | 107 | 106 | 143 | PENDING |
| Screens in use | 85% | 80% | 82% | 81% | 81% | PENDING |
| Films straight to digital | 36% | 37% | 43% | 45% | 43% | PENDING |
| Average acting skill | 57.6 | 58.5 | 58.1 | 59.1 | 57.6 | PENDING |
| Craft, first / middle / last year | 66.0 / 68.8 / 69.3 | 66.3 / 69.7 / 70.2 | 65.8 / 70.0 / 70.5 | 66.5 / 71.1 / 70.8 | 65.8 / 70.4 / 70.1 | PENDING |

Craft settles by year ten and does not climb after it. The industry is about the same size as in 0.5 and as steady.

Commands: `npm run sim -- --years 8 --runs 32 --from 1100`, then `--years 20` and `--years 30` with `--runs 4 --from 600`. Add `--csv films.csv` for one line per film, and `npx tsx scripts/outcomes.ts films.csv` for the tables in BALANCE.md.

### Share of domestic distribution

| Company | Expected | First year | 8 years, 0.5 | 8 years | Lowest and highest seed | 20 years | 30 years | Films a year |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Crownlight Entertainment | 26.0% | 26.3% | 26.7% | 25.5% | 21.9 to 30.0% | 25.9% | PENDING | 20.2 |
| Atlas Motion Pictures | 20.0% | 15.2% | 20.4% | 20.7% | 15.2 to 24.5% | 20.4% | PENDING | 22.8 |
| Meridian Entertainment | 11.4% | 10.7% | 11.5% | 11.4% | 8.3 to 14.7% | 10.4% | PENDING | 7.8 |
| Redwood Studios | 10.4% | 11.5% | 12.7% | 11.1% | 7.2 to 13.2% | 10.8% | PENDING | 16.4 |
| Stillwater Pictures | 7.0% | 8.5% | 7.7% | 8.3% | 5.3 to 11.1% | 9.1% | PENDING | 15.8 |
| Summit Crest Pictures | 6.7% | 3.6% | 5.9% | 6.0% | 3.9 to 8.0% | 5.0% | PENDING | 10.0 |
| Silvergate Entertainment | 5.7% | 11.6% | 6.6% | 7.0% | 4.8 to 9.6% | 7.9% | PENDING | 11.8 |
| Horizon Pictures | 3.9% | 3.9% | 2.9% | 3.5% | 1.8 to 5.3% | 3.2% | PENDING | 12.0 |
| Other companies | 9.0% | 8.7% | 5.7% | 6.5% | 4.5 to 8.2% | 7.4% | PENDING | 45.2 |

The first year follows the films already in the works, which are the same for everybody. That is why Silvergate starts high and Atlas low.

### Genres

Share of domestic gross, and the median return on a film.

| Genre | Reference | 8 years, 0.5 | 8 years | 20 years | 30 years | Median return, 0.5 | 0.6 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Drama | 9% | 10.8% | 12.5% | 12.5% | PENDING | -14% | -4% |
| Comedy | 12% | 13.3% | 13.7% | 15.0% | PENDING | -11% | -5% |
| Action | 35% | 28.4% | 29.2% | 29.9% | PENDING | 0% | 2% |
| Science fiction | 15% | 15.7% | 15.2% | 14.9% | PENDING | 8% | 7% |
| Thriller | 7% | 8.0% | 8.5% | 7.4% | PENDING | -22% | -9% |
| Horror | 13% | 12.8% | 11.6% | 13.8% | PENDING | 8% | 7% |
| Musical | 8% | 10.7% | 9.0% | 6.1% | PENDING | 11% | 19% |
| Documentary | 1% | 0.3% | 0.4% | 0.3% | PENDING | 7% | 32% |

Percentiles by budget, execution and kind of film, and what falls short, are in [BALANCE.md](BALANCE.md).

## Player strategies

Eight fixed plans: `npm run sim -- --bots --years 6 --runs 12 --from 500`. Players who learn, and three who differ only in variety: the same with `--learners`. By difficulty: `--years 5 --runs 6 --from 520 --difficulty easy` or `hard`. Long careers: `--learners --plans "Learner, careful/Learner, ambitious" --years 15 --runs 4 --from 700`. Market research: `npx tsx scripts/research.ts 6 3`. One decision at a time: `npx tsx scripts/effects.ts pairs 6`. What a score is worth: `npx tsx scripts/effects.ts ratings 8`. Runs worth reading: `npx tsx scripts/stories.ts 5 stories`. Results are in [BALANCE.md](BALANCE.md).

## Notices

In nine automated careers, news about a rival's date near one of the player's films came 0 to 16 times in the last year. It never stops time. Notices of one film moving back and forth are at least three weeks apart.

## Size and speed

One world on the development machine, with the whole test suite running beside it, so these are on the slow side.

| | 10 years | 20 years | 30 years |
| --- | --- | --- | --- |
| One week, median / slowest | 62 / 165 ms | 74 / 215 ms | 77 / 237 ms |
| State as text | 16.3 MB | 28.7 MB | 41.0 MB |
| Saved file | 3.8 MB | 6.6 MB | 9.4 MB |
| Packing / opening a save | 0.6 / 0.5 s | 1.0 / 0.7 s | 1.4 / 1.1 s |

Saves are about a quarter larger than in 0.4, because there are more films, longer runs and more series. Weeks had slowed to about 170 ms in year twenty while the new rules were being built. Listing each studio's films once a week, and two similar changes, brought that to about 90 ms. Forty weeks from the same 20-year career gave byte-identical results before and after. A save waits for a pause of up to ten seconds in a long career, so it does not interrupt a click.

## Not covered

Safari and Firefox were not available. Nor were physical phones, real screen readers, or play by people other than the developer.
