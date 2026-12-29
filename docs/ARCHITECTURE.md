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
| `sim/` | Command-line runs, eight player strategies, consistency checks | |
| `ui/store.ts` | The only place that holds the game | |
| `ui/screens/` | One file for each section, with a folder for its tabs | Edit state, except through `act()` |

## Where this sprint's work lives

| Subject | Files |
| --- | --- |
| Loans and rescue loans | `systems/loans.ts` |
| Staff, payroll and how many films a studio can carry | `systems/staff.ts`, `config/staff.ts` |
| Campaign moments | `systems/beats.ts` |
| Delegated campaigns | `systems/brief.ts` |
| Creative partnerships | `systems/partners.ts` |
| Yearbooks, written once at year end from that year's results | `systems/yearbook.ts` |
| Income statement, cash flow, money trail for one film | `insight/accounts.ts` |
| Market opportunities | `insight/opportunity.ts` |
| The three ratings sites | `insight/ratings.ts`, `ui/reviews.ts` |
| Reputation, identity and business ties | `insight/studio.ts` |

## Rules that keep it honest

- **One way for money to move.** Every change to the player's cash goes through `book()` in `core.ts`, which writes a ledger line and the quarter's accounts. A test adds up two years of ledger and compares it with the bank.
- **One place for theatre money.** `settle()` in `systems/boxoffice.ts` splits a gross between circuits, distributor, investors and studio. Payments are cumulative against what the contract allows, so nothing is paid twice.
- **One set of rules for everyone.** Rivals and delegated staff call the same functions as the player, at the same prices.
- **Repeatable chance.** Nine named random streams live in the state. The same start and the same actions give the same game, across saves and reloads.
- **Difficulty is money.** `BAL.difficulty` holds starting cash, credit, interest and investor terms. No other formula reads it.

## Drawing the interface

State changes in place, so the store keeps a version number that goes up with every change, and anything remembered on a screen depends on it. The new week is drawn first and saved afterwards. Long tables draw in steps. Posters, portraits and the studio marks are drawn in code from data.

World building runs in a worker, so starting a game never freezes the page.
