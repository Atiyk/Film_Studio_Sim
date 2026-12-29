# Testing

## Suites

| Command | Covers | Last result |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint` | Strict TypeScript, ESLint | Clean |
| `npm test` | 242 engine and save tests in 17 files, six to eight minutes | All pass |
| `npm run e2e -- --trace off` | 34 scenarios in the production build, each at phone (390 x 844) and desktop (1280 x 860) | All 68 pass |

`npm run e2e` reuses a server already running on port 4173. If one is running, rebuild first or it will test old code.

The engine tests check behavior, not only return values: a gifted unknown beats a famous average actor, money opens a bad film but cannot hold it, direct competition hurts more than unrelated competition, circuits book exactly the number agreed, a budget never grows unless the player raises it, exclusive people cannot be hired by anyone else, no research screen changes the game, a reloaded game continues identically, the best market research always matches the market, a department costs what it says, no rival is lost to bankruptcy, a concept never drops what the player chose, a rival bid is a real film with real money, films do not get better every year, and every dollar of cash appears in the ledger.

The newest engine tests cover the spread of results for the same film, runs that add up to their total and survive a reload, moments that cannot be fished for, late bids, digital offers, recasting and rest in a series, directions, test screenings, awards that follow the credits, and saves from every earlier version.

The browser tests play whole workflows: a first romantic comedy from a blank page to its analysis, saved and reopened; a self-released film with an exact campaign and bargained theatres; a series with a roadmap; scouting and signing people; years of industry news, awards and changing demand; a delegated film with a distributor; a clash resolved by moving the shoot; and a run extension. The newest cover the start screen after a first game, the tutorial through a stop and a reload, a creative direction and a private test screening, a digital offer and an opening weekend that is shown once. Others cover market research that shows words and no money, opening and canceling a department, the date picker, a film's profit and loss, and the trades in an empty and a busy industry. The rest cover export and import, a damaged save, a full disk, offline play, and the fit and control names of every screen in a new game and a later one.

## Invariants

`src/sim/invariants.ts` runs inside the long simulations and the bots. It checks for double-booked people, oversold screens or seats, ratings out of range, gross that does not match its weeks, receipts that do not add up, overpaid contracts or investors, and any `NaN` or `undefined`.

## Industry runs

No player, final economy. Invariants hold in all 40 runs. Each pair compares version 0.4 with 0.5 on the same seeds. A changed number reshuffles every world, so compare the averages and not single films.

| | 8 years, 0.4 | 0.5 | 20 years, 0.4 | 0.5 | 30 years, 0.4 | 0.5 |
| --- | --- | --- | --- | --- | --- | --- |
| Seeds | 32 | 32 | 4 | 4 | 4 | 4 |
| Domestic box office, mean, $B | 11.1 | 12.8 | 11.8 | 13.3 | 12.0 | 13.5 |
| Worldwide, low / mean / high, $B | 22.2 / 28.3 / 31.0 | 29.2 / 32.6 / 34.9 | 22.8 / 30.0 / 32.8 | 29.1 / 33.8 / 36.1 | 22.8 / 30.5 / 32.8 | 29.1 / 34.3 / 36.6 |
| Films a year | 142 to 163 | 152 to 183 | 123 to 162 | 151 to 188 | 120 to 162 | 151 to 191 |
| Median return on a film | 13% | -6% | 19% | 4% | 15% | 4% |
| Hits / losses | 20% / 44% | 18% / 53% | 21% / 40% | 19% / 49% | 19% / 43% | 17% / 48% |
| Median run, multiple, second-week drop | 11 weeks, 4.26, 37% | 12 weeks, 4.31, 46% | 12 weeks, 4.13, 39% | 13 weeks, 4.13, 48% | 11 weeks, 4.02, 40% | 12 weeks, 3.80, 50% |
| Critics, audience, mean / spread | 57 / 20, 6.71 / 0.87 | 59 / 20, 6.88 / 0.90 | 56 / 20, 6.72 / 0.87 | 59 / 19, 6.97 / 0.87 | 55 / 20, 6.64 / 0.87 | 59 / 19, 6.89 / 0.88 |
| Studios open / closed | 21 / 0 | 21 / 0 | 21 / 0 | 21 / 0 | 21 / 0 | 21 / 0 |
| Series running | 42 | 58 | 81 | 114 | 107 | 148 |
| Screens in use | 65% | 85% | 65% | 83% | 64% | 82% |
| Films straight to digital | 36% | 36% | 43% | 43% | 43% | 44% |
| Craft, first / middle / last year | 64.9 / 67.3 / 68.1 | 65.9 / 68.8 / 69.4 | 64.8 / 69.0 / 68.9 | 65.9 / 70.3 / 70.6 | 64.8 / 69.0 / 68.5 | 65.9 / 70.6 / 70.3 |

Craft settles by year ten and does not climb after it. The industry is about a tenth larger than in 0.4 and as steady.

Commands: `npm run sim -- --years 8 --runs 8 --from 1` and `--runs 24 --from 101`, then `--years 20` and `--years 30` with `--runs 4 --from 201`. Add `--csv films.csv` for one line per film.

### Share of domestic distribution

| Company | Expected | First year | 8 years, 0.4 | 8 years | Lowest and highest seed | 20 years | 30 years | Films a year |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Crownlight Entertainment | 26.0% | 29.0% | 25.7% | 27.1% | 22.2 to 31.1% | 25.6% | 24.4% | 20.3 |
| Atlas Motion Pictures | 20.0% | 14.7% | 23.4% | 20.5% | 15.9 to 26.9% | 23.0% | 23.3% | 22.7 |
| Redwood Studios | 10.4% | 11.9% | 11.0% | 12.2% | 9.9 to 14.6% | 11.7% | 11.5% | 16.6 |
| Meridian Entertainment | 11.4% | 9.6% | 11.3% | 11.3% | 8.5 to 14.1% | 10.9% | 10.0% | 7.8 |
| Stillwater Pictures | 7.0% | 7.8% | 8.9% | 8.0% | 5.1 to 10.4% | 8.7% | 9.5% | 15.8 |
| Silvergate Entertainment | 5.7% | 12.0% | 5.9% | 6.9% | 4.0 to 10.9% | 6.5% | 6.3% | 12.0 |
| Summit Crest Pictures | 6.7% | 3.4% | 5.5% | 5.5% | 3.7 to 8.7% | 6.4% | 7.3% | 9.9 |
| Horizon Pictures | 3.9% | 3.4% | 3.3% | 3.0% | 2.0 to 4.5% | 2.2% | 2.6% | 11.9 |
| Other companies | 9.0% | 8.1% | 5.0% | 5.7% | | 5.0% | 5.1% | 45.4 |

The first year follows the films already in the works, which are the same for everybody. That is why Silvergate starts high and Atlas low.

### Genres

Share of domestic gross, and the median return on a film.

| Genre | Reference | 8 years, 0.4 | 8 years | 20 years | 30 years | Median return, 0.4 | 0.5 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Drama | 9% | 10.7% | 11.1% | 12.5% | 12.8% | 2% | -16% |
| Comedy | 12% | 14.1% | 14.1% | 13.9% | 14.6% | 10% | -6% |
| Action | 35% | 27.6% | 28.1% | 29.3% | 28.7% | 21% | 6% |
| Science fiction | 15% | 14.9% | 14.7% | 16.0% | 14.9% | 19% | 0% |
| Thriller | 7% | 8.9% | 8.9% | 6.2% | 6.4% | -1% | -26% |
| Horror | 13% | 12.7% | 13.1% | 13.4% | 14.4% | 31% | 6% |
| Musical | 8% | 10.9% | 9.7% | 8.5% | 7.9% | 27% | 10% |
| Documentary | 1% | 0.2% | 0.3% | 0.2% | 0.2% | -15% | -6% |

Percentiles by budget, execution and kind of film, and what falls short, are in [BALANCE.md](BALANCE.md).

## Player strategies

Eight automated plans: `npm run sim -- --bots --years 6 --runs 8 --from 301`, with `--difficulty easy` or `hard`, or `--stage established`, `mini` or `major`. Market research: `npx tsx scripts/research.ts 6 3`. One decision at a time: `npx tsx scripts/effects.ts pairs 6`. How often events happen: `npx tsx scripts/effects.ts years 4`. Results are in [BALANCE.md](BALANCE.md).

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
