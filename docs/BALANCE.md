# Balance

What changed in the 0.7 economy, how it was measured, and what still falls short. Rules are explained in [SIMULATION.md](SIMULATION.md). Industry tables, test counts and speed are in [TESTING.md](TESTING.md). What the sprint asked for is in [SPRINT_6.md](SPRINT_6.md). The 0.6 figures are the "before" columns here.

## In short

- **The middle of the market pays.** Films made for $15M to $40M lose money 38% of the time instead of 49%, and the middle one leaves its producer $12.4M instead of $1.3M. Bad ones still hurt: one in twenty takes less than a third of its cost.
- **Scores matter less.** Going from 7 to 8 is worth about 1.5 times, where it was 2.4. A tenth of a point is worth 3 to 4%, where it was 8 to 10%. Who a film is for, what it cost, how it was sold and what came out beside it now count for more.
- **The largest films reach less far.** One in a hundred films over $100M earns 10.7 times its cost, where it was 14.2. This was not a goal. It is the price of the change to scores.
- **Players are not better off.** The eight fixed plans end six years with about the same or a little less than in 0.6, and all stay open.
- **Exceptional films are not safer.** They lose money 6% of the time, as before, and earn a little less at the far end.

## How it was measured

- **Industry with no player:** 32 worlds of 8 years on each side, on the same seeds, 3001 to 3032. About 42,000 theatrical films a side. These seeds were not looked at until the rules were final. Tuning used other sets, starting at 2000, and each was thrown away once a result led to a change. Four worlds of 30 years, 2201 to 2204.
- **Automated players:** the same eight fixed plans in both versions, 12 seeds for six years. Two plans that learn, for 15 years. Easy and Hard. Three plans that make only one kind of film.
- **Paired films:** the same film in the same world, with one thing changed (`scripts/effects.ts`).

A changed number reshuffles every world, so the same seed does not hold the same films. Compare the tables, not single films. With twelve careers a plan's median can move by half without meaning anything.

"Cost" below is production without marketing. "Net" is what the producer ends with after everything: theatres' share, distributor's fee, marketing, people, production, and the first home release. "Loses" means net below zero. A film can pass its cost in ticket sales and still lose money. Films that went straight to digital are left out.

## How far films go, by production budget

Worldwide gross as a multiple of production cost, and net in $M. "Below 1" took less at the box office than they cost to make.

| Budget | | Films | P1 | P5 | P10 | P25 | P50 | P75 | P90 | P95 | P99 | Most | Below 1 | Loses | Net P10 | Net P50 | Net P90 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | before | 11,169 | 0.2 | 0.4 | 0.6 | 1.3 | 2.9 | 6.6 | 14.2 | 23.2 | 63.2 | 549 | 18% | 53% | -2.7 | -0.3 | 12 |
|  | **after** | 12,317 | 0.2 | 0.4 | 0.6 | 1.4 | 3.0 | 6.9 | 14.8 | 23.8 | 57.8 | 564 | 18% | 47% | -2.2 | 0.2 | 11 |
| $5M to $15M | before | 3,805 | 0.1 | 0.3 | 0.5 | 1.1 | 2.7 | 5.9 | 12.9 | 19.6 | 43.8 | 202 | 22% | 48% | -8.3 | 0.6 | 43 |
|  | **after** | 3,994 | 0.1 | 0.3 | 0.5 | 1.2 | 2.9 | 6.2 | 11.5 | 16.4 | 33.9 | 112 | 21% | 43% | -9.1 | 2.4 | 47 |
| $15M to $40M | before | 12,536 | 0.1 | 0.2 | 0.4 | 0.9 | 2.2 | 5.4 | 10.7 | 15.4 | 30.1 | 92.8 | 28% | 49% | -20.9 | 1.3 | 120 |
|  | **after** | 11,592 | 0.1 | 0.3 | 0.6 | 1.4 | 3.2 | 6.6 | 12.0 | 16.4 | 28.0 | 82.1 | 18% | 38% | -17.4 | 12.4 | 136 |
| $40M to $100M | before | 7,719 | 0.0 | 0.3 | 0.6 | 1.5 | 3.6 | 6.7 | 11.1 | 14.9 | 23.4 | 37.6 | 17% | 36% | -49.1 | 38.0 | 349 |
|  | **after** | 8,902 | 0.0 | 0.3 | 0.6 | 1.8 | 3.9 | 7.0 | 11.0 | 14.1 | 21.7 | 37.5 | 15% | 30% | -47.2 | 62.9 | 345 |
| Over $100M | before | 6,026 | 0.1 | 0.5 | 1.0 | 1.9 | 3.4 | 5.4 | 8.0 | 9.9 | 14.2 | 20.9 | 11% | 27% | -82.3 | 119.0 | 575 |
|  | **after** | 5,681 | 0.1 | 0.6 | 1.0 | 1.8 | 3.0 | 4.6 | 6.4 | 7.7 | 10.7 | 23.0 | 11% | 27% | -78.4 | 104.4 | 441 |
| Optional view, $15M to $60M | before | 16,315 | 0.1 | 0.2 | 0.4 | 1.0 | 2.5 | 5.9 | 11.2 | 15.8 | 29.2 | 92.8 | 25% | 46% | -23.5 | 4.0 | 158 |
|  | **after** | 15,290 | 0.1 | 0.3 | 0.6 | 1.5 | 3.5 | 7.0 | 12.3 | 16.5 | 27.3 | 82.1 | 17% | 35% | -19.1 | 18.1 | 185 |

The gain in the middle comes from three changes. Money a mid-size story can use now widens its audience. Specialized releases of such films play in enough theatres to pay for themselves. Distributors stop before the last, wasteful part of a campaign. No film is paid for having a certain budget.

P99 rests on the best 40 to 125 films in each row, and "Most" on one. Read both as direction.

## By how good the whole package was

Craft, crowd appeal, idea, campaign and date together. Before / after.

| Package | Films | P5 | P50 | P95 | P99 | Loses | Net P50, $M |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Weak film | 2,251 / 2,706 | 0.1 / 0.1 | 1.1 / 1.4 | 6.2 / 7.6 | 11.5 / 15.4 | 87% / 80% | -2.7 / -1.9 |
| Ordinary film | 20,180 / 21,604 | 0.2 / 0.3 | 2.1 / 2.5 | 11.7 / 13.8 | 22.9 / 27.8 | 59% / 49% | -1.3 / 0.1 |
| Good film, poorly placed | 317 / 282 | 0.4 / 0.2 | 3.7 / 4.5 | 16.3 / 17.7 | 42.1 / 40.1 | 38% / 28% | 1.8 / 8.3 |
| Good film, fairly placed | 2,743 / 1,987 | 0.4 / 0.5 | 4.1 / 4.1 | 30.4 / 30.4 | 81.0 / 73.2 | 35% / 27% | 2.6 / 3.1 |
| Good film, strongly placed | 12,895 / 13,040 | 0.7 / 0.8 | 4.0 / 4.2 | 17.9 / 17.3 | 41.4 / 35.0 | 25% / 19% | 34.0 / 47.4 |
| Exceptional whole package | 2,869 / 2,867 | 1.8 / 1.6 | 7.4 / 6.3 | 28.2 / 22.9 | 62.2 / 45.0 | 6% / 6% | 203.2 / 199.8 |
| Original | 38,980 / 39,977 | 0.3 / 0.3 | 2.8 / 3.2 | 16.6 / 16.6 | 37.9 / 34.9 | 46% / 40% | 1.1 / 3.1 |
| Series | 2,275 / 2,509 | 1.6 / 1.6 | 4.3 / 3.9 | 12.1 / 11.3 | 20.5 / 22.7 | 10% / 8% | 138.5 / 134.5 |

Exceptional packages by size:

| Budget | Films | P5 | P50 | P95 | P99 | Loses | Net P50, $M |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | 111 / 67 | 3.3 / 2.2 | 16.8 / 22.0 | 129 / 148 | 251 / 216 | 1% / 4% | 25.1 / 38.5 |
| $5M to $15M | 113 / 53 | 1.6 / 1.7 | 12.7 / 9.5 | 93.9 / 60.5 | 163 / 72.9 | 6% / 0% | 45.2 / 38.9 |
| $15M to $40M | 671 / 589 | 1.6 / 2.0 | 9.2 / 9.3 | 37.2 / 31.5 | 61.8 / 47.3 | 6% / 4% | 113.8 / 114.5 |
| $40M to $100M | 1,027 / 1,298 | 1.7 / 1.5 | 7.6 / 7.1 | 23.3 / 20.6 | 32.1 / 27.7 | 7% / 7% | 222.2 / 222.2 |
| Over $100M | 947 / 860 | 1.9 / 1.5 | 5.8 / 4.4 | 13.4 / 9.6 | 17.0 / 12.2 | 5% / 7% | 387.9 / 280.9 |

There are only 53 to 113 exceptional films under $15M on each side, so those two rows say little.

## By how well the film was made

"Execution" is craft: average is 52 to 65, strong 66 to 76, exceptional 77 and up.

| Budget | Execution | Films | P5 | P10 | P50 | P90 | P95 | P99 | Loses | P50 before | P99 before | Lost before |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | Average | 5950 | 0.3 | 0.5 | 2.3 | 9.6 | 14.2 | 31.7 | 65% | 2.0 | 23.6 | 73% |
| Under $5M | Strong | 6162 | 0.6 | 0.9 | 4.1 | 19.2 | 30.1 | 67.9 | 29% | 4.0 | 73.3 | 39% |
| Under $5M | Exceptional | 105 | 1.3 | 3.0 | 19.0 | 86.2 | 137 | 203 | 5% | 14.7 | 370 | 5% |
| $5M to $15M | Average | 1575 | 0.2 | 0.3 | 1.9 | 6.7 | 9.4 | 18.4 | 60% | 1.7 | 15.2 | 70% |
| $5M to $15M | Strong | 2348 | 0.5 | 0.7 | 3.8 | 13.7 | 18.5 | 38.2 | 33% | 3.3 | 41.4 | 39% |
| $5M to $15M | Exceptional | 61 | 1.7 | 2.5 | 9.5 | 31.4 | 54.2 | 72.9 | 2% | 12.7 | 163 | 7% |
| $15M to $40M | Average | 3323 | 0.1 | 0.3 | 1.7 | 7.2 | 10.0 | 17.7 | 61% | 1.1 | 16.2 | 74% |
| $15M to $40M | Strong | 7617 | 0.4 | 0.8 | 3.7 | 12.4 | 16.6 | 27.6 | 30% | 2.6 | 27.7 | 42% |
| $15M to $40M | Exceptional | 599 | 1.8 | 3.0 | 9.3 | 24.1 | 31.5 | 47.3 | 5% | 9.2 | 61.8 | 6% |
| $40M to $100M | Average | 1070 | 0.1 | 0.1 | 1.6 | 5.4 | 7.0 | 11.1 | 65% | 1.5 | 10.2 | 69% |
| $40M to $100M | Strong | 6479 | 0.3 | 0.7 | 3.8 | 10.1 | 12.8 | 19.0 | 28% | 3.5 | 19.9 | 35% |
| $40M to $100M | Exceptional | 1352 | 1.5 | 2.3 | 7.2 | 17.1 | 20.5 | 27.7 | 7% | 7.6 | 32.1 | 8% |
| Over $100M | Average | 709 | 0.2 | 0.4 | 1.9 | 4.5 | 6.1 | 10.7 | 57% | 2.0 | 13.7 | 57% |
| Over $100M | Strong | 4066 | 0.6 | 1.0 | 3.0 | 6.0 | 7.0 | 9.7 | 27% | 3.2 | 12.5 | 27% |
| Over $100M | Exceptional | 906 | 1.5 | 2.2 | 4.5 | 8.5 | 9.6 | 12.4 | 6% | 5.9 | 17.1 | 5% |

## By kind of film

Before / after.

| Kind | Films | P10 | P50 | P95 | P99 | Most | Loses |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Horror under $10M | 1,986 / 2,103 | 0.8 / 0.9 | 3.6 / 4.0 | 30.7 / 27.9 | 98.2 / 63.6 | 370 / 344 | 43% / 37% |
| Romance or comedy under $40M | 5,796 / 6,043 | 0.5 / 0.7 | 2.4 / 3.1 | 16.3 / 17.9 | 40.3 / 37.4 | 168 / 216 | 51% / 42% |
| Drama under $20M | 3,315 / 3,806 | 0.5 / 0.6 | 2.7 / 2.9 | 20.7 / 20.3 | 55.8 / 50.6 | 216 / 248 | 53% / 45% |
| Documentary | 732 / 709 | 0.8 / 0.7 | 5.0 / 5.7 | 43.9 / 45.6 | 131 / 97.2 | 549 / 564 | 34% / 27% |
| Musical | 2,884 / 2,953 | 0.6 / 0.7 | 3.0 / 3.5 | 15.0 / 16.1 | 31.8 / 32.0 | 118 / 165 | 42% / 35% |
| Comedy, thriller or horror, $15M to $60M | 7,627 / 6,811 | 0.4 / 0.5 | 2.2 / 3.2 | 15.5 / 16.3 | 31.1 / 28.2 | 92.8 / 63.6 | 48% / 38% |
| Action or science fiction over $100M | 2,614 / 2,933 | 1.2 / 1.0 | 3.3 / 2.9 | 8.7 / 7.0 | 12.6 / 9.3 | 18.0 / 23.0 | 26% / 28% |

### Runs worth reading

Picked by rule from one world of four years: `npx tsx scripts/stories.ts 4 sprint6a`. Worldwide gross by week, in millions, and screens where they matter. Nothing in these runs was set by hand.

- **An ordinary small success.** *Six States by Sunday*, a $1.0M horror film (92% critics, 7.4): 4.7, 1.9, 1.1, 0.8, 0.4 and out after 15 weeks, on 638 screens at most. $10M, after $4.8M of advertising. The studio made $3.2M.
- **An ordinary small failure.** *Needles*, a $1.4M comedy (15%, 5.7): 2.5, 0.7 and nothing after. $3.3M, and a loss of $1.3M.
- **A mid-size breakout.** *Three Days at the Velvet Hour*, an $18M drama (93%, 8.6): opened to 5.5 on 270 screens, then 33, 72, 100 and nine more weeks above 50, on up to 22,500 screens. $1.2 billion. Its people held shares, so the film cost $60M before advertising. The studio made $723M.
- **A small sleeper.** *One Little Weekend*, a $1.2M comedy (92%, 8.9): 2.4 on 108 screens, 34 in week three, pushed out by bigger films to 2.8 in week five, and back to 19 in week sixteen. $276M over 35 weeks.
- **A giant.** *Deadly Hour*, a $45M action film (81%, 9.4): 394, 348, 274, 264, 205. $2.0 billion.
- **A late climb.** *The Shredder and the Minister*, a $107M drama (89%, 8.6): 50, falling to 7.1 in week nine, and 63 in week nineteen. $717M.
- **A severe flop.** *The Road to the Starlite Motel*, a $90M thriller (63%, 6.5): 32, 18, 8, 1.8. $61M, and a loss of $93M.
- **A big opening that fell apart.** *Escape from the Lists of Arden*, a $26M action film (41%, 4.5): 64, 17, 6.3, 1.0. $88M, and still a loss of $12M once its people were paid.

## What a score is worth

The same film with only the audience's appeal changed. 48 pairs before and 24 after, over four kinds of film.

| Audience score | Before, median | P10 to P90 | After, median | P10 to P90 |
| --- | --- | --- | --- | --- |
| 8 to 8.1 | x1.10 | 1.06 to 1.23 | x1.03 | 1.02 to 1.11 |
| 8.4 to 8.5 | x1.08 | 1.05 to 1.17 | x1.04 | 1.03 to 1.10 |
| 8.5 to 9.4 | x1.59 | 1.32 to 2.52 | x1.28 | 1.17 to 2.33 |
| 7 to 9 | x4.83 | 2.90 to 24.83 | x2.16 | 1.66 to 8.97 |
| 6 to 7 | x1.57 | 1.38 to 1.72 | x1.37 | 1.30 to 1.53 |
| 7 to 8 | x2.36 | 1.68 to 4.27 | x1.48 | 1.30 to 2.10 |
| 8 to 9 | x2.13 | 1.55 to 4.70 | x1.46 | 1.26 to 3.30 |
| 5 to 7 | x2.06 | 1.67 to 2.49 | x1.80 | 1.57 to 2.19 |

The score decides whether people pass a film on. How far that carries depends on how many it has something for, how new it is, its performances and whether anybody was waiting for it. So a loved film with a narrow audience can stay small, and a well-liked one with something for everybody can run for months.

## What one decision is worth

**More money for the same film.** Twelve pairs in each row, with craft held still, so this is only how many more people the money reaches. The number of times is against what the story needs. "Net" is what the producer ends with for each extra dollar: -1.00 means the dollar was lost.

| Film | Gross, before | After | Net per extra dollar, before | After | After, P10 to P90 |
| --- | --- | --- | --- | --- | --- |
| Small, from 1 to 1.4 times | x1.01 | x1.11 | -0.93 | -0.07 | -0.83 to 0.41 |
| Small, from 1.4 to 2 times | x1.00 | x1.00 | -1.00 | -1.00 | -1.00 to -1.00 |
| Small, from 2 to 4 times | x1.00 | x1.00 | -1.00 | -1.00 | -1.00 to -0.89 |
| Mid-size, from 1 to 1.4 times | x1.07 | x1.43 | -0.73 | -0.23 | -0.95 to 1.13 |
| Mid-size, from 1.4 to 2 times | x1.00 | x1.00 | -0.99 | -1.01 | -1.01 to -1.01 |
| Mid-size, from 2 to 4 times | x1.00 | x1.00 | -1.01 | -1.01 | -1.01 to -1.01 |
| Epic, from 1 to 1.4 times | x1.06 | x1.16 | -0.90 | -0.78 | -0.95 to -0.40 |
| Epic, from 1.4 to 2 times | x1.00 | x1.00 | -1.00 | -1.01 | -1.01 to -1.01 |
| Epic, from 2 to 4 times | x1.00 | x1.00 | -1.01 | -1.01 | -1.01 to -1.01 |

The first extra money does the most for a mid-size film, and more than half of such films still do not earn it back by reach alone. Past about 1.4 times what the story needs, every dollar is lost. Money well spent on better work comes on top of this.

**Other decisions.** The same film twice, 24 pairs each. The "before" column is the one published for 0.6, measured by the same script. Recast parts are measured with a following for the actor as well as the part, which 0.6 did not keep.

| Decision | Before | After | After, P10 to P90 |
| --- | --- | --- | --- |
| Nothing like it lately, against plenty | x1.89 | x1.80 | 1.39 to 2.80 |
| The same, small film | x1.62 | x1.58 | 1.26 to 2.62 |
| Campaign promises the film it is, against one it is not | x1.69 | x1.68 | 1.38 to 2.68 |
| A film people love (90) against a fair one (70) | x7.60 | x2.17 | 1.57 to 12.49 |
| $6M more after opening, loved film | x1.17 | x1.13 | 1.05 to 1.18 |
| $6M more after opening, disliked film | x1.02 | x1.05 | 1.03 to 1.08 |
| Sequel with one loved lead recast, against everybody back | x0.67 | x0.72 | 0.50 to 0.90 |
| Sequel with everybody recast, against everybody back | x0.48 | x0.58 | 0.23 to 0.83 |
| The same for characters nobody was attached to | x0.94 | x0.92 | 0.78 to 1.09 |
| Sequel after a long wait, against straight after | x1.17 | x1.27 | 1.00 to 1.45 |

## Player strategies

Normal start of $10M, six years, 12 seeds, 2101 to 2112, the same plans in both versions. Money in $M. "Worth" is cash plus library, franchises and scripts, less debt. No studio closed or needed rescuing.

| Plan | Cash, median, before | After | P10 to P90, after | Worth, before | After | First film pays, before | After | First five pay, before | After | Lowest cash, P10, after |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 35.2 | 35.4 | 9.4 to 77.0 | 54.1 | 61.8 | 92% | 100% | 100% | 100% | 4.1 |
| Feel-good romcoms | 31.5 | 19.8 | 7.1 to 58.7 | 40.5 | 28.5 | 92% | 75% | 100% | 100% | 3.9 |
| Diversified indie | 30.8 | 32.0 | 8.5 to 68.6 | 60.7 | 55.5 | 92% | 58% | 92% | 92% | 4.4 |
| Prestige dramas | 52.8 | 39.2 | 9.1 to 202.7 | 69.1 | 53.2 | 50% | 75% | 92% | 92% | 4.4 |
| Talent discovery | 47.0 | 51.3 | 8.3 to 101.0 | 67.4 | 64.7 | 67% | 75% | 92% | 83% | 3.7 |
| Franchise builder | 65.8 | 20.5 | 9.0 to 94.2 | 123.1 | 33.0 | 75% | 58% | 100% | 100% | 3.8 |
| Bigger mainstream | 22.9 | 23.8 | 1.4 to 41.5 | 31.1 | 35.0 | 17% | 25% | 75% | 83% | 1.4 |
| Self-releaser | 28.5 | 22.4 | 12.6 to 172.8 | 36.9 | 31.7 | 92% | 92% | 100% | 100% | 3.9 |

These plans were written for small films and rarely spend more than $4M, so the better middle hardly reaches them. The franchise builder fell the most. Its films cost half as much on average this time and one lucky series can carry a career, so part of that is chance, but a series is also worth a little less than it was.

### One kind of film and nothing else

Three plans made to look for a recipe that beats every other. Six seeds, six years, Normal.

| Plan | Cash, median, before | After | P10 to P90, after | Films in profit, before | After | Average cost | First film pays | Lowest cash, P10 | Grew |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Only documentaries | 74.6 | 48.1 | 25.3 to 95.0 | 73.0% | 71.0% | 1.8M | 67% | 5.8 | 100% |
| Only musicals | 4.9 | 10.7 | 3.6 to 81.2 | 44.0% | 48.0% | 2.0M | 33% | 2.4 | 67% |
| Only middle budgets | 3.2 | 30.8 | 4.1 to 409.8 | 43.0% | 50.0% | 2.2M | 67% | 3.0 | 50% |

Making only documentaries is the safest of the three, with 48.1 against 10.7 and 30.8, but the talent-led studio above ended with about as much, and documentaries earned less than they did in 0.6. Musicals alone are a slow start. The middle-budget plan does better than before and is still a gamble: half of its studios did not grow. It means to spend $15M to $40M and is held back by its cash, so its films averaged $2.2M, and only the best start got to $36M. Only six careers stand behind each row.

### Players who learn, over 15 years

Four seeds, 2301 to 2304, Normal start.

| Plan | Cash, lowest, before | Median | Highest | Cash, lowest, after | Median | Highest | Films in profit, after | Biggest budget, median, after |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Learner, careful | 15.5 | 475.9 | 1004.7 | 2.0 | 201.2 | 1149.1 | 71% | 43.8 |
| Learner, ambitious | 32.7 | 74.0 | 90.3 | 887.6 | 4033.1 | 4081.4 | 83% | 218.1 |

Four careers say little about a median, and the ambitious learner's was $4.4 billion in the set published for 0.6, so do not read the jump from 74 as an effect of these rules. What they do show: one careful career in four came down to $2M and never got going, and a studio that reaches $200M films is rich and safe from then on.

### Easy and Hard

Eight plans, five years, 4 seeds, 2401 to 2404.

| Difficulty | Version | Median cash by plan, lowest to highest, $M | Plans that grew in at least half the worlds | First film pays | First five pay | Lowest cash of any plan, P10 |
| --- | --- | --- | --- | --- | --- | --- |
| Easy, $15M | 0.6 | 15.9 (bigger mainstream) to 156.8 (feel-good romcoms) | 8 of 8 | 75% | 88% | 1.9 |
|  | 0.7 | 16.5 (franchise builder) to 108.1 (self-releaser) | 8 of 8 | 56% | 91% | 3.4 |
| Hard, $5M | 0.6 | 1.1 (self-releaser) to 27.9 (low-budget horror) | 6 of 8 | 75% | 88% | 0.5 |
|  | 0.7 | 1.9 (self-releaser) to 28.8 (feel-good romcoms) | 6 of 8 | 56% | 88% | 0.5 |

## Market research

How often each Marketing level gives the word the market would give, how often it is one step out, and how often further, over six careers of three years, counting weeks when a survey has gone old. Five words, so a guess would be right about a fifth of the time.

| Marketing | A genre | A theme | A genre and theme | A genre by region |
| --- | --- | --- | --- | --- |
| None | 45%, 48%, 6% | not studied | not studied | not studied |
| Basic | 55%, 41%, 4% | 48%, 47%, 5% | not studied | not studied |
| Established | 63%, 37%, 0% | 58%, 42%, 1% | not studied | 64%, 34%, 2% |
| Advanced | 81%, 19%, 0% | 73%, 27%, 0% | 82%, 18%, 0% | 77%, 23%, 0% |
| Elite | 96%, 4%, 0% | 85%, 15%, 0% | 93%, 7%, 0% | 91%, 9%, 0% |
| World-class | 100% | 100% | 100% | 100% |

The research rules did not change in 0.7, so these figures are from 0.6.

## Departments

Prices and levels did not change. All six cost $2.9M a year at Basic, $8.6M at Established, $25.7M at Advanced, $76.9M at Elite and $231M at World-class. Nothing is paid before a team is hired.

## Against the brief

| Aim | Result |
| --- | --- |
| A middle worth working in | Met. $15M to $40M loses 38% of the time, from 49%, and its middle film nets $12.4M, from $1.3M |
| No budget rewarded for its size | Met. Money past what a story can use earns nothing back |
| Painful failures stay | Met. P5 is about a third of the cost or less from $5M to $100M, and a flop can still lose more than its budget |
| Rare, earned breakouts | Met up to $100M. Shorter over $100M |
| Exceptional packages far safer than poor ones | Met. 6% lose money against 80% of weak ones. No safer than in 0.6 |
| The score must not decide a film | Met. A point is worth about 1.4 to 1.5 times, from 1.6 to 2.4 |
| No single recipe wins | Mostly met. Documentaries alone are the safest single kind, and do no better than a talent-led studio |
| Every style can work on Normal | Seven of eight grow nearly always. Bigger mainstream films from a small start grow 58% of the time, as before |
| A varied industry | Better over time. Smaller companies hold 6.7% of the market over 8 years and 8.5% over 30, against 6.3% and 6.7%. Described: 9% |

## Still short

- **The largest films reach less far.** P99 over $100M is 10.7 times the cost, from 14.2, and the biggest film in 256 years took $2.7 billion, from $3.0 billion. Letting big ideas swing wider was tried and changed nothing, so it was left out.
- **Exceptional films earn less at the far end,** and are no safer. This follows from scores counting for less.
- **Documentaries and musicals do best for their cost.** Documentaries lose money 27% of the time and musicals 35%, against 40% of all originals. The plans above show what a studio gets from making nothing else.
- **The middle is out of reach early.** The fixed plans still make small films for six years. A $10M studio needs investors or a good first year to try a $15M film.
- **A small film can lose nearly all its theatres and win them back.** *One Little Weekend* above went from 7,500 screens to 280 and later to 4,900. It is what crowded weeks do to a film with no strong partner, but it reads oddly.
- **Late careers are still easy.** See the 15-year learners.
- **Twelve careers for each plan is a small sample.** The same plan in the same version moves by half between sets of seeds.
- **Nobody but the developer has played this version,** and automated players never ask why a film failed.
