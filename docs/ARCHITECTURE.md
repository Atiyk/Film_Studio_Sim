# Architecture

React 19, TypeScript and Vite. There is no backend. The whole game is one JSON object in memory, saved to the browser's own storage.

```
src/ui  ──act()──►  src/engine/commands.ts  ──►  GameState  ◄──  src/engine/tick.ts
   ▲                                                 │
   └──────────────  src/engine/insight  ◄────────────┘
src/persistence  packs GameState into a file and upgrades old ones
src/sim          plays the engine with no interface: industry runs, bots, checks
```

## The parts

| Folder | Job | May not |
| --- | --- | --- |
| `engine/types.ts` | The whole domain model. `GameState` is plain JSON | Hold classes, dates, maps or `undefined` |
| `engine/commands.ts` | Everything a player can do. Each command returns a result or a plain reason | Move time |
| `engine/tick.ts` | Moves the world one week, in a fixed order | Be called by a screen directly |
| `engine/advance.ts` | Repeats the week until something needs the player | Decide anything for the player |
| `engine/systems/` | One file for each part of the business | Import from the interface |
| `engine/insight/` | Works out what the screens show | Change state or draw a random number. A test compares the state before and after |
| `engine/config/` | Every tuning number and content table | |
| `engine/gen/` | Builds worlds, people, names, titles and concepts | |
| `persistence/` | Packing, checksums, upgrades, save slots | |
| `scripts/` | Building the world, and measuring research and single decisions | |
| `sim/` | Command-line runs, eight player strategies, consistency checks | |
| `ui/store.ts` | The only place that holds the game | |
| `ui/screens/` | One file for each section, with a folder for its tabs | Edit state, except through `act()` |

## Where to find it

| Subject | Files |
| --- | --- |
| Departments: levels, cost, setup, effects | `config/departments.ts`, `systems/departments.ts` |
| Market research: what a survey finds, what the trade believes, and the words for both | `systems/research.ts`, `insight/intel.ts` |
| What the studio can put into a film | `systems/funding.ts` |
| What a studio's films have earned it with people, lenders and companies | `systems/access.ts`, `systems/standing.ts` |
| What a part asks, and whether a story's people carry it | `systems/demands.ts` |
| What a distributor is good at | `systems/specialty.ts` |
| What kind of company a rival is | `systems/playbook.ts` |
| What cannot wait, and what can be left alone | `insight/required.ts` |
| Who the studio's people would put forward | `ui/castingCall.ts` |
| Ideas, the people in them, and documentary subjects | `config/plots.ts`, `config/people.ts`, `config/subjects.ts` |
| How rivals grow, shrink and get refinanced | `systems/rivals.ts` |
| How many screens each region has | `systems/screens.ts` |
| Advice on release dates | `insight/dates.ts` |
| Rival offers for people the player is talking to | `systems/courtship.ts` |
| Career phases and highlights | `insight/careers.ts` |
| Ways to search for a cast | `ui/talentTools.ts` |
| What a film could do on paper, and what the public then makes of it | `systems/marketing.ts` (`knownPull`), `systems/response.ts` |
| Audiences that have been left waiting, and audiences that have had enough | `systems/room.ts`, `sameness()` in `systems/filmmath.ts` |
| What an audience score does to a run | `satisfaction()` and `devotion()` in `systems/response.ts` |
| Who saw a film and what they thought of it | `systems/audience.ts` |
| What each distributor has really done | `systems/houses.ts`, `insight/offers.ts`, `ui/screens/film/Offers.tsx` |
| How rivals react to somebody else's hit | `systems/follow.ts` |
| Industry records and who held them before | `systems/records.ts`, `insight/records.ts`, `ui/screens/industry/Records.tsx` |
| Characters, the actors who played them, and shared films | `systems/series.ts`, `insight/lineage.ts` |
| Clashes, deadlines and promises across a slate | `insight/slate.ts`, `ui/components/Slate.tsx` |
| The one next step for a film, wherever it is shown | `ui/steps.ts` |
| People who keep working together | `insight/partnerships.ts` |
| The studio's Year in Review | `studioYear()` in `systems/yearbook.ts`, `ui/screens/studio/Review.tsx` |
| What a team looks for when it hires | `ui/components/Priority.tsx`, `autoHire()` in `systems/casting.ts` |
| Cultural moments | `systems/moments.ts` |
| Creative direction, test screenings, disagreements | `systems/direction.ts`, `systems/screening.ts`, `systems/clash.ts` |
| What a series passes on: recognition, returning faces, appetite | `systems/series.ts`, `systems/franchise.ts` |
| Contracts that carry an actor from one chapter to the next | `systems/agreements.ts`, `ui/components/PactSheet.tsx` |
| Milestones | `systems/feats.ts` |
| How soon a film can be ready, and which seasons it can reach | `insight/ready.ts` |
| Released films to compare with | `insight/market.ts` |
| Passing several weeks, and what stops them | `advance.ts`, `ui/components/Advance.tsx`, `ui/components/Skip.tsx` |
| A studio's record with each distributor | `dealings()` in `systems/distribution.ts` |
| Whether a studio's films have paid | `systems/standing.ts` |
| Going wider after a slow opening | `systems/platform.ts` |
| Trade stories about films in theatres | `systems/coverage.ts`, `config/lines.ts` |
| People who bring a plan for several films | `systems/proposals.ts`, `ui/components/Proposals.tsx` |
| What stood out in a year | `insight/review.ts`, `systems/yearbook.ts` |
| How fast an automated studio got anywhere | `sim/milestones.ts` |
| Bids for a film that is already playing | `systems/late.ts` |
| Digital services, before and after theatres | `config/digital.ts`, `systems/digital.ts` |
| What a studio is known for | `systems/brand.ts` |
| Awards history and records | `insight/records.ts` |
| What the last weeks settled, and a film's opening | `insight/weekly.ts`, `ui/components/Recap.tsx`, `ui/components/Opening.tsx` |
| The inbox: what is stored, and what it means now | `systems/inbox.ts` files messages, `insight/inbox.ts` works out which still matter |
| Everything that runs out, soonest first | `insight/deadlines.ts` |
| Performances and pairs, once a film has been seen | `insight/performances.ts` |
| What the player's own team knows of the people in the business | `lookout()` and `heardOf()` in `systems/casting.ts`, `teamSkill()` in `systems/departments.ts` |
| The year on one axis | `insight/wall.ts`, `ui/screens/projects/Wall.tsx` |
| The tutorial: lessons, and the coach that points | `ui/tour.ts`, `ui/components/Tour.tsx` |
| Profit and loss for one film | `insight/pnl.ts` |
| Trending, anticipated, predictions, the weekly recap | `insight/trades.ts` |
| Presets, story ideas, press and set lines | `config/presets.ts`, `config/stories.ts`, `config/lines.ts` |
| Loans and rescue loans | `systems/loans.ts` |
| Campaign moments and delegated campaigns | `systems/beats.ts`, `systems/brief.ts` |
| Creative partnerships | `systems/partners.ts` |
| Yearbooks, written once at year end | `systems/yearbook.ts` |
| Yearly profit, money trail for one film | `insight/accounts.ts` |
| The three ratings sites | `insight/ratings.ts`, `ui/reviews.ts` |

## How market research stays honest

1. `truth()` reads the demand the simulation uses this week.
2. `survey()` copies it, with an error whose size depends on the Marketing level. The error comes from the seed, the week and the kind of film, not from a random stream, so looking twice gives the same answer. The survey is stored in the save and grows old until the next one. What the trade believes is a survey of its own at level 0, kept beside it in `s.trade`, with errors that do not depend on the career.
3. `classify()` turns either of them into one of five words, from Very weak to Very strong, with the same rules. At the top level the screen reads the truth directly.

The survey keeps its numbers inside the save. No screen shows them, and tests check that the words carry no figures.

## Rules that keep it honest

- **One way for money to move.** Every change to the player's cash goes through `book()` in `core.ts`, which writes a ledger line and the quarter's accounts. A test adds up two years of ledger and compares it with the bank.
- **One place for theatre money.** `settle()` in `systems/boxoffice.ts` splits a gross between circuits, distributor, investors and studio. Payments are cumulative against what the contract allows, so nothing is paid twice.
- **One set of rules for everyone.** Rivals and delegated staff call the same functions as the player, at the same prices.
- **Repeatable chance.** Nine named random streams live in the state. The same start and the same actions give the same game, across saves and reloads.
- **Difficulty is money, rivals and what mistakes cost.** `BAL.difficulty` holds starting cash, credit, interest and investor terms. `BAL.rivalry` holds how rivals compete. `BAL.consequence` scales what poor work takes from a film, for every studio alike, and sound work never reads it. No audience, price, chance or starting fact reads any of them. A test builds the same world at all three settings and compares them.
- **Rivals see what is public.** Their confidence comes from their own results. What they notice about the player comes from the charts. A test gives the player $400M and finds every rival decision unchanged.

## Drawing the interface

State changes in place, so the store keeps a version number that goes up with every change, and anything remembered on a screen depends on it. The new week is drawn first and saved afterwards. Anything not yet saved is written once the player pauses, for two and a half seconds or, when saving is slow, up to ten. Long tables draw in steps. Posters, portraits and the studio marks are drawn in code from data.

World building runs in a worker, so starting a game never freezes the page.
