# Balance

What changed in the 0.8 economy, how it was measured, and what still falls short. Rules and sources are explained in [SIMULATION.md](SIMULATION.md). Industry tables, test counts and speed are in [TESTING.md](TESTING.md). What the sprint asked for is in [SPRINT_7.md](SPRINT_7.md). The 0.7 figures are the "before" columns here.

## In short

- **Documentaries are no longer a safe bet.** They lose money 45% of the time in theatres instead of 27%, a sale to a service loses half its cost instead of earning a third, and a studio that makes nothing else ends six years worth $14M instead of $97M.
- **The first year looks like a real one.** Domestic theatres take $8.6B in the first year on average (7.9 to 9.2), from 128 films, where it was $11.2B from 178. After that each career goes its own way.
- **The far end is a little longer.** Slightly more films pass $1B, 4.3 a year from 3.4, and slightly fewer pass $100M. Small films have a longer tail at both ends.
- **Risk went up for small and mid-size films.** Films from $5M to $40M lose money 44 to 48% of the time instead of 38 to 43%, and one in twenty now takes a sixth of its cost or less. Part of it is that a service no longer takes every weak film, so more of them open and fail in theatres.
- **A worn-out series can now fail badly.** The same $260M film takes $1.75B in a healthy series and $1.06B in one with a burned audience, and a poor chapter of the burned one can lose more than $300M.
- **Players are about where they were.** Of eight fixed plans, five end six years with less than in 0.7, one with the same and two with more. All stay open.

## How it was measured

- **Industry with no player:** 32 worlds of 8 years on each side, on the same seeds, 3001 to 3032. Tuning used other seeds, and these were run once the rules were final. Three worlds of 25 years, 2201 to 2203.
- **Automated players:** the same eight fixed plans in both versions, 12 seeds for six years. Easy and Hard. Three plans that make only one kind of film.
- **Paired films:** the same film in the same world, with one thing changed (`scripts/effects.ts`, `scripts/series.ts`, `scripts/routes.ts`).

A changed number reshuffles every world, so the same seed does not hold the same films. Compare the tables, not single films. With twelve careers a plan's median can move by half without meaning anything.

"Cost" below is production without marketing. "Net" is what the producer ends with after everything: theatres' share, distributor's fee, marketing, people, production, and the first home release. "Loses" means net below zero. A film can pass its cost in ticket sales and still lose money. Films that went straight to digital are left out unless a column says so.

## How many films get far

A year, mean with lowest and highest, years 1 to 7 of the same 32 worlds.

| Worldwide past | $100M | $250M | $500M | $1B | $2B |
| --- | --- | --- | --- | --- | --- |
| Before | 70.7 (51 to 94) | 42.7 (30 to 53) | 19.9 (13 to 27) | 3.4 (0 to 11) | 0.0 (0 to 1) |
| **After** | 62.0 (44 to 81) | 38.0 (23 to 55) | 19.5 (11 to 28) | 4.3 (0 to 10) | 0.1 (0 to 1) |
| Published, 2023 and 2025 | 67 and 56 | 33 and 23 | 12 and 13 | 2 and 4 | 0 and 1 |

Published counts are from the lists named in [SIMULATION.md](SIMULATION.md): Box Office Mojo for 2023 and The Numbers for films released in 2025. They are for comparison. Nothing in the game aims at them.

## How far films go, by production budget

Worldwide gross as a multiple of production cost, and net in $M. "Below 1" took less at the box office than they cost to make. "Net per $" is all the net in a row divided by all its production cost.

| Budget | | Films | P1 | P5 | P10 | P25 | P50 | P75 | P90 | P95 | P99 | Below 1 | Loses | Net P5 | Net P50 | Net P95 | Worst | Best | Net per $ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | before | 12,317 | 0.2 | 0.4 | 0.6 | 1.4 | 3.0 | 6.9 | 14.8 | 23.8 | 57.8 | 18% | 47% | -2.9 | 0.2 | 21 | -20 | 292 | 0.70 |
|  | **after** | 12,376 | 0.0 | 0.1 | 0.3 | 1.1 | 3.3 | 8.5 | 18.8 | 29.6 | 76.8 | 23% | 47% | -2.9 | 0.2 | 27 | -25 | 426 | 0.95 |
| $5M to $15M | before | 3,994 | 0.1 | 0.3 | 0.5 | 1.2 | 2.9 | 6.2 | 11.5 | 16.4 | 33.9 | 21% | 43% | -11.0 | 2.4 | 76 | -20 | 601 | 0.79 |
|  | **after** | 3,325 | 0.0 | 0.1 | 0.2 | 0.8 | 2.4 | 6.1 | 13.7 | 20.4 | 46.2 | 29% | 48% | -12.3 | 0.4 | 91 | -22 | 1,068 | 1.01 |
| $15M to $40M | before | 11,592 | 0.1 | 0.3 | 0.6 | 1.4 | 3.2 | 6.6 | 12.0 | 16.4 | 28.0 | 18% | 38% | -22.0 | 12.4 | 210 | -52 | 1,006 | 1.05 |
|  | **after** | 10,320 | 0.0 | 0.2 | 0.3 | 1.0 | 2.7 | 5.9 | 11.6 | 16.6 | 30.3 | 25% | 44% | -23.9 | 6.0 | 198 | -44 | 1,070 | 0.94 |
| $40M to $100M | before | 8,902 | 0.0 | 0.3 | 0.6 | 1.8 | 3.9 | 7.0 | 11.0 | 14.1 | 21.7 | 15% | 30% | -60.7 | 62.9 | 473 | -99 | 1,522 | 1.12 |
|  | **after** | 8,216 | 0.0 | 0.2 | 0.5 | 1.6 | 3.7 | 6.8 | 10.7 | 13.5 | 20.1 | 17% | 33% | -62.1 | 53.1 | 468 | -109 | 1,441 | 1.05 |
| Over $100M | before | 5,681 | 0.1 | 0.6 | 1.0 | 1.8 | 3.0 | 4.6 | 6.4 | 7.7 | 10.7 | 11% | 27% | -103.4 | 104.4 | 556 | -206 | 1,725 | 0.78 |
|  | **after** | 5,146 | 0.1 | 0.5 | 0.9 | 2.0 | 3.4 | 5.2 | 7.1 | 8.3 | 11.9 | 11% | 25% | -104.3 | 137.8 | 678 | -231 | 1,514 | 0.95 |
| Optional view, $15M to $60M | before | 15,290 | 0.1 | 0.3 | 0.6 | 1.5 | 3.5 | 7.0 | 12.3 | 16.5 | 27.3 | 17% | 35% | -26.8 | 18.1 | 279 | -86 | 1,037 | 1.14 |
|  | **after** | 13,694 | 0.0 | 0.2 | 0.4 | 1.1 | 3.0 | 6.4 | 11.8 | 16.2 | 28.6 | 23% | 41% | -30.4 | 10.3 | 263 | -76 | 1,257 | 1.01 |

P99 rests on the best 30 to 125 films in each row, and "Best" and "Worst" on one. Read them as direction.

## By kind of film

| Genre | | Films a year | Share of domestic gross | Median gross | P95 gross | Loses | Net per $ | Straight to digital a year | Net per $, digital |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Action | before | 34.6 | 24.9% | 167.0 | 903 | 36% | 0.92 | 1.7 | -0.57 |
|  | **after** | 34.4 | 26.8% | 139.7 | 967 | 37% | 0.94 | 1.8 | -0.62 |
| Comedy | before | 27.8 | 17.6% | 42.0 | 576 | 40% | 0.84 | 8.8 | -0.32 |
|  | **after** | 21.0 | 15.6% | 40.6 | 666 | 41% | 0.92 | 5.3 | -0.41 |
| Drama | before | 25.1 | 12.2% | 32.9 | 595 | 40% | 0.96 | 12.6 | -0.41 |
|  | **after** | 33.6 | 15.4% | 24.8 | 571 | 47% | 0.86 | 14.9 | -0.62 |
| Horror | before | 25.3 | 11.6% | 40.4 | 539 | 37% | 0.89 | 13.4 | -0.23 |
|  | **after** | 22.7 | 12.2% | 35.4 | 637 | 38% | 1.22 | 9.4 | -0.52 |
| Science fiction | before | 18.5 | 14.0% | 129.8 | 871 | 33% | 1.03 | 1.7 | -0.55 |
|  | **after** | 16.6 | 16.0% | 144.0 | 1074 | 35% | 1.11 | 1.5 | -0.56 |
| Musical | before | 11.5 | 10.5% | 73.0 | 1003 | 35% | 1.25 | 4.6 | -0.38 |
|  | **after** | 10.5 | 8.1% | 42.0 | 889 | 37% | 1.18 | 3.1 | -0.49 |
| Thriller | before | 20.4 | 8.7% | 40.0 | 526 | 44% | 0.79 | 9.2 | -0.37 |
|  | **after** | 13.4 | 5.7% | 27.5 | 565 | 46% | 0.84 | 5.7 | -0.43 |
| Documentary | before | 2.8 | 0.4% | 8.3 | 114 | 27% | 1.00 | 7.8 | 0.32 |
|  | **after** | 1.5 | 0.1% | 4.2 | 39 | 45% | 0.31 | 6.8 | -0.50 |

## By how good the whole package was

Craft, crowd appeal, idea, campaign and date together. Before / after.

| Package | Films | P5 | P50 | P95 | P99 | Loses | Net P50, $M |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Weak film | 2,706 / 2,605 | 0.1 / 0.1 | 1.4 / 1.4 | 7.6 / 10.9 | 15.4 / 22.3 | 80% / 76% | -1.9 / -1.5 |
| Ordinary film | 21,604 / 20,430 | 0.3 / 0.1 | 2.5 / 2.4 | 13.8 / 16.5 | 27.8 / 35.3 | 49% / 51% | 0.1 / -0.2 |
| Good film, poorly placed | 282 / 926 | 0.2 / 0.2 | 4.5 / 5.0 | 17.7 / 25.3 | 40.1 / 64.7 | 28% / 27% | 8.3 / 5.5 |
| Good film, fairly placed | 1,987 / 3,164 | 0.5 / 0.3 | 4.1 / 4.8 | 30.4 / 47.5 | 73.2 / 122.6 | 28% / 27% | 3.1 / 7.2 |
| Good film, strongly placed | 13,040 / 9,930 | 0.8 / 0.6 | 4.2 / 4.0 | 17.3 / 16.4 | 35.0 / 32.7 | 19% / 23% | 47.4 / 54.0 |
| Exceptional whole package | 2,867 / 2,328 | 1.6 / 1.7 | 6.3 / 6.4 | 22.9 / 21.9 | 45.0 / 45.9 | 6% / 6% | 199.8 / 213.1 |
| Original | 39,977 / 37,019 | 0.3 / 0.2 | 3.2 / 3.0 | 16.6 / 19.0 | 34.9 / 45.1 | 40% / 43% | 3.1 / 2.1 |
| Series | 2,509 / 2,364 | 1.6 / 1.4 | 3.9 / 4.5 | 11.3 / 12.2 | 22.7 / 26.2 | 8% / 9% | 134.5 / 173.7 |
| Exceptional, under $5M | 67 / 30 | 2.2 / 1.2 | 22.0 / 12.1 | 148.2 / 84.4 | 216.5 / 104.2 | 4% / 3% | 38.5 / 16.6 |
| Exceptional, $5M to $15M | 53 / 49 | 1.7 / 0.5 | 9.5 / 10.3 | 60.5 / 94.4 | 72.9 / 118.1 | 0% / 12% | 38.9 / 56.9 |
| Exceptional, $15M to $40M | 589 / 510 | 2.0 / 1.4 | 9.3 / 8.7 | 31.5 / 32.8 | 47.3 / 51.5 | 4% / 7% | 114.5 / 99.8 |
| Exceptional, $40M to $100M | 1,298 / 1,035 | 1.5 / 1.7 | 7.1 / 6.7 | 20.6 / 17.9 | 27.7 / 25.3 | 7% / 6% | 222.2 / 200.1 |
| Exceptional, over $100M | 860 / 704 | 1.5 / 1.9 | 4.4 / 5.3 | 9.6 / 11.2 | 12.2 / 13.9 | 7% / 4% | 280.9 / 395.7 |

There are only 30 to 67 exceptional films under $15M on each side, so those two rows say little.

## Series against originals

Films that cost over $100M, in the same 32 worlds.

| | Films | Loses | Net P1 | Net P5 | Net P50 | Net P95 | Worst | Best |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Series, before | 1,875 | 7% | -62 | -14 | 173 | 585 | -135 | 1,226 |
| Series, **after** | 1,733 | 5% | -60 | -3 | 240 | 735 | -119 | 1,514 |
| Original, before | 8,664 | 24% | -136 | -89 | 108 | 567 | -206 | 1,725 |
| Original, **after** | 7,652 | 24% | -142 | -94 | 113 | 593 | -231 | 1,463 |

Rivals rest or restart a series that is wearing out, so few of theirs go wrong. The danger is easier to see by holding the film still. `scripts/series.ts` gives one $260M film to a series in different health, average worldwide gross in $M:

| | A very good film (76) | A fair one (60) | A poor one (46) |
| --- | --- | --- | --- |
| Healthy series | 1,888 | 906 | 712 |
| Tired series | 1,312 | 527 | 383 |
| Burned audience | 1,078 | 399 | 288 |
| No series, an original | 1,244 | 417 | 303 |

Four worlds each. The burned series lost money on every fair or poor chapter, up to $347M, and once on a very good one.

Over 25 years, series films over $100M lost money 5%, 7% and 8% of the time in the first, second and last third, and the worst lost $151M. In 0.7 the most tired series after 20 years stood at 30 out of 100 and chapter seven took what chapter six had. Now a fifth or sixth chapter with the same people takes about 0.86 of the one before.

## Which way out suits which film

`scripts/routes.ts` sells or opens the same film four ways. 

Average profit in $M over four worlds, after production, marketing and fees. "Service" is the best offer a digital service would make.

| Film | Cost, $M | Service | Event | Limited | Platform | Wide |
| --- | --- | --- | --- | --- | --- | --- |
| Concert film, loved by its crowd | 2.0 | **-0.4** | -1.6 | -1.9 | -1.2 | -4.4 |
| Political documentary, good reviews | 1.5 | **-0.4** | -2.1 | -2.1 | -1.5 | -3.7 |
| Dance musical, fair reviews | 15.0 | **-8.3** | -18.2 | -20.4 | -16.7 | -34.0 |
| Prestige drama, 93% critics | 9.0 | 0.5 | -7.3 | -3.6 | **2.6** | -11.7 |
| Ordinary horror | 4.0 | **-2.4** | -5.7 | -5.7 | -4.6 | -9.8 |
| Ordinary romantic comedy | 25.0 | **-18.0** | -35.5 | -34.3 | -29.0 | -57.5 |

These are plain films with unknown actors, released by the studio itself, so most lose money: the table shows what each way out does with a film that is not special. Gross tells the other half. The concert and the dance film took the most as events, the drama on a platform, the comedy wide. A service is the smallest loss for a film nobody is waiting for and never a way to get rich. In the industry runs, where films are cast, advertised and dated on purpose, wide and limited openings make nearly all the money.

## What a score is worth

The same film with only the audience's appeal changed.

| Audience score | Before, median | P10 to P90 | After, median | P10 to P90 |
| --- | --- | --- | --- | --- |
| 8 to 8.1 | x1.03 | 1.02 to 1.11 | x1.03 | 1.01 to 1.04 |
| 8.4 to 8.5 | x1.04 | 1.03 to 1.10 | x1.03 | 1.02 to 1.04 |
| 8.5 to 9.4 | x1.28 | 1.17 to 2.33 | x1.18 | 1.13 to 1.27 |
| 7 to 9 | x2.16 | 1.66 to 8.97 | x1.87 | 1.44 to 3.10 |
| 6 to 7 | x1.37 | 1.30 to 1.53 | x1.48 | 1.26 to 1.57 |
| 7 to 8 | x1.48 | 1.30 to 2.10 | x1.43 | 1.27 to 1.68 |
| 8 to 9 | x1.46 | 1.26 to 3.30 | x1.29 | 1.17 to 2.07 |
| 5 to 7 | x1.80 | 1.57 to 2.19 | x2.04 | 1.50 to 2.29 |

24 pairs over four kinds of film. A tenth of a point is still worth about 3%, half a point 10 to 20%, one point 1.3 to 1.5 times and two points about double. No score guarantees a gross and no score forbids one.

## What one decision is worth

The same film twice, 24 pairs each.

| Decision | Before | After | After, P10 to P90 |
| --- | --- | --- | --- |
| Nothing like it lately, against plenty | x1.80 | x1.81 | 1.28 to 3.06 |
| The same, small film | x1.58 | x1.54 | 1.22 to 1.90 |
| Campaign promises the film it is, against one it is not | x1.68 | x1.61 | 1.34 to 1.70 |
| A film people love (90) against a fair one (70) | x2.17 | x2.00 | 1.45 to 3.10 |
| $6M more after opening, loved film | x1.13 | x1.10 | 1.06 to 1.17 |
| $6M more after opening, disliked film | x1.05 | x1.05 | 1.02 to 1.07 |
| Sequel with one loved lead recast, against everybody back | x0.72 | x0.79 | 0.70 to 0.90 |
| Sequel with everybody recast, against everybody back | x0.58 | x0.64 | 0.48 to 0.78 |
| The same for characters nobody was attached to | x0.92 | x0.98 | 0.89 to 1.07 |
| Sequel after a long wait, against straight after | x1.27 | x1.33 | 1.02 to 1.52 |

**More money for the same film.** 16 pairs in each row, with craft held still, so this is only how many more people the money reaches. "Net" is what the producer ends with for each extra dollar: -1.00 means the dollar was lost.

| Film, from 1 to 1.4 times what the story needs | Gross, before | After | Net per extra dollar, before | After | After, P10 to P90 |
| --- | --- | --- | --- | --- | --- |
| Small | x1.11 | x1.10 | -0.07 | -0.35 | -0.98 to 3.44 |
| Mid-size | x1.43 | x1.43 | -0.23 | -0.44 | -0.98 to 3.09 |
| Epic | x1.16 | x1.12 | -0.78 | -0.70 | -0.98 to 0.11 |

Past 1.4 times what the story needs, every extra dollar is lost at every size, as before.

## Player strategies

Normal start of $10M, six years, 12 seeds, 2101 to 2112, the same plans in both versions. Money in $M. "Worth" is cash plus library, franchises and scripts, less debt. No studio closed or needed rescuing.

| Plan | Cash, median, before | After | P10 to P90, after | Worth, median, before | After | P10 to P90, after | Grew, before | After | First film pays, before | After | First five pay, before | After | Lowest cash, P10, after |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 31.7 | 20.8 | 7.5 to 91.4 | 60.8 | 28.9 | 12.8 to 182.8 | 100% | 100% | 100% | 58% | 100% | 100% | 3.8 |
| Feel-good romcoms | 16.6 | 36.3 | 13.9 to 157.3 | 26.0 | 48.0 | 18.7 to 201.6 | 92% | 100% | 75% | 92% | 100% | 100% | 4.0 |
| Diversified indie | 30.6 | 35.5 | 8.4 to 275.9 | 51.6 | 60.8 | 19.4 to 535.7 | 100% | 92% | 58% | 50% | 92% | 92% | 4.3 |
| Prestige dramas | 35.9 | 25.0 | 7.8 to 50.2 | 48.8 | 32.9 | 10.1 to 69.3 | 92% | 92% | 75% | 58% | 92% | 83% | 3.5 |
| Talent discovery | 47.7 | 45.1 | 6.3 to 76.1 | 61.9 | 61.6 | 10.3 to 105.0 | 92% | 92% | 75% | 50% | 83% | 100% | 4.4 |
| Franchise builder | 20.1 | 18.3 | 4.4 to 61.1 | 31.6 | 28.8 | 7.3 to 135.0 | 100% | 67% | 58% | 58% | 100% | 92% | 3.3 |
| Bigger mainstream | 15.9 | 10.2 | 1.5 to 26.5 | 30.6 | 21.3 | 1.9 to 41.0 | 58% | 67% | 25% | 50% | 83% | 83% | 1.3 |
| Self-releaser | 21.8 | 16.4 | 6.7 to 44.0 | 30.2 | 19.6 | 8.0 to 54.8 | 100% | 83% | 92% | 75% | 100% | 100% | 3.0 |

A first film pays 50 to 100% of the time. Prestige and franchise plans, which depend on one large success, fell the most, and one franchise plan in three did not grow. The romcom plan nearly doubled. With twelve careers each, only differences of that size mean anything.

### One kind of film and nothing else

Six seeds, 2501 to 2506, six years, Normal.

| Plan | Worth, median, before | After | P10 to P90, after | Films in profit, before | After | Average cost, after | First film pays, after | Lowest cash, P10, after | Grew, before | After |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Only documentaries | 96.9 | 14.4 | 1.3 to 31.0 | 69% | 48% | 0.7M | 50% | 1.2 | 100% | 67% |
| Only musicals | 3.3 | 95.9 | 3.2 to 536.7 | 33% | 52% | 3.6M | 83% | 2.6 | 17% | 83% |
| Only middle budgets | 11.4 | 7.7 | 4.6 to 12.5 | 57% | 50% | 2.4M | 83% | 2.7 | 67% | 33% |

The documentary recipe is gone. The musical row looked like a new one, so it was run again on ten more seeds, 2601 to 2610: the middle studio there was worth $10.0M, from $1.4M to $530M, 39% of its films paid, and four in ten grew. It is a gamble with a long tail, not a recipe. The middle-budget plan wants to spend $15M to $40M, cannot afford to from a $10M start, and mostly stays small.

### Easy and Hard

Eight plans, five years, 4 seeds, 2401 to 2404.

| Difficulty | Version | Median cash by plan, lowest to highest, $M | Plans that grew in at least half the worlds | First film pays | First five pay | Lowest cash of any plan, P10 |
| --- | --- | --- | --- | --- | --- | --- |
| Easy, $15M | 0.7 | 16.5 (franchise builder) to 108.1 (self-releaser) | 8 of 8 | 56% | 91% | 3.4 |
|  | **0.8** | 3.1 (bigger mainstream) to 79.1 (low-budget horror) | 7 of 8 | 62% | 84% | 1.6 |
| Hard, $5M | 0.7 | 1.9 (self-releaser) to 28.8 (feel-good romcoms) | 6 of 8 | 56% | 88% | 0.5 |
|  | **0.8** | 2.4 (self-releaser) to 32.4 (low-budget horror) | 6 of 8 | 84% | 84% | 0.8 |

## Market research

How often each Marketing level gives the word the market would give, how often it is one word out, and how often further, over six careers of three years, counting weeks when a survey has gone old. Five words, so a guess would be right about a fifth of the time.

| Marketing | Demand, a genre | Competition, a genre | Demand, a theme | Competition, a theme | Demand, a genre by region |
| --- | --- | --- | --- | --- | --- |
| None | 59%, 37%, 4% | 31%, 50%, 19% | not studied | not studied | not studied |
| Basic | 70%, 30%, 0% | 59%, 38%, 3% | 48%, 48%, 4% | 46%, 42%, 12% | not studied |
| Established | 85%, 15%, 0% | 80%, 20%, 0% | 66%, 34%, 0% | 84%, 15%, 1% | 77%, 22%, 1% |
| Advanced | 93%, 7%, 0% | 85%, 15%, 0% | 77%, 23%, 0% | 88%, 11%, 1% | 84%, 16%, 0% |
| Elite | 98%, 2%, 0% | 87%, 13%, 0% | 92%, 8%, 0% | 89%, 11%, 1% | 94%, 6%, 0% |
| World-class | 100% | 100% | 100% | 100% | 100% |

Demand moves slowly, so a genre is easier to read than in 0.7, when no team was right 45% of the time. Competition changes with every announcement, so it is harder to keep up with.

## Departments

Prices and levels did not change. All six cost $2.9M a year at Basic, $8.6M at Established, $25.7M at Advanced, $76.9M at Elite and $231M at World-class. Nothing is paid before a team is hired.

## Against the brief

| Aim | Result |
| --- | --- |
| A first year from public data, then its own way | Met. $8.6B at home against $8.6B to $8.9B in recent real years, and up to $10.4B in the wider range used. No later year is pulled back |
| No cheap genre that always pays | Met. Documentaries lose 45% in theatres and half their cost at a service |
| Every route right for something | Met in paired films. Platform openings are rare in the industry, 1.8 a year |
| Rare failures and rare giants | Mostly met. Failures are deeper, 4.3 films a year pass $1B, and $2B is rarer than in life, about one every ten years or more |
| A worn-out series can fail | Met for the player. Rivals seldom let it happen: 5% of their large series films lose money |
| The score matters and does not decide | Met. A tenth of a point is worth 3%, a point 1.3 to 1.5 times |
| No single recipe wins | Met in what was tried |

## Still short

- **Small and mid-size films got harder.** The middle film from $5M to $15M nets $0.4M, from $2.4M, and from $15M to $40M $6.0M, from $12.4M. This was not a goal.
- **There are too many big hits and too few giants.** 19.5 films a year pass $500M, where 2023 and 2025 had 12 and 13. The smaller hits match real years. Films past $2B are rarer than in life.
- **Selling a weak film to a service loses rivals about half its cost,** for every genre. They still do it 49 times a year, because theatres would lose more.
- **Rivals' series are too safe.** Only 5% of the large ones lose money, because rivals rest or restart them in time.
- **A giant rival film now costs an unrelated film about 14% of its opening,** from 8%.
- **Platform openings are rare,** 1.8 a year and 1.4 in the first.
- **Cash at the top grows without end.** After 25 years the richest rival holds about $9B.
- **Learners were not run again.** The 15-year careers published for 0.7 are the latest: a studio that reaches $200M films was rich and safe from then on, and nothing here was built to change that.
- **Twelve careers for each plan is a small sample.** The same plan in the same version moves by half between sets of seeds.
- **Nobody but the developer has played this version,** and automated players never ask why a film failed.
