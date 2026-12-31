# Eighth sprint: from 0.8 to 0.9

What the eighth brief asked for, where it lives, what was decided and what was found on the way. Results are in [BALANCE.md](BALANCE.md), what is tested in [TESTING.md](TESTING.md), save changes in [SAVES.md](SAVES.md), and the rules in [SIMULATION.md](SIMULATION.md). The baseline is commit `74f6d0c`.

## Scope

Growing a studio should feel earned and worth it. Small and middle films should pay about as often as they did in 0.7, without a new safe recipe. The largest films should be rarer events. A series should be a risk as well as a comfort. The industry around the player should have things happening in it. The shared start, the three starting amounts, exact budgets, weekly play, five sections, three offers to a person and one counteroffer to a company are unchanged. The release calendar, how long competition is counted and how research is laid out were left alone on purpose, as the brief asked.

## Checklist

| Brief | Built in | Checked by |
| --- | --- | --- |
| 1 Small and middle films | `marketing.everywhere`, `onScreen()` in `systems/filmmath.ts`, shared campaigns in `systems/distribution.ts`, reserves in `systems/rivals.ts` | "money for small and middle films", tables by budget in [BALANCE.md](BALANCE.md) |
| 2 Giants and events | `occasionOf()` in `systems/boxoffice.ts`, news abroad in `systems/response.ts` | Counts past $100M to $2B |
| 3 Series between approval and opening | `Film.approved`, `stepFranchises()`, `expected()`, `familiar()` | "a series and the day it opens", `scripts/series.ts` |
| 4 Platform releases | `systems/platform.ts`, a decision with everything it costs | "a slow release", `e2e/sprint8.spec.ts` |
| 5 Rival cash | `reserveOf()` and `distribute()` in `systems/rivals.ts` | "money rivals have no use for", long runs |
| 6 Digital, meant or not | `forHome()` in `systems/slate.ts`, `skipTheatres()` in `systems/ai.ts`, rivalry in `systems/digital.ts` | "films nobody buys", "services after the same film" |
| 7 A record that pays | `systems/standing.ts`, `sim/milestones.ts` | "a commercial record", "measuring a career" |
| 8 What everybody knows | `systems/research.ts`, `insight/intel.ts` | "what everybody knows about the market", `scripts/research.ts` |
| 9 Left alone | Nothing | The older tests for those parts still pass |
| 10 Trade press | `systems/coverage.ts`, `config/lines.ts` | "the trade press": each story is compared with the record |
| 11 Tutorial | `ui/tour.ts`, `ui/components/Tour.tsx` | The robot in `e2e/sprint7.spec.ts`, "the first film, with fewer stops" |
| 12 Two things to compete for | `systems/boxoffice.ts` | "screens and audiences are two different things to compete for" |
| 13 Rivals that rise and fall | `resize()` in `systems/rivals.ts`, `breakout()` in `systems/ai.ts` | "rivals that rise and fall", 30-year runs |
| 14 Unknown talent | `systems/talent.ts`, `ui/talentTools.ts` | "people nobody has heard of" |
| 15 A slate, and people with plans | `insight/slate.ts`, `ui/components/Slate.tsx`, `systems/proposals.ts`, `ui/components/Proposals.tsx` | "looking after many films", "somebody with several films in mind", `e2e/sprint8.spec.ts` |
| 16 Very large films | `marketing.event`, `production.top`, the note before a large commitment in `film/Budget.tsx` | "is an event only when it is good", `scripts/effects.ts` |
| 17 Rankings, the year, what is coming | `insight/review.ts`, `industry/Rankings.tsx`, `industry/Yearbook.tsx`, `anticipated()` | "a year worth remembering", `e2e/sprint8.spec.ts` |
| 18 Players that learn, larger starts | `sim/bot.ts`, `sim/cli.ts --stage`, `sim/milestones.ts` | Tables in [BALANCE.md](BALANCE.md) |

## Decisions

- **No bonus for small budgets.** What was wrong was the price of being known and rivals' crowding. A middle film no longer pays to tell everybody about itself, a distributor may carry part of the campaign, and rivals answer to their cash. Weak films fail as deeply as before.
- **Documentaries were not touched.** The 0.8 correction stands.
- **An event is a crowd, not a budget.** Being large against that week's moviegoers, and holding most of its attention, brings out people who were staying in. Two giants in one week share that.
- **Money past the need fades and never stops at a line.** A $200M film can look like one if the story has a use for it.
- **Series fail because the public moved, not because a dice roll says so.** There is no failure rate. Interest moves while a film is made, and each new chapter has to be wanted again. Good work protects a second chapter well, a fifth hardly at all.
- **A signature still holds.** No hit reopens a fee that was agreed before it.
- **Going wider is a purchase.** Circuits offer what they have, the page says what it costs, and doing nothing is safe.
- **Rivals pay their owners.** Only what is left after reserves. The first version kept too little and rivals made a third fewer films, which made the game far too easy. That was the most important thing the learning players found.
- **A film nobody bought was not released.** Rivals' unsold films are finished and unseen, and say so.
- **A proven record is about money.** Prizes open other doors.
- **The public view is free and late.** It covers the world and North America. Paying for a team buys the other regions, freshness and certainty.
- **Nobody signs a plan for the player.** Proposals never go to a team, never stop the week twice, and passing costs nothing.
- **The tutorial asks only when there is something to decide.** Four stops where there were nine, and two of them take you to the next page. A fifth, the optional test screening, is offered to somebody who passes the edit a week at a time.
- **Test starts stay out of the game.** `--stage` plays three years first and then sets cash and standing. Nothing in the interface can reach it.

## Problems found and fixed along the way

| Found by | Problem | Fix |
| --- | --- | --- |
| Players that learn | Careers ended eight years worth about $1B | Rivals had paid out too much and made 125 films a year instead of 190. Reserves now cover films under way and the next ones |
| A test on weak marketing | A loved film that almost nobody had heard of could become news abroad and take $400M | Word crosses a border only when most people at home know the film |
| Counting chapters | A series still lost money only 7% of the time, however many chapters it had | `familiar()`: later chapters are not spared a cold reception for being well made |
| A test on films made for home | Rivals never made one | The plan judged the wrong price. A film or two a year is now meant for a service |
| The first shape of a new game | A game built from the old world file stopped at the first proposal | The world file carries the new fields, with every person and company unchanged |
| Reading old saves | Rival films without a buyer had audience scores | The upgrade files them as finished and never released |
| Counting where the largest hits came from | Films under $5M passed $250M far too often once rivals crowded them less | A small film fills fewer theatres at once, and word abroad starts later |
| The tutorial robot | It asked whether to keep the draft before the script was open | The question waits for the page it is about |
| The same film opened every way, 20 times | A slow release had become the best choice for nearly everything | Circuits offer about half as many screens at once |

## Results

Two questions, answered apart. The tables are in [BALANCE.md](BALANCE.md).

**Is the industry believable?** Mostly. Small and middle films lose money about four times in ten instead of six, near where 0.7 had them. Films over $100M still lose one time in four and as deeply. About five films a year pass $1B and one in three years passes $2B. Thirty-two worlds never used for tuning agree with the tuned ones to within about a point. Over 30 years no company closes, craft levels off, and series lose money 6% of the time in the first years and 16% in the last.

**Is a studio worth running?** Better than it was, and perhaps too kind. Seven of eight fixed plans end six years ahead of 0.8, prestige dramas end level, and none closes. A studio that lasts 25 years can hold several times the richest rival's cash. Players that learn are spread wide: 26 of 36 grew, 10 did not. Larger studios keep growing, and at that size the biggest films fail more than any other.

Everything here was played by programs. No person outside development has tried it, and a program does not get bored, confused or attached to a film.

## Against the brief

| Part | Result |
| --- | --- |
| 1 Small and middle films | Met. $5M to $15M loses 43% once settled, from 60%, and $15M to $40M 39%, from 51%. Worst cases are as deep |
| 2 Rarer giants, possible $2B | Met for $2B, 0.3 a year. Fewer films pass $100M and $250M. Films past $500M fell only from 19.8 to 18.5 a year |
| 3 Series risk | Partly met. Rivals' series lose about 7% in eight years and 16% after 25. A player can lose badly on one |
| 4 Platform releases | Met. 2.7 a year from 1.6, a decision the player pays for, and best only for films people talk about |
| 5 Rival cash | Met for most. The median rival holds $179M after 30 years. The richest still holds $6.2B, from $9.0B after 25 |
| 6 Digital | Met. Unwanted films fell from 20 to 13 a year, and one or two a year are made for home |
| 7 Commercial record | Met. Terms follow what was earned |
| 8 What everybody knows | Met |
| 9 Left alone | Nothing changed, as asked |
| 10 Trade press | Met. Every story is tested against the record |
| 11 Tutorial | Met. Four stops from nine. Time the player skips can pass the optional test screening, as before |
| 12 Screens and audiences | Met |
| 13 Rivals that rise and fall | Met over 30 years. The order changes, nobody is lost |
| 14 Unknown talent | Met |
| 15 Slates and proposals | Met. Up to 25 films |
| 16 Very large films | Met. They need a reason and still fail |
| 17 Rankings, the year, anticipated films | Met |
| 18 Learners and larger starts | Met, reported apart |
| 19 Checks | Met, except that Safari, Firefox and physical phones were not available |

## Known limits

- Studios grow well above 0.8 and 0.7. Whether that is fun or too easy needs real players.
- Too many films still pass $500M each year against recent real years.
- Rivals' series are safer than the player's, because rivals rest them in time.
- The largest rival's cash still grows, more slowly.
- Safari and Firefox were not available, nor physical phones or screen readers.

## Exact commands

```
npm run typecheck && npm run lint && npm test && npm run build && npm run e2e -- --trace off
npm run sim -- --years 8 --runs 32 --from 3000 --csv films.csv      # and --from 5000
npm run sim -- --years 30 --runs 4 --from 2200 --csv long.csv
npm run sim -- --bots --years 6 --runs 12 --from 2100
npm run sim -- --bots --learners --years 8 --runs 12 --from 4100
npm run sim -- --bots --stress --years 6 --runs 6 --from 2500
npm run sim -- --bots --years 5 --runs 4 --from 2400 --difficulty easy   # and hard
npm run sim -- --bots --stage emerging --plans "Learner, careful/Learner, ambitious/Diversified indie" --years 5 --runs 4 --from 4200
npm run sim -- --bots --stage established --plans "Learner, careful/Learner, ambitious/Bigger mainstream" --years 5 --runs 4 --from 4200
npm run sim -- --bots --stage major --plans "Learner, careful/Learner, ambitious/Franchise builder" --years 5 --runs 4 --from 4200
npm run sim -- --bots --plans "Learner, careful/Learner, ambitious" --years 15 --runs 4 --from 4100
npm run sim -- --bots --plans "Learner, careful/Learner, ambitious" --years 25 --runs 4 --from 4300
npx tsx scripts/research.ts
npx tsx scripts/effects.ts pairs 6      # and ratings 6, years 10
npx tsx scripts/series.ts; npx tsx scripts/routes.ts; npx tsx scripts/spend.ts 4
```

The "before" side is commit `74f6d0c` with the same lines.

