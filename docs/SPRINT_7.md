# Seventh sprint: from 0.7 to 0.8

What the seventh brief asked for, where it lives, what was decided and what was found on the way. Results are in [BALANCE.md](BALANCE.md), what is tested in [TESTING.md](TESTING.md), save changes in [SAVES.md](SAVES.md), sources and rules in [SIMULATION.md](SIMULATION.md). The baseline is commit `6d5ddfa`.

## Scope

The market should start from something real and then belong to the career. Shortages should be counted in people, not in films. Every route out should suit some film and none should suit all of them. A long career should bring better scripts, real rivals for them and something to read each week. The owner also asked for faster weeks. The shared start, the three starting amounts, five sections, six departments and their prices, three offers to a person and one counteroffer to a distributor are unchanged. Nothing was added that the owner had ruled out.

## Checklist

| Brief | Built in | Checked by |
| --- | --- | --- |
| 0 First film, step by step | `ui/tour.ts`, `ui/components/Tour.tsx`, marks on the screens it points at; separate genre and theme rows in `MarketBrief.tsx` | `e2e/sprint7.spec.ts`: a robot that presses only what the tutorial lights, four ways through |
| 1 Starting market | `config/calibration.ts`, `config/demand.ts`, a rebuilt `data/world.json` (world 6) | `tests/sprint7.test.ts` "the starting market", first-year table in [BALANCE.md](BALANCE.md) |
| 2 Unmet demand | `systems/room.ts`, `systems/market.ts` (tickets, not titles) | "demand that has gone unmet" |
| 3 Genres, themes, regions | `config/demand.ts`, `config/story.ts`, `insight/intel.ts` (`regionProfile()`) | "two readings, never one", `tests/world.test.ts` |
| 4 Rival slates | `systems/slate.ts`, `systems/ai.ts` | "rival slates", industry runs |
| 5 Routes | `systems/digital.ts`, `config/digital.ts`, `bestFormat()` | "digital services", `scripts/routes.ts` |
| 6 The far end | `config/balance.ts`, `systems/boxoffice.ts` | Counts past $100M to $2B in [BALANCE.md](BALANCE.md) |
| 7 Series | `eventful()` in `systems/series.ts`, `fatigueFrom()` in `systems/franchise.ts` | "a long series", `scripts/series.ts` |
| 8 Ways to open | Release type `event`, `setTerritoryWait()`, `ui/screens/film/Release.tsx` | "ways to open", `scripts/routes.ts` |
| 9 Two readings | `systems/research.ts`, `insight/intel.ts`, `ui/components/MarketBrief.tsx`, `ui/screens/industry/Market.tsx` | "two readings, never one", `scripts/research.ts` |
| 10 Long careers | `systems/properties.ts`, `systems/bidding.ts`, `holdProject()` and `resumeProject()` | "scripts other studios want", "putting a project away" |
| 11 Scripts | `config/revisions.ts`, `systems/production.ts`, `systems/attached.ts`, `ui/screens/film/Script.tsx`, `ui/components/Attached.tsx` | "asking for another draft", "people who come with a script" |
| 12 Trades and history | `insight/trades.ts`, `insight/partnerships.ts`, `systems/yearbook.ts`, `ui/screens/industry/Trades.tsx`, `ui/screens/industry/Yearbook.tsx`, `ui/screens/film/Results.tsx` | "the week in the trades", "the yearbook" |
| Faster weeks | `weekMemo` in `systems/filmmath.ts`, `systems/casting.ts`, `systems/houses.ts`, `encodeGently()` in `persistence/codec.ts`, `quietSave()` in `ui/store.ts` | "saving a little at a time", the table in [TESTING.md](TESTING.md) |

## Decisions

- **Published figures end at the first week.** They set how many people there are for each genre. Nothing pulls the market back to them, and what counts as normal now follows what people watch.
- **A shortage is an amount of tickets.** Before, a genre with few releases looked starved however few people cared for it. That was what made cheap documentaries a safe bet. The fix is in the cause. There is no rule about documentaries.
- **Liking and going out are two things.** Many people like documentaries. Few leave home for one.
- **Services have a year.** Four companies with a set number of places and an amount of money, shared by everyone who sells to them. A failed film can no longer always be sold.
- **Two words, never one.** Demand and Competition have their own scales. The screens no longer say whether a genre and a theme go together, and nothing adds the two readings up. The old "A natural pair" note was removed for that reason.
- **Series wear out.** Until now, chapter seven opened as well as chapter three. The same people doing the same thing now tires an audience, slowly, even when they like it. Time, a new generation or a different kind of film mends it.
- **An event is an occasion.** Two weeks and a rush, for a concert, a dance or a match. It is a poor choice for an ordinary film.
- **Rival bids are real.** The other studio has the money, wants the genre and has room in its year. If it wins, it makes the film.
- **A signature is a signature.** Interested, conditional and signed are shown apart, and only the last one puts anybody on the film.
- **Putting a script away keeps it as it was.** No new roll, no refund.
- **The trades are quiet in quiet weeks.** Every line is worked out from the charts or from something that happened, and links to the film.
- **The tutorial follows the game, not a script.** Each step is over when the thing has happened, by whatever route: by hand, by a team, with a bought script or a sale to a service.
- **World 6.** New careers start from a rebuilt pipeline, because the old one held films that rivals would no longer choose to make. Running careers keep theirs.

## Problems found and fixed along the way

| Found by | Problem | Fix |
| --- | --- | --- |
| Counting chapters in a 20-year world | No series was ever worn out. The most tired of 103 stood at 30 out of 100, and chapter seven took what chapter six had | Repetition adds fatigue, and it fades more slowly |
| The same film released four ways | A few nights only was never the best way out, not even for a concert film | It now makes such a film more wanted, and it can play in more theatres |
| Timing the page, not only the engine | A week took 0.1 s but an autosave then froze the page for 0.3 s, every four weeks or oftener | The save is written between frames |
| The tutorial robot | It got stuck on offers whose first link was not a button, on territories nobody had chosen, and on a draft that could be ticked off unread | Each step waits for the real thing |
| The robot again | On phones the note covered the button it pointed at | It moves to the other end of the screen |
| Reading Create with the new rows | A leftover note still judged genre and theme together | Removed |
| Opening a hand-made fragment of a very old save | The upgrade expected lists it did not have | It now copes without them |
