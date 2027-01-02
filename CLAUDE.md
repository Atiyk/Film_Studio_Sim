# Above the Line

Film studio management simulator. React 19, TypeScript, Vite. No backend.

## Commands

- `npm run dev`, `npm run build`, `npm run preview` (port 4173)
- `npm run typecheck`, `npm run lint`, `npm test`
- One test file: `npx vitest run tests/market.test.ts`
- `npm run e2e -- --trace off` tests `dist/`, so build first
- `npm run world` rebuilds `src/engine/data/world.json`, the world every new game starts from. `npm run world -- --compare 6` compares starts first. `npm run world -- --keep` updates people and the file's shape and leaves companies, films, contracts and dates alone. `npm run world -- --shape` changes no person or company and only adds fields a new `SCHEMA` needs. `npm run world -- --words` retells every film in it with the current story generator and changes nothing else
- `npx tsx scripts/research.ts` measures how often market research is right at each Marketing level
- `npx tsx scripts/effects.ts pairs 6` measures what one decision is worth on the same film. `years 10` counts how often things happen
- `npm run sim -- --years 10 --seeds a,b` and `npm run sim -- --bots --years 6 --seeds a` (`--difficulty hard`, `--stage emerging|established|major`, `--learners` for plans that change with what they learn, `--growers` for plans that put what they earn into larger films, `--stress` for plans that make one kind of film)
- `npx tsx scripts/outcomes.ts films.csv` turns a `--csv` run into tables by budget, package and kind. `npx tsx scripts/effects.ts ratings 6` measures what a tenth of a point is worth. `npx tsx scripts/spend.ts 4` measures what more money does for a film of each size
- `npx tsx scripts/exploits.ts hammer 4 40 60` presses every command at random, twice, and reports what gave way. Add new commands to `src/sim/hammer.ts`
- `npx tsx scripts/package.ts casting 30` casts small films with the first suggestions and with the strongest people, and compares price and quality. `npx tsx scripts/package.ts shoots 1000` counts shoots that never ask the player anything
- `npx tsx scripts/casting.ts 210` casts the same film by nine modeled rules, from lowest fee to a team at each level, and compares cost, quality and result. `WORKERS=2 JSON=out.json` in the environment
- `npx tsx scripts/access.ts 3` shows the same film at four budgets to every distributor, for a new and a proven studio. `npx tsx scripts/sources.ts 24` makes one film from each way of starting. `npx tsx scripts/campaigns.ts 3` divides and sells the same campaign differently. `npx tsx scripts/partners.ts` gives the same films to every kind of distributor. `npx tsx scripts/pitches.ts 24` prints new ideas to read
- `npx tsx scripts/difficulty.ts 12` makes poor to excellent films on each difficulty (`ONLY=mistakes` leaves out everything but what poor work costs). `npx tsx scripts/rivals.ts 10 a,b hard` shows what kinds of company rivals turn out to be and what they release
- `npx tsx scripts/series.ts` puts one film into healthy, tired and burned series. `npx tsx scripts/routes.ts` sells or opens the same film every way out

## Layout

- `src/engine/` is the simulation. It must never import from `src/ui`, touch the DOM, or read the clock.
  - `types.ts` is the whole domain model. `GameState` is plain JSON.
  - `commands.ts` is everything a player can do. `tick.ts` is the only thing that moves time.
  - `systems/` holds one file per part of the business. `gen/` makes worlds, names, titles and concepts.
  - `insight/` works out what research and planning screens show. It must not change state or draw random numbers.
  - `data/world.json` is generated and is one very long line. Do not print it or edit it by hand.
  - `config/` holds every tuning number and content table.
- `src/persistence/` is the save format, migrations and IndexedDB slots.
- `src/sim/` is the headless runner, bots, metrics, invariants and the random presser.
- `src/ui/` is the interface. `store.ts` is the only place that holds the game.

## Rules

- Randomness comes from `rngFor(state, stream)`. Never `Math.random()`. Use the stream that matches the job, so that extra rolls in one part do not shift another.
- Commands return `Result<T>` with a plain-language reason on failure. The UI calls them through `act()` and never edits state itself.
- Reading a screen must not change state or draw random numbers. A test enforces this.
- Rivals and delegated staff use the same functions, prices and limits as the player.
- Difficulty is money (`BAL.difficulty`: starting cash, credit, interest, investor terms), how well and how boldly rivals compete (`BAL.rivalry`) and what poor work costs (`BAL.consequence`). The last scales shortfalls and nothing else, for every studio alike. It never touches sound work, audiences, prices, odds, people or the starting world. Until 0.17 it never touched films; the fifteenth brief changed that on purpose.
- Rivals react to what anybody could read, such as charts and their own results. Nothing may read the player's cash.
- A result is told, never explained. No screen says why a film did what it did or what to do next time.
- Read `docs/DESIGN_SYSTEM.md` before changing a screen.
- Market screens speak in words. No cost, gross, return, chance or hidden score may appear on one, and the words come from `classify()` in `insight/intel.ts`.
- Anything that says what a film made or still needs uses `insight/money.ts` and `insight/routes.ts`, and every amount is written by `usd()` in `engine/usd.ts`.
- Physical facilities are out of scope: no stages, buildings, construction or rent.
- Unknown is not zero. Screens show a new studio's reputation as unknown until there is a record, and formulas use neutral values.
- What somebody will do in a part, and how a pair will be together, is never shown before the film has been seen. `insight/performances.ts` reads it from the finished film and nothing works it out again.
- Only a question in `blockers()` stops a jump of several weeks. Nothing takes over the whole screen.
- Who decides is read only through `systems/authority.ts` (`modeOf`, `hands`, `advises`). Recommend signs and spends nothing before a yes and checks everything again after it. Delegate never asks for a routine yes.
- How well somebody suits a part is shown as one of the five words in `insight/fit.ts`, never as a number, and people with the same word are listed by what they ask. The number behind it still makes the film.
- A hoped-for week (`f.pencil`) books, costs and tells nothing. Only `f.release` is a date.
- A word for what a film became is given once in `systems/legacy.ts`, with its figures, and changes nothing else. `insight/received.ts` only reads what is settled.
- What a run earns a studio's standing before it ends is kept in `f.credited` and taken out of the final result, so a film counts once.
- A film is one page without tabs. Its parts are listed in `film/Parts.tsx`, in the order the work happens, and a page that is joined or moved keeps its old address in `MOVED` in `router.ts`.
- Messages alike share a row on the desk (`ui/deskRows.ts`), and a question that stops time never does.
- Films have no pictures. Do not bring back generated posters.
- The player's team may use only what the player could know. What it misses is set by `teamSkill()`, never by a penalty on the film.
- The player's advertising money is spent only through `payAds()` in `systems/approval.ts`, and never beyond `f.brief.budget`. `null` is undecided and zero is none. Nobody but the player raises it.
- A finished film with nowhere to go raises one question through `raise()` in `systems/impasse.ts`. Its options are what could be done that day, no team answers it, and it comes back only when `prospects()` has somebody new.
- A budget nobody has chosen is marked in `f.unset` (bought, or the story changed size). `insight/readiness.ts` says whether it has to be settled, and while it does nobody on staff hires for the film. Only an explicit choice clears it.
- A production budget is approved only through `fundingProblem()` in `systems/funding.ts`. Every command and screen asks it, and a budget the studio cannot fund can be typed, held and planned around but never approved. Money that has not arrived does not count.
- What a studio's films have earned it is read in `systems/access.ts` and `systems/standing.ts`, for one kind of film, from finished films. Cash and age open nothing, and nothing is locked.
- A casting call (`ui/castingCall.ts`) names real people with what its department could know. It never reads the finished film, never says anybody is certain, and the full list is always one press away.
- What a part asks comes from `demandOf()` in `systems/demands.ts`. There is no best actor for every part. `carried()` judges whether a story's people carry it and never which kinds of story go together.
- How campaign money is divided changes who comes and what they were told (`metBy()`, `says()` in `systems/marketing.ts`), never how many could come. No division may be best for every film: check with `scripts/campaigns.ts`.
- What a distributor is good at is `clout()` and `partnerEdge()` in `systems/specialty.ts`, and works only through bargaining and campaigns that exist already.
- What the trade believes (`s.trade`) is the same for every studio and is never mixed into the studio's own research.
- What kind of company a rival is (`systems/playbook.ts`) is read from its figures, never stored, and gives no money or skill.
- Only what cannot wait is in `required()` in `insight/required.ts`. An offer that ends by itself is in `offered()`.
- A generated title, premise, character and place come from one seed (`gen/concept.ts`, `config/plots.ts`, `config/people.ts`, `config/subjects.ts`). `who` says who somebody is in it, and is cleared when the player writes their own. A documentary has a subject and no opponent.
- The line on an opening is written once by `headlineOf()`. It says how it went against films already out, never why.
- A film on hold asks again only through `lookAgain()` in `systems/impasse.ts`, once in `RECHECK` weeks.
- People who liked a film may suggest somebody they worked with (`systems/introductions.ts`). It makes a yes a little likelier for a few weeks, on one film, and never makes anybody cheaper, freer or better.
- What a book or an old film brings with it is `f.following`, the number on the offer, and it works only through `systems/adaptation.ts`. No other way of starting a film has an effect of its own.
- Following somebody (`s.follows`) changes what the player is told and nothing in the world.
- How many people watch a film at home comes from the film and the service's audience, never from what the service paid.
- What a stretch of weeks brought is written once by `closeRun()` into `s.lastRun`, from what happened, and the desk only reads it.
- A distributor's purse is `campaignPurse()` in `systems/distribution.ts`. A studio's arm has no money of its own and uses its studio's.
- What people are known for is read from their films in `insight/identity.ts`. There is no stored potential or type.
- A position in a table comes from `insight/standing.ts`. It is a reading, not a goal, and nothing in the engine rewards it.
- News about one film in one week is one story, put together in `insight/stories.ts`.
- Luck is never one roll on the final gross. What the public makes of a film lives in `systems/response.ts`, week by week, and anything known in advance belongs in `knownPull()`.
- Theatrical money moves only in `settle()` in `systems/boxoffice.ts`. All cash goes through the ledger helpers in `core.ts`.
- State changes in place, so `useMemo` in the UI must depend on the store version `v`.
- State must survive JSON: no `undefined`, `NaN`, `-0`, `Date`, `Map` or class instances.
- Published shares and genre figures are for checking simulations. Nothing in the engine may push results toward them.
- Changing the shape of `GameState` means raising `SCHEMA` in `gen/world.ts` and adding a step to `STEPS` in `persistence/migrations.ts`. Never edit a shipped step.

## Changing the balance

Changes to names, studios or `gen/` do nothing for players until `npm run world` is run. Once a world has shipped, raise `WORLD_VERSION` before rebuilding it.

Any changed constant reshuffles every seeded world. A single seed proves nothing. Slow drift only shows after ten years or more, so include a 20-year run and read its craft line. Compare old and new code on the same seeds with `--bots` and with the industry run, then update the tables in `docs/BALANCE.md` and `docs/TESTING.md`. Test fixtures should set up the situation they need rather than rely on what a seed happens to produce.

## Copy

Interface text is short and plain, in US English, with "theatre" spelled that way throughout. Never show a control that does nothing.
