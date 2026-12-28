# Above the Line

A single-player film studio management simulator. You start as a small independent with $5 million, develop scripts, cast and shoot films, negotiate with distributors and theatre circuits, and compete with about fifteen rival studios that make and release their own films in the same world.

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
npm test                                        # engine tests, about a minute
npm run build && npm run e2e -- --trace off     # plays the built game in Chromium, phone and desktop
npm run sim -- --years 10 --seeds alpha,bravo   # industry with no player and no interface
npm run sim -- --bots --years 6 --seeds alpha   # five automated player strategies
```

## Documentation

| File | What it covers |
| --- | --- |
| [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) | What the player does and why each choice matters |
| [docs/SIMULATION.md](docs/SIMULATION.md) | How the model works and how it was balanced |
| [docs/TESTING.md](docs/TESTING.md) | What is tested, and measured results |
| [docs/PROGRESS.md](docs/PROGRESS.md) | What is done, and known limitations |
| [docs/ROADMAP.md](docs/ROADMAP.md) | What to build next |
| [CLAUDE.md](CLAUDE.md) | Working rules for anyone changing the code |

The name lives in `src/ui/title.ts` (and in `index.html` and `public/manifest.webmanifest` for the browser tab and home screen). All studios, films, people and companies are fictional and generated.
