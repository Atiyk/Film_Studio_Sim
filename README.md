# Above the Line

A single-player film studio management simulator. You start as a small independent with $5, $10 or $15 million, develop scripts, cast and shoot films, negotiate with distributors and theatre circuits, and compete with 21 rival studios that develop, finance and release their own films in the same world. Everyone starts from the same industry in Year 1, Week 1. What happens after that is different every time.

It runs in the browser on phones and desktops, needs no account or server, and plays offline after the first visit to a built copy.

![Studio screen on desktop](docs/img/studio-desktop.png)

## Run it

You need Node 22.13 or newer.

```bash
npm install
npm run dev        # development server
```

For the real build, with offline play:

```bash
npm run build
npm run preview    # serves dist/ at http://localhost:4173
```

`dist/` is static and uses relative paths, so any static host will serve it.

## Check it

```bash
npm run typecheck
npm run lint
npm test                                        # engine tests, several minutes
npm run build && npm run e2e -- --trace off     # plays the built game in Chromium, phone and desktop
npm run sim -- --years 10 --seeds alpha,bravo   # industry with no player and no interface
npm run sim -- --bots --years 6 --seeds alpha   # eight automated player strategies
npx tsx scripts/research.ts                     # how often market research is right at each level
npx tsx scripts/effects.ts pairs 6              # what one decision is worth, the same film twice
npx tsx scripts/effects.ts years 10             # how often events happen when the industry runs itself
npx tsx scripts/stories.ts 5                    # the unusual runs of one world, week by week
npx tsx scripts/difficulty.ts 12                 # what poor and sound work brings on each difficulty
npx tsx scripts/rivals.ts 10 a,b                # what kinds of company the rivals turn out to be
npm run sim -- --bots --stage emerging --runs 4 # the same from a richer start: emerging, established or major
```

## Documentation

| File | What it covers |
| --- | --- |
| [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) | What the player does and why each choice matters |
| [docs/SIMULATION.md](docs/SIMULATION.md) | How the model works and how it was balanced |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the code is laid out and the rules it keeps |
| [docs/BALANCE.md](docs/BALANCE.md) | Eight strategies and the industry, before and after, with what still falls short |
| [docs/SAVES.md](docs/SAVES.md) | The save format, and what changes for older games |
| [docs/TESTING.md](docs/TESTING.md) | What is tested, and measured results |
| [docs/PROGRESS.md](docs/PROGRESS.md) | What is done, and known limitations |
| [docs/LAYOUT.md](docs/LAYOUT.md) | The layout in 0.15: the desk, one page per film, casting on one table, and what was joined |
| [docs/SPRINT_15.md](docs/SPRINT_15.md) | The latest sprint, 0.16 to 0.17: each choice in the brief, where it is in the code and the game, decisions |
| [docs/SPRINT_14.md](docs/SPRINT_14.md) | 0.15 to 0.16: what changed, what was corrected, decisions |
| [docs/SPRINT_12.md](docs/SPRINT_12.md) | 0.12 to 0.13 |
| [docs/SPRINT_10.md](docs/SPRINT_10.md) | 0.10 to 0.11: findings, what changed, decisions |
| [docs/SPRINT_9.md](docs/SPRINT_9.md) | 0.9 to 0.10: brief to code, decisions, exploits tried, problems found |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | How the interface looks and why |
| [docs/SPRINT_8.md](docs/SPRINT_8.md) | 0.8 to 0.9 |
| [docs/SPRINT_7.md](docs/SPRINT_7.md), [docs/SPRINT_6.md](docs/SPRINT_6.md), [docs/SPRINT_5.md](docs/SPRINT_5.md), [docs/SPRINT_4.md](docs/SPRINT_4.md), [docs/SPRINT_3.md](docs/SPRINT_3.md), [docs/SPRINT_2.md](docs/SPRINT_2.md), [docs/SPRINT.md](docs/SPRINT.md) | The sprints before it |
| [docs/ROADMAP.md](docs/ROADMAP.md) | What to build next |
| [CLAUDE.md](CLAUDE.md) | Working rules for anyone changing the code |

The name lives in `src/ui/title.ts` (and in `index.html` and `public/manifest.webmanifest` for the browser tab and home screen). All studios, films, people and companies are fictional and generated.
