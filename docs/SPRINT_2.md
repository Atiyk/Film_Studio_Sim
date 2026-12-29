# Second sprint: from 0.2 to 0.3

The plan and log of the sprint that rebalanced the economy, reorganized the game into six sections and added the business around the films. Results are in [BALANCE.md](BALANCE.md), what is tested in [TESTING.md](TESTING.md), save changes in [SAVES.md](SAVES.md).

## Checklist

| Brief | Built in | State |
| --- | --- | --- |
| 4 Film economy | `config/balance.ts`, `config/story.ts`, `systems/results.ts`, `systems/marketing.ts`, `systems/distribution.ts` | Done. Before and after in [BALANCE.md](BALANCE.md) |
| 4.5 Financing | `systems/loans.ts`, `commands.ts` (investors, partners) | Done. Loans, investors and guarantees are priced on record and prospects, and never counted as income |
| 5 Franchises | `systems/franchise.ts`, `systems/casting.ts`, `systems/agreements.ts` | Done. Awareness, loyalty, hype and fatigue. Deals for two to four films with raises, a profit share and an optional franchise |
| 6 New game | `gen/world.ts`, `ui/screens/Create.tsx`, `ui/screens/studio/Identity.tsx` | Done. Three amounts of money, no seed on screen, marks in four groups, changeable later |
| 7 Navigation | `ui/App.tsx`, `ui/screens` | Done. Six sections. On a phone, four and a More menu |
| 8 Copy | All screens | Done. Mechanics moved to the guide and to expandable notes. Routine news goes to the trades |
| 9 Film databases | `insight/ratings.ts`, `ui/screens/film/Ratings.tsx`, `ui/screens/library` | Done. CriticWire, FilmIndex and Framebook read one result in different ways |
| 10 Finances | `insight/accounts.ts`, `insight/finance.ts`, `ui/screens/Finances.tsx` | Done. Seven tabs, and the trail of money for one film |
| 11 Market research | `insight/opportunity.ts`, `ui/screens/industry/Market.tsx` | Done. Audience, demand, competition and opportunity are separate |
| 12 Rivals and dates | `config/studios.ts`, `systems/ai.ts`, `gen/canon.ts` | Done. The first slate is spread over fourteen weeks and nothing predates Year 1 |
| 13 Theatres | `systems/boxoffice.ts`, `systems/distribution.ts` | Done. Wide, limited and platform releases |
| 14 No overhead, staff | `systems/staff.ts`, `ui/screens/studio/Team.tsx` | Done |
| 15 Campaign moments, briefs | `systems/beats.ts`, `systems/brief.ts` | Done |
| 16 Partnerships | `systems/partners.ts` | Done |
| 17 Yearbook | `systems/yearbook.ts`, `ui/screens/industry/Yearbook.tsx` | Done |
| 18 Awards | `systems/awards.ts` | Kept, with effects on fees, screens and library income |
| 19 Delegation and time | `tick.ts`, `advance.ts` | Done |
| 20 Visual review | Chromium, desktop and phone, light and dark | Done. No physical phone |
| 21 Saves | `persistence/migrations.ts` | Done, tested on real files from both earlier formats |
| 22 Bots and runs | `src/sim` | Done |
| 23 Tests | `tests`, `e2e` | Done |
| 24 Performance | [TESTING.md](TESTING.md#size-and-speed) | Measured at 10, 20 and 30 years in Chromium. Safari and Firefox were not available |

## Decisions

- **The bots were fixed before the economy.** The old ones bet most of their money on one film, seldom revised a weak script and bought campaigns they could not use. So the before and after figures compare old rules with old bots against new rules with better bots, and the gain cannot be split exactly between the two.
- **Horror was not singled out.** Most of its old edge came from guarantees and home income that paid for films nobody saw. Those rules changed for every genre. Genre audiences were then set again to match the published mix, which moved horror from 1.17 to 1.10, drama from 0.98 to 1.12 and thriller from 0.84 to 0.86.
- **Prestige films got a business, not a bonus.** Platform releases, cheaper targeted advertising and home income that follows reviews make a small acclaimed film pay. A badly reviewed one still loses money.
- **Difficulty is only money.** The old settings also changed rivals and people, which made it impossible to say what a hard game was hard at.
- **Zero reputation is unknown, not bad.** People and distributors use neutral assumptions until there is a record.
- **Good big films are events.** From about $30M on screen, craft counts for more, in both directions, and rivals get the same rule. This followed a request from the owner to reward good big pictures and franchises. Events also draw people away from smaller films in the same weeks. A version that softened this was tried and dropped, because choosing the date is part of the game.
- **Strategies are not equal, on purpose.** Franchises are the strongest plan and star-led mainstream films the riskiest. The aim was several plans that work, not eight that tie.
- **Luck was given a floor.** Lowering all luck would have removed surprise hits. Cutting only the bad end keeps them and spares strong films.
- **Budgets in the bot runs are the player's own limits.** Bots call the same commands as the interface, so a refusal for the player is a refusal for them.

## Problems found and fixed along the way

| Found by | Problem | Fix |
| --- | --- | --- |
| 20-year runs | Small rivals all went broke or idle, and shares froze | They refinance or close, and studios react to two years of results |
| Market tests | An unrelated film cost another 18% of its audience | General competition lowered, direct competition raised |
| Command tests | A loved film lost every screen because films two weeks away had booked them all | Circuits keep 5% back for films already playing, and shorten an offer before they withdraw it |
| Screens | The yearbook called worldwide tickets domestic | Corrected |
| Titles | "Chorusses", "A Agnes's Table Story" | Plurals and articles follow the word |

| 30-year runs | Rich studios kept adding films until 95% of screens were booked and 59% of films lost money | Studios judge themselves on what recent films returned, not on all their income |
| Browser tests | Four tests relied on an offer one seed happened to produce | They use a seed or a choice that sets up what they need |

### Independent review

A review of the whole branch found 11 bugs, each now covered in `tests/business.test.ts` or `tests/saves.test.ts` by a test that fails on the old code.

| Kind | Bug |
| --- | --- |
| Free money | The final push cost nothing. Profit shares could pass the 30% cap if offered before anyone signed. A small offered share replaced the larger one a long deal had promised |
| Wrong bill | The player paid for announcements and trailers after selling every territory |
| Broken promise | Selling a franchise left people tied to films that could no longer be made. A film could change format after a distributor had paid for another |
| Ignored choice | A delegated campaign still asked questions. Changing its brief did nothing once a plan existed |
| Dead end | Staff could not be let go when the studio was out of money |
| Wrong reading | Renewals were judged on standard terms instead of the ones being renewed. Old saves forgot that home rights had been sold |
