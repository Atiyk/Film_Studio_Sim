# Third sprint: from 0.3 to 0.4

What the third production brief asked for, where it lives, what was decided and what was found on the way. Results are in [BALANCE.md](BALANCE.md), what is tested in [TESTING.md](TESTING.md), save changes in [SAVES.md](SAVES.md).

## Scope

**There are no physical facilities.** No sound stages, campuses, effects or animation buildings, recording studios, backlots, construction, upgrades, utilization or rent. The owner excluded them and nothing in this version prepares for them. Departments are teams of people with a yearly cost.

Also left out, as the brief asked: mergers and acquisitions, rival bankruptcies, balance sheets and ratios, television and streaming divisions, real franchises, owning theatres, and managing individual employees.

## Checklist

| Brief | Built in | State |
| --- | --- | --- |
| 3 Simpler finances, five sections | `ui/App.tsx`, `ui/screens/Studio.tsx`, `ui/screens/studio/Cash.tsx` | Done. The Finances section is gone. Cash, the date, Next week and open decisions are on every screen |
| 3 Profit and loss for a film | `insight/pnl.ts`, `ui/screens/film/Pnl.tsx` | Done. Read from the ledger. Expected income is never mixed in |
| 4 Rivals that adapt | `systems/rivals.ts` | Done. Nobody goes bankrupt, and years of weak films cost size and standing |
| 5 Departments | `config/departments.ts`, `systems/departments.ts`, `ui/screens/studio/Team.tsx` | Done. Six teams, levels 0 to 5 |
| 6, 7 Movie economics | `config/balance.ts`, `systems/boxoffice.ts`, `systems/marketing.ts`, `systems/distribution.ts` | Better, short of the benchmarks. See [BALANCE.md](BALANCE.md) |
| 8 Theatres | `systems/screens.ts`, `systems/boxoffice.ts` | Done. Screens move to the films people want, and regions can build slowly |
| 9 Release dates | `insight/dates.ts`, `systems/distribution.ts` (`announce`) | Done. Advice in words for each film, and a notice when a rival moves close |
| 10 Linked story elements, presets | `gen/concept.ts`, `config/presets.ts` | Done. What the player chose or wrote is never replaced |
| 11 Guided first film | `ui/components/Guide.tsx` | Done. Can be skipped, closed and opened again, and survives a reload |
| 12, 13 Market research in words | `insight/intel.ts`, `systems/research.ts` | Done. No costs, grosses, returns or hidden scores. Exact at the top level |
| 14 to 17 People | `insight/careers.ts`, `systems/courtship.ts`, `systems/casting.ts`, `ui/talentTools.ts` | Done |
| 18 Industry | `insight/trades.ts`, `ui/screens/industry/Trades.tsx`, `ui/screens/industry/Rankings.tsx` | Done |
| 19 Titles, premises, press | `config/stories.ts`, `config/lines.ts`, `gen/titles.ts`, `gen/synopsis.ts` | Done. Audit below |
| 20 Delegation | `ui/screens/studio/Delegation.tsx`, `systems/ai.ts` | Done. Open from the first film, with defaults that each film can override |
| 21 Interface review | Chromium, desktop and phone | Done |
| 22, 23 Simulations and tests | `src/sim`, `tests`, `e2e` | Done |
| 24 Older saves | `persistence/migrations.ts` | Done, on real files from all earlier formats |

## Decisions

- **Research says words and never numbers.** A range such as "$20M to $40M" would have been the same prediction in other clothes, so there are none. A reading is one of three words, with the reason for it. What gets better with a stronger Marketing department is how often the word is right.
- **The best research is exact about the market, not about your film.** At the top level every word matches what the simulation holds that week. A favorable reading still describes the audience. The script, the date and the rest are up to the player.
- **A new studio sees research too.** Trade papers give a broad reading of each genre for free, often late. Themes need a Basic team, regions an Established one, and pairs of genre and theme an Advanced one.
- **Rivals are refinanced, at a price.** Owners put money in, and the company loses size, ambition and standing. Repeated help buys less. It then has to earn its way back. The player still has the rescue loan, on its old terms.
- **Screens nobody wanted now go to films people do want.** Circuits used to let screens stand empty in a week when a film people liked could have used them.
- **More screens are built only after full years, and slowly.** A region looks back every four years and adds at most 4.5%, to a ceiling of 30% above the start. In a measured 30-year run North America went from 50,000 to 56,400 screens and the world grew by about 17%.
- **The trade learns.** Forecasts were too hopeful about crowded weeks, for everyone. Every opening now teaches the forecast a little, inside limits, and rivals and the player read the same one.
- **Middle budgets got no bonus.** Strong films of that size gain from the same things every film does: better word of mouth, a longer hold when people like it, a wider run once seats are full, and campaigns that finish. Nothing in the code looks at a budget between $20M and $60M.
- **Departments cost three times more for each level and give less than three times the help.** A small studio should not want an Elite team, and a studio with no teams can still make any film.
- **Competing offers are real.** A rival bids for someone only if it has a film casting over the same dates, a part they suit and the money. Each negotiation can draw one offer in its life, so prices cannot climb in a loop.
- **The starting world was chosen again.** The industry runs for a while before Week 1 so that films are under way. Four different lengths were compared with the described market shares. The one used lands about three points away on average. Shares then move on their own.

## Closest alternatives

| Asked | Built instead | Why |
| --- | --- | --- |
| Strong films flop 3% of the time and break out 25% | 8 to 9%, and 17 to 22% | Going further needed either luck that never hurts or an audience that forgives. Both made craft matter less |
| Casting depth from a department | More names on every shortlist, plus better delegated casting | Hiding people from studios without a team would have made the game worse for new players |
| Rival financial detail | Direction in words, and trade estimates of budgets | Exact cash, debt and profit are private by the owner's decision |

## Titles and premises

Each of the 42 themes has six adjectives, six places and five ideas: who the lead is, what sets the story off, what they must do, words for a title and two finished titles. That is 210 ideas, 252 places and 420 finished titles, all written for the game. A title and a premise are drawn from the same idea and place, so they describe the same film.

5,000 generated concepts gave 5,000 different titles and 5,000 different premises. The most common title shape, "The" with two words, is 8% of them, and the most common last word appears in 1.3%. A sample taken at even steps through the list:

| Kind | Title | Premise |
| --- | --- | --- |
| Musical, dance | Lead with the Left | When a dance marathon offers enough to save the school, Ida March, a ballroom teacher with a bad knee, has to find a partner who can carry them both. Joe Hart wants it just as badly. At the Barre, even the arguments have a chorus. |
| Thriller, medical | Sam, Briefly | Sam Boone is a disgraced pathologist. Now the bodies keep contradicting the paperwork, and somebody has to speak up for people who no longer can. |
| Action, space | Nothing Happens at Tether Station | When a distress call arrives in the pilot's own voice, Nina Barrow, the pilot of a failing deep-space hauler, has to decide whether to answer it. |
| Thriller, political | Ask Me About the Shredder | When a shredded resignation can be pieced back together, Frankie York, a night cleaner at the ministry, has to decide who should read it. |
| Drama, crime | Leaving the Starlite Motel | When every name on the list goes missing at once, Gabe Rourke, a parole officer two months from a pension, has to find them before the department does. |
| Science fiction, time travel | Light from the 6:15 | A print shows guests who have not been born yet. It falls to Pete Rhodes, a wedding photographer, to keep the marriage together for their sake. |
| Drama, romance | The Bakery Years | Sid Delgado is a night baker who sleeps through the day. Then a customer starts leaving notes in the empty bread baskets. |
| Documentary, crime | The Pawnshop Files | A year with Ruby Sloane, a pawnbroker with a strict no-questions policy, that changes when a wedding ring comes in for the third time. |

Closing lines still repeat: there are a handful for each genre, and "got there first" or "a biscuit tin" will come back within a long game.

## Problems found and fixed along the way

| Found by | Problem | Fix |
| --- | --- | --- |
| Industry runs | Every small rival closed within twenty years | Years of results change a company's size. Owners refinance it |
| Industry runs | Screens looked 91% full while films people liked could not get a room | Idle screens go to films that can fill them |
| Browser tests | A reload in the middle of a week lost the decisions made in it | The game also saves a moment after the player stops |
| Playing on a phone | Research table did not fit | Columns fold into one line under the name |
| Playing on desktop | Pages for people, series and films showed critics' scores of rival films that had not opened | Scores appear on opening day |
| Career runs | Automated players sat idle for years when short of cash and kept paying their teams | They now make one small film, or shrink a team |
| Reading samples | "The {word}, the {word}" titles and other weak shapes | Rewritten |

### Review of the whole branch

Twelve bugs, each covered in `tests/review.test.ts` or `tests/sprint3.test.ts` by a test that fails on the code before the fix, or by reading the screen.

| Kind | Bug |
| --- | --- |
| Free money | A film could be sold to digital after a distributor had paid for it. Readings for a cast raised the price of a script |
| Broken promise | A rival offer raised a fee that a multi-picture deal had fixed, and could sign someone under an exclusive contract with the player |
| Ignored choice | New concept forgot the people in a premise the player had written, could put a fiction structure on a documentary, and left an empty title empty. Editing a book bought for its name replaced the name. An advertising limit was applied after the plan instead of to it |
| Wrong reading | The cash forecast left out a bigger department that was already paid for |
| Empty promise | Casting said it made shortlists deeper and did not. The rival film in a competing offer linked to a page with nothing on it |
