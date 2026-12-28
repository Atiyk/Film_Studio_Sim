# Testing

## Suites

| Command | Covers | Last result |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint` | Strict TypeScript, ESLint | Clean |
| `npm test` | 63 engine and save tests in 8 files, about 45 s | All pass |
| `npm run e2e -- --trace off` | 8 scenarios in the production build, each at phone (390 x 844) and desktop (1280 x 860), about 75 s | 16 of 16 pass |

`npm run e2e` reuses a server already running on port 4173. If one is running, rebuild first or it will test old code.

The engine tests check behavior, not only return values: a gifted unknown beats a famous average actor, money opens a bad film but cannot hold it, direct competition hurts more than unrelated competition, circuits add and remove screens, series tire and recover, a reloaded game continues identically, and every dollar of cash appears in the ledger.

The browser tests play complete films. One is made by hand and self-released. One uses delegated casting and a negotiated distribution deal. Others cover a schedule clash, a run extension, export and import, a damaged save, offline play, and every screen's fit and control names.

## Invariants

`src/sim/invariants.ts` runs inside the long simulations and the bots. It checks for double-booked people, oversold screens or seats, ratings out of range, gross that does not match its weeks, receipts that do not add up, overpaid contracts or investors, and any `NaN` or `undefined`.

## Industry runs

Ten years with no player, final code except for one later change that only affects what a player may ask circuits (`npm run sim -- --years 10 --seeds alpha,hotel,kilo`). Invariants held in all three.

| | alpha | hotel | kilo |
| --- | --- | --- | --- |
| Domestic box office by year, $B | 5.9 to 8.4 | 6.4 to 9.4 | 6.8 to 9.1 |
| Films a year | 114 to 141 | 109 to 136 | 112 to 136 |
| Median return on a film | 17% | 24% | 29% |
| Films that lose money | 41% | 37% | 37% |
| Biggest opening weekend, $M | 89 | 82 | 97 |
| Median run, weeks | 9 | 10 | 9 |
| Critics, mean and spread | 57, 25 | 59, 23 | 60, 22 |
| Share of top three studios | 54% | 53% | 61% |
| Studios open / closed | 16 / 0 | 15 / 1 | 14 / 1 |

Two 50-year worlds also held every invariant. Domestic box office levelled off near $10B, with 14 studios open at the end. Film returns were lower than in the ten-year runs, at 3% and -11% for the median film, so very long careers are played in a tougher market. Those two runs predate the final home income change. The 20-year runs in `npm test` include it.

## Player strategies

Five automated plans, six seeds (`p1` to `p6`), six years, Standard difficulty. Figures are studios ending with positive cash.

| Plan | Before the home income change | After |
| --- | --- | --- |
| Prestige house | 1 of 6 | 6 of 6 |
| Thrifty horror | 3 of 6 | 5 of 6 |
| Self-releaser | 3 of 6 | 4 of 6 |
| Star chaser | 2 of 6 | 3 of 6 |
| Crowd pleaser | 3 of 6 | 2 of 6 |
| All | 12 of 30 | 20 of 30 |

No studio closed. Six seeds per plan is too few to rank the plans against each other.

## Size and speed

Development machine, industry only.

| Year | In memory | Saved | Time per week |
| --- | --- | --- | --- |
| 5 | 4.6 MB | 1.1 MB | 12 ms |
| 20 | 14.6 MB | 3.3 MB | 21 ms |
| 50 | 37.1 MB | 8.3 MB | 64 ms |

## Not covered

Safari, Firefox, physical phones, real screen readers, and play by people other than the developer.
