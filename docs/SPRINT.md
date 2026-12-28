# Production sprint: from 0.1 to 0.2

The log of the sprint that rebuilt the game on one shared starting world. It records what each part of the brief turned into, what was decided, what was measured and what is still open. Measured results live in [TESTING.md](TESTING.md); how the model works is in [SIMULATION.md](SIMULATION.md).

## Checklist

| Brief | Built in | State |
| --- | --- | --- |
| 4 Canonical world | `gen/canon.ts`, `data/world.json`, `scripts/world.ts` | Done. Everyone starts in Year 1, Week 1, in the same world, with no earlier films |
| 5 Rival structure | `config/studios.ts`, `systems/shares.ts` | Done. Shares are starting expectations and never steer a result |
| 6 Rival pipeline | `systems/ai.ts`, `systems/filmMarket.ts` | Done. Rivals develop, finance, shoot, sell and buy films through the same rules |
| 7 to 9 Demand, pairs, trends | `config/demand.ts`, `systems/market.ts` | Done |
| 10 Seasons | `config/calendar.ts` | Done. Windows are worth 6 to 15% |
| 11 Research | `insight/market.ts`, `insight/dates.ts`, Industry screens | Done |
| 12, 13 Identity and growth | `systems/results.ts`, `systems/budget.ts` | Done. Reputation helps films of the same kind and never forbids another |
| 14 to 18 People | `gen/world.ts`, `systems/talent.ts`, `insight/people.ts`, Talent screens | Done |
| 19, 20 Deals with people | `systems/casting.ts`, `systems/agreements.ts` | Done. Three offers, then agreements that cost money each week |
| 21 to 23 Concepts and scripts | `gen/concept.ts`, `gen/synopsis.ts`, `systems/film.ts`, `insight/script.ts` | Done |
| 24 Exact budgets | `systems/budget.ts` | Done. Approved to the dollar, and only the player can raise it |
| 25 to 28 Casting to reviews | `systems/casting.ts`, `systems/production.ts`, `systems/reception.ts`, `insight/postmortem.ts` | Done |
| 29 to 35 Release | `systems/distribution.ts`, `systems/marketing.ts`, `systems/buzz.ts`, `systems/boxoffice.ts`, `systems/tracking.ts` | Done |
| 36 to 38 Series and rights | `systems/franchise.ts`, `systems/roadmap.ts`, `systems/rights.ts` | Done |
| 39 to 43 Awards | `systems/awards.ts` | Done. The Meridians and the Laurels only |
| 44, 45 Money and slate | `core.ts`, `insight/finance.ts`, Finances screen | Done |
| 46 to 50 Interface, help, delegation, news | `src/ui`, `systems/events.ts` | Done |
| 51 to 53 Simulator and correctness | `src/sim`, `tests` | Done |
| 54, 55 Browser and visual review | `e2e` | Done in Chromium at two sizes. No physical phone |
| 56 Performance | [TESTING.md](TESTING.md#size-and-speed) | Done for 20-year games |

## Decisions

- **The starting world is a file, not a generator call.** `npm run world` writes `world.json`. The game reads it, so a later change to name lists or tuning cannot quietly change what new players meet. Once this version ships, a different world needs a higher `WORLD_VERSION`.
- **The seed decides what happens next, not who exists.** Two games with different seeds begin with the same people and studios and part ways from the first week.
- **Older saves keep their own world.** Schema 3 adds what is missing. The original file is copied to its own slot the first time an older game is opened.
- **The interface asks `insight/` and never works anything out itself.** Those functions may not change the state or draw a random number, and a test compares the whole state before and after calling all of them.
- **Countries are a view of regions.** Contracts and screens are simulated for six regions. Country figures split a region's result and always add up to it.
- **Forecasts are ranges, and the last one before opening is the one that counts.** Earlier ones stay on record so the player can see what moved.
- **Published shares guide the audience, never the outcome.** Demand is a multiplier on audience size. Nothing pushes a genre or a studio toward its reference share.

## Assumptions

- The brief's distributor share table is used as the design target, under fictional names. It does not match full-year 2025 at The Numbers, where the top five were 22.6, 21.7, 18.0, 6.5 and 6.4%. The brief's genre figures do match the published 2024 and 2025 tables.
- Ticket prices, screens, fees, salaries and country splits are design values, not claims about the real industry.
- "Exceptional" means craft of 77 or more, "strong" 66, "average" 52. The thresholds were set from the spread the simulation produces.

## Problems found and fixed along the way

| Found by | Problem | Fix |
| --- | --- | --- |
| 20-year runs | The median film rose from craft 63 to 75, and 40% of films became exceptional. A 5-year run looked healthy | Skills and genre know-how rust at the top. The simulator now prints craft by year and a test holds it |
| Player strategies | Series films printed money: a bot reached $700M in eight years | People ask for a share of the last film's gross; guarantees are capped against cost |
| Player strategies | Small horror made $291M in the median game | A cheap campaign no longer pulls like an expensive one, and small films start with a smaller home market |
| Fixtures | Circuits booked films nobody would see | They turn down a film that cannot fill a minimum booking |
| Late save in a browser | The new week waited for the autosave: 330 ms on a desktop in year 20 | The week is drawn first. It now appears in about 70 ms |
| Career screen | Sorting crashed on people whose film had not opened | Films without a release sort by the week they began |

## Review

An independent review of the whole branch found 11 bugs, all fixed. `tests/loopholes.test.ts` covers the engine ones and a browser test covers a failed save. The worst two could end a career: a question about a cast member could remove the director after shooting began, and a retired writer could be deleted while their script was still unmade. Four paid out money or quality for nothing: investors funding an unspent contingency, library income sold twice, series made dearer by announcing chapters, and budgets raised without limit. The final simulations then caught one more, a closed studio's series staying on the market for a week.

## Open issues

See the known limitations in [PROGRESS.md](PROGRESS.md).
