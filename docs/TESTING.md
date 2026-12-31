# Testing

## Suites

| Command | Covers | Last result |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint` | Strict TypeScript, ESLint | Clean |
| `npm test` | 336 engine and save tests in 21 files, about 15 minutes on four cores | All pass |
| `npm run e2e -- --trace off` | 56 scenarios in the production build, each at phone (390 x 844) and desktop (1280 x 860) | All 112 pass |

`npm run e2e` reuses a server already running on port 4173. If one is running, rebuild first or it will test old code.

The engine tests check behavior, not only return values: a gifted unknown beats a famous average actor, money opens a bad film but cannot hold it, direct competition hurts more than unrelated competition, circuits book exactly the number agreed, a budget never grows unless the player raises it, exclusive people cannot be hired by anyone else, no research screen changes the game, a reloaded game continues identically, the best market research always matches the market, a department costs what it says, no rival is lost to bankruptcy, a concept never drops what the player chose, a rival bid is a real film with real money, films do not get better every year, and every dollar of cash appears in the ledger.

The newest engine tests cover the spread of results for the same film, runs that add up to their total and survive a reload, moments that cannot be fished for, late bids, digital offers, recasting and rest in a series, directions, test screenings, awards that follow the credits, and saves from every earlier version.

Since 0.6 they also cover what a tenth of a point is worth, near-copies against films that only share a genre, contracts that bring an actor back in a named part, a long series and a recast one, distributors who remember, milestones written once and kept after a reload, readiness and dates, starter films, passing time until a decision, and a real save from 0.5 opened and played on.

Since 0.7 they cover the first film through the default button to the exact week it opens (`tests/release.test.ts`), what does and does not stop time around an opening, and an opening report that stays as it was. `tests/sprint6.test.ts` covers a real save from 0.6, every ticket counted in one crowd, characters played by several actors, new generations, two series in one film counted once in every total, offers compared on the same ground, team priorities that change who is hired, warnings on a full slate, records that keep who held them before, the yearly review, partnerships from the credits, old research kept word for word, rivals who follow public hits, and what more money does for a mid-size film.

Since 0.8, `tests/sprint7.test.ts` covers the start against published figures, a shortage that shrinks with the number of people who care and closes when films fill it, services that run out of places, a rival's year against its cash and people, an event for a film that is one and for one that is not, territories held back, a series that wears out, two answers and no third, script bids won and lost, a script put away and taken up unchanged, every kind of revision, people attached in name and in ink, the weekly trades and the yearbook against the charts, a save written a piece at a time equal to one written at once, and a real save from 0.7 opened and played on.

Older tests whose limits or setup changed with the rules, listed so that nobody has to look for them. A rival after the same people is now compared over four worlds instead of one and must cost at least three times what an unrelated one does, and the unrelated one may cost up to 18% instead of 14%: it took about 14% off on average, from 8%, because theatres are fuller where the films are. A praised documentary with a crowd behind it must earn 2.5 times one without, from 4, and it does better in each of six worlds. A worn-out series needs two years of rest to recover, not one. The test of a small advertising limit uses a dance film.

The browser tests play whole workflows: a first romantic comedy from a blank page to its analysis, saved and reopened; a self-released film with an exact campaign and bargained theatres; a series with a roadmap; scouting and signing people; years of industry news, awards and changing demand; a delegated film with a distributor; a clash resolved by moving the shoot; and a run extension. The newest cover the start screen after a first game, the tutorial through a stop and a reload, a creative direction and a private test screening, a digital offer and an opening weekend that is shown once. Others cover market research that shows words and no money, opening and canceling a department, the date picker, a film's profit and loss, and the trades in an empty and a busy industry. The rest cover export and import, a damaged save, a full disk, offline play, and the fit and control names of every screen in a new game and a later one.

The 0.6 scenarios are a first film made with a team from a starter idea, every story choice still reachable and kept, openings told once each with reduced motion, a digital-only film, milestones after a reload, a series contract used in the next film, and past films filtered by size. Some start from a prepared save, such as the one with two openings in one week. The two first-film stories are played from a new game.

The 0.7 scenarios are a first film with a priority chosen before anybody is hired, a 0.6 save that stops at its opening weekend, offers compared, countered and signed, a sequel, a new generation and a crossover, a full slate sorted, filtered and handed over, and the year in review, records, partnerships and old research with their empty states. The first and second start from a new game and a real old save. The other four start from states built by the engine's own commands for the test, not from natural play.

The 0.8 scenarios are the tutorial, played four ways by a robot that presses only what is lit: to the end by hand, with a team and a reload in the middle of talks, with a sale to a service, and skipped and picked up again. Then a revision, a script put away and taken up again, a rival bid beaten, the two readings on Create and in the list, the trades with a film's run and the yearbook, and a 0.7 save opened. The tutorial starts from a new game. The others start from states built by the engine's own commands, and the last from a real old save.

An automated accessibility check (axe, WCAG 2.1 A and AA) on nine new or changed screens, light and dark, at both sizes, found one contrast fault, now fixed. That was in 0.7. It is not part of the suite and was not run again.

## Invariants

`src/sim/invariants.ts` runs inside the long simulations and the bots. It checks for double-booked people, oversold screens or seats, ratings out of range, gross that does not match its weeks, receipts that do not add up, overpaid contracts or investors, and any `NaN` or `undefined`. Since 0.7 also yearly and studio totals that do not add up, crowds that do not match tickets, a shared film counted twice, and records out of order.

## Industry runs

No player, final economy. Invariants hold in all 35 runs. The first two columns are the same 32 seeds, 3001 to 3032. The long runs are three worlds of 25 years in 0.8 (2201 to 2203) beside the four of 30 years published for 0.7. A changed number reshuffles every world, so compare the averages and not single films.

| | 8 years, 0.7 | 0.8 | 30 years, 0.7 | 25 years, 0.8 |
| --- | --- | --- | --- | --- |
| Seeds | 32 | 32 | 4 | 3 |
| Domestic box office, mean, $B | 12.0 | 11.2 | 13.0 | 12.6 |
| Worldwide, low / mean / high, $B | 26.3 / 31.0 / 35.3 | 19.5 / 29.3 / 34.7 | 27.4 / 33.3 / 36.3 | 19.5 / 32.7 / 36.2 |
| Films a year | 145 to 208 | 120 to 205 | 145 to 206 | 126 to 187 |
| Median return on a film | 10% | -2% | 11% | 4 to 12% |
| Hits / losses | 22% / 46% | 21% / 51% | 20% / 45% | 24 to 26% / 46 to 49% |
| Median run, multiple, second-week drop | 11 weeks, 4.10, 45% | 10 weeks, 4.16, 43% | 11 weeks, 3.69, 50% | 9 to 10 weeks, 3.95, 47% |
| Critics, audience, mean / spread | 59 / 20, 6.90 / 0.90 | 58 / 20, 6.86 / 0.91 | 60 / 19, 6.98 / 0.86 | 60 / 19, 7.00 / 0.88 |
| Studios open / closed | 21 / 0 | 21 / 0 | 21 / 0 | 21 / 0 |
| Series running | 59 | 54 | 149 | 111 to 125 |
| Screens in use | 79% | 79% | 80% | 74 to 79% |
| Films straight to digital | 37% | 32% | 45% | 42% |
| Average acting skill | 58.7 | 58.1 | 58.7 | 59 |
| Craft of all films, year 1 / 10 / 20 / 25 | not kept | 66.1 in year 1, 66.9 in year 8 | see 0.7 | 66.3 / 68.9 / 69.1 / 68.2 |

Craft settles by year ten and does not climb after it.

The first year is the one built from published figures. Domestic theatres took $8.60B on average in the 32 worlds, between $7.9B and $9.2B, from 128 films and 573 million tickets at the game's $15. In 0.7 it was $11.16B from 178. From year two to seven the average is $11.57B, from $12.10B. The game's year has more hits than real ones since 2020: see [BALANCE.md](BALANCE.md).

How films are released, a year, years two to seven:

| | Wide | Limited | Platform | Event | Straight to digital |
| --- | --- | --- | --- | --- | --- |
| 0.7 | 65.7 | 101.0 | 2.4 | not in the game | 59.8 |
| 0.8 | 60.4 | 96.6 | 1.8 | 2.3 | 49.1 |

Commands: `npm run sim -- --years 8 --runs 32 --from 3000 --csv films.csv`, then `--years 25 --runs 3 --from 2200`. `npx tsx scripts/outcomes.ts films.csv` prints the tables in BALANCE.md. For the "before" side, check out commit `6d5ddfa` and run the same line there.

### Share of domestic distribution

| Company | Expected | 8 years, 0.7 | 8 years | Lowest and highest seed | 25 years | Films a year |
| --- | --- | --- | --- | --- | --- | --- |
| Crownlight Entertainment | 26.0% | 26.3% | 27.8% | 22.5 to 33.6% | 28.5% | 19.6 |
| Atlas Motion Pictures | 20.0% | 19.5% | 21.0% | 15.5 to 26.1% | 21.5% | 21.5 |
| Meridian Entertainment | 11.4% | 10.5% | 10.7% | 9.1 to 13.5% | 9.6% | 7.2 |
| Redwood Studios | 10.4% | 11.3% | 9.8% | 5.6 to 12.7% | 12.3% | 14.5 |
| Stillwater Pictures | 7.0% | 8.4% | 7.6% | 5.3 to 10.5% | 7.0% | 14.1 |
| Summit Crest Pictures | 6.7% | 6.6% | 6.4% | 3.5 to 10.1% | 7.1% | 9.6 |
| Silvergate Entertainment | 5.7% | 7.0% | 6.0% | 4.3 to 8.0% | 3.2% | 10.7 |
| Horizon Pictures | 3.9% | 3.8% | 3.5% | 1.8 to 5.6% | 2.1% | 11.1 |
| Other companies | 9.0% | 6.7% | 7.2% | 5.2 to 10.8% | 8.7% | 44.3 |

One smaller company, Lodestar, reached 5.8% over the 25 years, more than Silvergate and Horizon kept.

### Genres

Share of domestic gross. The reference sets the first year only.

| Genre | Reference | 8 years, 0.7 | 8 years | 25 years |
| --- | --- | --- | --- | --- |
| Drama | 12% | 12.2% | 15.4% | 17.5% |
| Comedy | 16% | 17.6% | 15.6% | 13.3% |
| Action | 30% | 24.9% | 26.8% | 21.7% |
| Science fiction | 13% | 14.0% | 16.0% | 20.3% |
| Thriller | 6% | 8.7% | 5.7% | 5.4% |
| Horror | 12% | 11.6% | 12.2% | 12.1% |
| Musical | 10% | 10.5% | 8.1% | 9.6% |
| Documentary | 1% | 0.4% | 0.1% | 0.0% |

Counted from the films themselves on both sides. The table published for 0.7 said domestic and showed worldwide shares, where action weighs more: 32% then, 34% now.

Percentiles by budget, execution and kind of film, and what falls short, are in [BALANCE.md](BALANCE.md).

## Player strategies

Eight fixed plans: `npm run sim -- --bots --years 6 --runs 12 --from 2100`. One kind of film only: `--bots --stress --years 6 --runs 6 --from 2500`. By difficulty: `--bots --years 5 --runs 4 --from 2400 --difficulty easy` or `hard`. Healthy, tired and burned series: `npx tsx scripts/series.ts`. The same film by every way out: `npx tsx scripts/routes.ts`. Long careers, not measured again in 0.8: `--bots --learners --plans "Learner, careful/Learner, ambitious" --years 15 --runs 4 --from 2300`. One decision at a time: `npx tsx scripts/effects.ts pairs 6`. What a score is worth: `npx tsx scripts/effects.ts ratings 6`. What more money does: `npx tsx scripts/spend.ts 4`. Runs worth reading: `npx tsx scripts/stories.ts 4 sprint6a`. Market research: `npx tsx scripts/research.ts 6 3`. Results are in [BALANCE.md](BALANCE.md).

## Notices

In nine automated careers, news about a rival's date near one of the player's films came 0 to 16 times in the last year. It never stops time. Notices of one film moving back and forth are at least three weeks apart.

## Size and speed

One career on the same seed in each version, played by the program for 30 years with no films of its own. "One week" is the engine alone: the average of two runs of 26 weeks, taken in turn with nothing else running.

| Year | State as text, 0.7 | 0.8 | Saved file, 0.7 | 0.8 | One week, median, 0.7 | 0.8 | Slowest of 26, 0.8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 3.5 MB | 2.9 MB | 0.8 MB | 0.7 MB | 63 ms | 55 ms | 89 ms |
| 10 | 17.2 MB | 16.0 MB | 4.0 MB | 3.6 MB | 92 ms | 82 ms | 115 ms |
| 20 | 30.7 MB | 28.2 MB | 6.9 MB | 6.3 MB | 104 ms | 78 ms | 104 ms |
| 30 | 44.6 MB | 40.0 MB | 10.0 MB | 8.9 MB | 113 ms | 73 ms | 101 ms |

A week now takes 11 to 13% less time in the first ten years, 25% less at year 20 and 35% less at year 30, and stops growing with the career. Part of that comes from there being about a tenth fewer films.

In the browser, a week at year 20 was on screen 80 to 90 ms after the press, from 100 to 115 ms. The wait people felt was somewhere else: an autosave after the week stopped the page for 270 to 320 ms. It is now written between frames, in pieces of about 12 ms, and starts again if the player presses on. A tab that is hidden or closed, and any save by hand, still writes in one go.

## Not covered

Safari and Firefox were not available. Nor were physical phones, real screen readers, or play by people other than the developer.
