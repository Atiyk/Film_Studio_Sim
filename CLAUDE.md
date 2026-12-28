# Above the Line

Film studio management simulator. React 19, TypeScript, Vite. No backend.

## Commands

- `npm run dev`, `npm run build`, `npm run preview` (port 4173)
- `npm run typecheck`, `npm run lint`, `npm test`
- One test file: `npx vitest run tests/market.test.ts`
- `npm run e2e -- --trace off` tests `dist/`, so build first
- `npm run sim -- --years 10 --seeds a,b` and `npm run sim -- --bots --years 6 --seeds a`

## Layout

- `src/engine/` is the simulation. It must never import from `src/ui`, touch the DOM, or read the clock.
  - `types.ts` is the whole domain model. `GameState` is plain JSON.
  - `commands.ts` is everything a player can do. `tick.ts` is the only thing that moves time.
  - `systems/` holds one file per part of the business. `gen/` makes worlds, names, titles and concepts.
  - `config/` holds every tuning number and content table.
- `src/persistence/` is the save format, migrations and IndexedDB slots.
- `src/sim/` is the headless runner, bots, metrics and invariants.
- `src/ui/` is the interface. `store.ts` is the only place that holds the game.

## Rules

- Randomness comes from `rngFor(state, stream)`. Never `Math.random()`. Use the stream that matches the job, so that extra rolls in one part do not shift another.
- Commands return `Result<T>` with a plain-language reason on failure. The UI calls them through `act()` and never edits state itself.
- Reading a screen must not change state or draw random numbers. A test enforces this.
- Rivals and delegated staff use the same functions, prices and limits as the player.
- Theatrical money moves only in `settle()` in `systems/boxoffice.ts`. All cash goes through the ledger helpers in `core.ts`.
- State changes in place, so `useMemo` in the UI must depend on the store version `v`.
- State must survive JSON: no `undefined`, `NaN`, `-0`, `Date`, `Map` or class instances.
- Changing the shape of `GameState` means raising `SCHEMA` in `gen/world.ts` and adding a step to `STEPS` in `persistence/migrations.ts`. Never edit a shipped step.

## Changing the balance

Any changed constant reshuffles every seeded world. A single seed proves nothing. Compare old and new code on the same seeds with `--bots` and with the industry run, then update the tables in `docs/SIMULATION.md` and `docs/TESTING.md`. Test fixtures should set up the situation they need rather than rely on what a seed happens to produce.

## Copy

Interface text is short and plain, in US English, with "theatre" spelled that way throughout. Never show a control that does nothing.
