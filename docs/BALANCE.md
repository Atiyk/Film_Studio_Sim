# Balance

What changed in the 0.6 economy, how it was measured, and what still falls short. Rules are explained in [SIMULATION.md](SIMULATION.md). Industry tables, test counts and speed are in [TESTING.md](TESTING.md). What the sprint asked for is in [SPRINT_5.md](SPRINT_5.md). The 0.5 figures are the "before" columns here.

## In short

- **Small films can make a living.** Films under $5M lose money 53% of the time instead of 58%, and the middle one earns 2.9 times its cost instead of 2.6. The worst are as bad as they were, and one in a hundred still earns about 60 times its cost.
- **Filling a gap pays.** A good film of a kind people have not had lately earns 1.6 to 1.9 times what it would in a crowd. It was 1.1.
- **A tenth of a point is worth 8 to 9%,** and going from great to legendary about 1.6 times. That is close to 0.5, so scores still matter, and they still do not decide a film alone.
- **Every way of running a studio can work.** All eight automated plans end six years with a median of $27M to $95M from $10M. Before it was $5M to $34M.
- **Copying a film does not beat making new ones.** A studio that makes the same horror film every time ends with a quarter of what one that varies its horror films does, for the same money.
- **The price:** the game is more generous than 0.5 to a studio that follows a sensible plan, and the very biggest films reach a little less far.

## How it was measured

- **Industry with no player:** 32 worlds of 8 years, and 4 worlds each of 20 and 30 years, before (0.5) and after (0.6) on the same seeds. About 41,000 theatrical films on each side of the 8-year run.
- **Automated players:** eight fixed plans, unchanged from 0.5, on 12 seeds for six years. Three players who change their plan with what they can see, and three who differ only in how much they vary their films.
- **Paired films:** the same film in the same world, with one thing changed (`scripts/effects.ts`).
- The 8-year seeds, 1101 to 1132, were not looked at until the rules were final. Earlier fresh sets were spent: each time a result led to a change, the next run used new seeds. The player careers use seeds 501 to 512 throughout, which were also seen while tuning, so read those as less independent.

A changed number reshuffles every world, so the same seed does not hold the same films. Compare the tables, not single films.

"Cost" below is production without marketing. "Loses" counts everything: production, marketing, fees and what theatres keep. Films that went straight to digital are left out.

## How far films go, by production budget

Worldwide gross as a multiple of production cost. "Below 1" took less at the box office than they cost to make.

| Budget | | P1 | P5 | P10 | P25 | P50 | P75 | P90 | P95 | P99 | Most | Below 1 | Loses |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | before | 0.2 | 0.4 | 0.6 | 1.2 | 2.6 | 6.1 | 13.2 | 21.1 | 60.8 | 1077 | 21% | 57% |
| | **after** | 0.2 | 0.4 | 0.6 | 1.3 | 2.9 | 6.7 | 14.5 | 24.3 | 64.1 | 485 | 19% | 53% |
| $5M to $15M | before | 0.1 | 0.3 | 0.5 | 1.1 | 2.6 | 5.8 | 12.6 | 19.8 | 45.8 | 247 | 23% | 52% |
| | **after** | 0.1 | 0.3 | 0.5 | 1.1 | 2.7 | 6.3 | 12.7 | 19.7 | 44.2 | 124 | 22% | 48% |
| $15M to $40M | before | 0.1 | 0.3 | 0.4 | 0.9 | 2.2 | 5.2 | 10.6 | 15.8 | 30.9 | 89.2 | 27% | 50% |
| | **after** | 0.1 | 0.2 | 0.4 | 0.9 | 2.3 | 5.5 | 10.9 | 15.8 | 29.7 | 87.3 | 27% | 48% |
| $40M to $100M | before | 0.1 | 0.4 | 0.7 | 1.7 | 3.6 | 6.7 | 12.3 | 17.2 | 28.6 | 54.4 | 14% | 35% |
| | **after** | 0.1 | 0.3 | 0.6 | 1.6 | 3.5 | 6.6 | 10.8 | 14.5 | 23.6 | 44.3 | 17% | 36% |
| Over $100M | before | 0.2 | 0.6 | 1.0 | 1.8 | 3.1 | 5.2 | 8.4 | 10.9 | 15.0 | 28.4 | 10% | 28% |
| | **after** | 0.1 | 0.6 | 1.0 | 2.0 | 3.4 | 5.2 | 7.7 | 9.7 | 14.1 | 22.5 | 10% | 27% |

The centre moved most where it was weakest, under $15M. Budgets over $40M keep their middle and give up some of the far end. No film under $5M passed $1 billion in 256 simulated years, which had begun to happen in an earlier version of these rules.

## By how good the whole package was

Craft, crowd appeal, idea, campaign and date together, as a multiple of production cost.

| Package | Films, before / after | P5 | P50 | P95 | P99 | Loses |
| --- | --- | --- | --- | --- | --- | --- |
| Weak film | 3,168 / 2,249 | 0.14 / 0.12 | 1.13 / 1.10 | 6.4 / 6.7 | 13.8 / 12.2 | 87.0% / 86.4% |
| Ordinary film | 22,120 / 20,383 | 0.29 / 0.24 | 2.06 / 2.09 | 11.6 / 11.7 | 23.2 / 24.3 | 58.8% / 58.1% |
| Good film, fairly placed | 694 / 2,701 | 0.58 / 0.42 | 3.94 / 4.13 | 35.8 / 33.3 | 117.9 / 74.0 | 36.3% / 32.7% |
| Good film, strongly placed | 12,821 / 12,862 | 0.75 / 0.68 | 4.19 / 3.93 | 20.6 / 17.2 | 47.6 / 37.9 | 23.1% / 25.2% |
| Exceptional whole package | 2,538 / 2,950 | 2.12 / 1.74 | 8.31 / 7.33 | 32.2 / 28.9 | 64.5 / 68.7 | 3.8% / 5.7% |
| Original | 38,888 / 38,948 | 0.32 / 0.29 | 2.69 / 2.79 | 17.2 / 16.8 | 36.6 / 37.8 | 48.0% / 46.0% |
| Series | 2,456 / 2,457 | 1.18 / 1.42 | 3.54 / 4.27 | 11.0 / 12.1 | 17.2 / 21.1 | 16.5% / 10.5% |

An exceptional package loses money about one time in eighteen, an ordinary film more often than not. It is a little less safe than in 0.5, for two reasons: more films are good now, so good ones meet each other more often, and ordinary films hold their screens a little longer. Series are safer than they were and reach further.

## By how well the film was made

"Execution" is craft: average is 52 to 65, strong 66 to 76, exceptional 77 and up.

| Budget | Execution | Films | P5 | P10 | P50 | P90 | P95 | P99 | Loses | P50 before | P99 before | Lost before |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | Average | 4708 | 0.3 | 0.5 | 1.9 | 8.0 | 11.5 | 25.4 | 72% | 2.0 | 22.9 | 73% |
| Under $5M | Strong | 6139 | 0.6 | 0.9 | 3.9 | 19.1 | 30.9 | 76.9 | 39% | 3.9 | 76.4 | 39% |
| Under $5M | Exceptional | 197 | 1.7 | 2.8 | 16.6 | 80.2 | 116 | 416 | 6% | 17.8 | 903 | 4% |
| $5M to $15M | Average | 1380 | 0.2 | 0.3 | 1.7 | 6.9 | 9.2 | 13.8 | 66% | 1.5 | 14.9 | 72% |
| $5M to $15M | Strong | 2426 | 0.4 | 0.6 | 3.3 | 15.2 | 21.2 | 46.6 | 40% | 3.7 | 57.6 | 38% |
| $5M to $15M | Exceptional | 120 | 2.0 | 2.6 | 12.9 | 44.6 | 69.5 | 115 | 6% | 13.8 | 88.9 | 2% |
| $15M to $40M | Average | 3351 | 0.1 | 0.2 | 1.1 | 5.6 | 8.4 | 16.4 | 74% | 1.1 | 15.6 | 75% |
| $15M to $40M | Strong | 8497 | 0.3 | 0.5 | 2.7 | 10.9 | 15.2 | 26.8 | 41% | 2.9 | 28.5 | 39% |
| $15M to $40M | Exceptional | 778 | 1.5 | 2.3 | 9.3 | 27.5 | 37.1 | 68.7 | 6% | 10.6 | 64.0 | 4% |
| $40M to $100M | Average | 1017 | 0.1 | 0.1 | 1.4 | 4.8 | 6.3 | 9.0 | 71% | 1.4 | 9.2 | 72% |
| $40M to $100M | Strong | 5723 | 0.3 | 0.7 | 3.5 | 9.7 | 12.5 | 19.4 | 35% | 3.7 | 22.5 | 32% |
| $40M to $100M | Exceptional | 1045 | 1.6 | 2.5 | 7.9 | 19.9 | 23.8 | 30.1 | 7% | 10.4 | 39.2 | 4% |
| Over $100M | Average | 699 | 0.1 | 0.3 | 1.9 | 5.0 | 7.5 | 12.6 | 59% | 1.6 | 14.6 | 64% |
| Over $100M | Strong | 4191 | 0.7 | 1.1 | 3.2 | 6.6 | 8.2 | 12.0 | 27% | 3.0 | 13.9 | 27% |
| Over $100M | Exceptional | 992 | 1.9 | 2.5 | 5.7 | 11.3 | 13.6 | 17.9 | 4% | 6.2 | 18.0 | 4% |

Exceptional films under $15M are rare, fewer than two a year in the whole industry, so read those rows as direction.

## By kind of film

| Kind | Films, before / after | P10 | P50 | P95 | P99 | Most | Loses | Earn 10 times their cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Horror under $10M | 2,198 / 1,908 | 0.9 / 0.8 | 3.8 / 3.6 | 24.4 / 28.3 | 70.7 / 67.6 | 243 / 168 | 46% / 42% | 19.6% / 20.0% |
| Romance or comedy under $40M | 5,643 / 5,686 | 0.5 / 0.5 | 2.2 / 2.4 | 17.9 / 17.3 | 38.9 / 36.7 | 399 / 360 | 55% / 50% | 11.6% / 12.2% |
| Drama under $20M | 3,039 / 3,271 | 0.5 / 0.6 | 2.2 / 2.6 | 17.0 / 21.5 | 50.8 / 58.6 | 903 / 224 | 58% / 54% | 10.8% / 14.1% |
| Documentary | 705 / 765 | 0.5 / 0.8 | 3.3 / 4.6 | 29.2 / 42.5 | 87.9 / 101 | 1077 / 485 | 46% / 35% | 17.7% / 27.5% |
| Comedy, thriller or horror, $15M to $60M | 7,766 / 7,581 | 0.4 / 0.4 | 2.2 / 2.2 | 16.0 / 15.5 | 31.3 / 30.0 | 89.2 / 87.3 | 49% / 49% | 10.8% / 10.7% |
| Action or science fiction over $100M | 2,658 / 2,631 | 1.2 / 1.2 | 3.0 / 3.3 | 9.3 / 8.2 | 14.1 / 11.8 | 26.1 / 17.9 | 28% / 26% | 4.2% / 2.4% |
| Series, any size | 2,456 / 2,457 | 1.5 / 1.9 | 3.5 / 4.3 | 11.0 / 12.1 | 17.2 / 21.1 | 37.8 / 71.3 | 17% / 11% | 6.7% / 8.8% |
| Original, over $40M | 11,631 / 11,695 | 0.7 / 0.6 | 3.3 / 3.3 | 14.7 / 12.8 | 25.9 / 21.5 | 54.4 / 44.3 | 35% / 36% | 11.7% / 9.3% |

### Runs worth reading

Picked by rule from two worlds of five years: `npx tsx scripts/stories.ts 5 stories` and `run-900`. Worldwide gross by week, in millions.

- **An ordinary small success.** *Meet the Porters*, a $1.8M comedy at a large studio (80% critics, 7.6): 5.6, 3.3, 2.7, 1.5, 0.8 and out after 16 weeks. $15M, and $3.8M of profit after $8.4M for everything in the film and $4.8M of advertising.
- **An ordinary small failure.** *The Vega Sisters*, a $2.2M musical (15%, 5.7): 2.2, 1.2, 0.3, 0.1. $3.8M, and a loss of $1.7M.
- **A small sleeper.** *After the Bugler*, a $2.5M drama (95%, 7.9): opened to 2.5, reached 12 by week 10 and its best, **24**, in week 18. $281M over 32 weeks.
- **A documentary that caught on.** *Who Owns the Surgeon?*, made for $0.7M (89%, 8.0): 2.2, 9.8, 10, 15, **18**, then ten weeks above 9. $193M.
- **A giant.** *Escape from the Glass Forest*, action (93%, 8.9): 409, 310, 341, 207, 208, 164. $2.23B.
- **A catastrophe.** *Legend of the Heir*, $148M of action audiences rated 5.8 (24% critics): 91, 16, 8.2, 2.8, 0.1. $117M, and a loss of $161M.

## What a score is worth

The same film with only the audience's appeal changed, eight films of four kinds.

| Audience score | Before, median | P10 to P90 | After, median | P10 to P90 |
| --- | --- | --- | --- | --- |
| 8 to 8.1 | x1.15 | 1.11 to 1.17 | x1.09 | 1.07 to 1.20 |
| 8.4 to 8.5 | x1.05 | 1.03 to 1.12 | x1.08 | 1.04 to 1.22 |
| 8.5 to 9.4 | x1.53 | 1.28 to 1.96 | x1.59 | 1.27 to 2.49 |
| 7 to 9 | x6.02 | 3.66 to 9.07 | x6.43 | 3.59 to 48.66 |
| 6 to 7 | x1.47 | 1.31 to 1.60 | x1.63 | 1.44 to 1.96 |
| 7 to 8 | x2.92 | 2.10 to 3.76 | x2.63 | 1.93 to 9.19 |
| 8 to 9 | x2.06 | 1.74 to 2.54 | x2.04 | 1.68 to 4.15 |
| 5 to 7 | x2.06 | 1.69 to 2.32 | x2.28 | 1.83 to 3.05 |

A better film earns more at every step, and the steps flatten toward the top: a point is worth 2.6 times from 7 to 8 and 2.0 times from 8 to 9. The score now enters one smooth curve, `satisfaction()`, where before it was read in four places with four different cutoffs. The size of its effect is close to what it was, a little smaller at 8 and a little larger at 8.4. An earlier version of these rules made scores matter much less (4% for a tenth of a point), but it also made excellent films less safe, so some of that was given back. The widest swings are between a 7 and a 9 on a very small film: the 7 closes in weeks, and the 9 can keep going all year.

## What one decision is worth

The same film twice, 24 pairs each.

| Decision | Before | After | After, P10 to P90 |
| --- | --- | --- | --- |
| Nothing like it lately, against plenty | x1.12 | x1.89 | 1.11 to 3.09 |
| The same, small film | x1.07 | x1.62 | 1.08 to 3.23 |
| Campaign promises the film it is, against one it is not | x1.65 | x1.69 | 1.37 to 2.33 |
| A film people love (90) against a fair one (70) | x9.34 | x7.60 | 3.49 to 15.48 |
| $6M more after opening, loved film | x1.13 | x1.17 | 1.04 to 1.20 |
| $6M more after opening, disliked film | x1.01 | x1.02 | 1.01 to 1.04 |
| Sequel with one loved lead recast, against everybody back | x0.58 | x0.67 | 0.52 to 0.82 |
| Sequel with everybody recast, against everybody back | x0.36 | x0.48 | 0.38 to 0.67 |
| The same for characters nobody was attached to | x0.69 | x0.94 | 0.82 to 1.02 |
| Sequel after a long wait, against straight after | x1.07 | x1.17 | 1.04 to 1.33 |

How often things happen, in two worlds of four years, before and after (`npx tsx scripts/effects.ts years 4`):

| Event | Before | After |
| --- | --- | --- |
| Unknown actors who are well known two years on, skill 60 to 70 | 12% of 42 | 17% of 59 |
| The same, skill 70 to 80 | 36% of 28 | 43% of 28 |
| The same, skill 80 and over | 0 of 1 | 3 of 3 |
| The same, below 60 | 2% of 94 | 0 of 62 |
| Territories sold after opening | 4.5% of films | 5.4% |
| Cultural moments | 7% of films | 10% |
| Digital window sold after the run | 67% | 69% |
| Test screenings, creative disagreements | 23%, 11% of films | 23%, 11% |

Skill decides who breaks out, and most talented unknowns still do not within a few years. These are small samples.

## Player strategies

Normal start of $10M, six years, 12 seeds. Money in $M, medians unless it says otherwise. "Worth" is cash plus library, franchises and scripts, less debt. No studio closed or needed rescuing.

| Plan | Cash, before | After | P10 to P90, after | Worth, before | After | First film pays, before | After | First five pay, before | After | Lowest cash, P10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 9.0 | 44.8 | 19.6 to 71.6 | 11.7 | 84.4 | 83% | 67% | 100% | 100% | 4.3 |
| Feel-good romcoms | 23.8 | 95.2 | 16.8 to 395.0 | 32.2 | 122.5 | 50% | 92% | 83% | 100% | 4.4 |
| Diversified indie | 17.7 | 88.9 | 34.6 to 139.5 | 35.2 | 187.3 | 58% | 50% | 92% | 100% | 3.4 |
| Prestige dramas | 9.8 | 27.5 | 19.2 to 68.2 | 13.4 | 40.9 | 25% | 58% | 100% | 100% | 4.0 |
| Talent discovery | 33.5 | 61.5 | 13.9 to 120.9 | 44.8 | 84.2 | 33% | 67% | 83% | 100% | 4.3 |
| Franchise builder | 11.3 | 34.8 | 18.3 to 124.1 | 18.1 | 76.1 | 50% | 67% | 58% | 100% | 4.3 |
| Bigger mainstream | 5.3 | 32.0 | 1.4 to 127.6 | 6.6 | 48.2 | 33% | 42% | 50% | 58% | 0.9 |
| Self-releaser | 11.6 | 32.4 | 12.4 to 112.6 | 15.4 | 41.5 | 50% | 100% | 100% | 100% | 3.8 |

Bigger mainstream films remain the hard road: a few large bets from a small start, and the only plan that often spends nearly everything.

### Variety, and players who learn

| Plan | Films | Cash, P10 | P50 | P90 | Worth, P50 | Return on films | Films in profit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Same film every time | 38.0 | 15.4 | 29.9 | 106.5 | 40.0 | 100% | 68% |
| Same money, one genre | 40.0 | 40.5 | 108.6 | 277.3 | 138.3 | 240% | 64% |
| Same money, five genres | 32.0 | 10.0 | 36.2 | 144.5 | 51.0 | 133% | 66% |
| Learner, careful | 20.0 | 8.2 | 18.7 | 84.5 | 26.2 | 122% | 68% |
| Learner, ambitious | 19.0 | 6.5 | 26.8 | 116.9 | 71.2 | 123% | 78% |
| Learner, craft first | 12.0 | 5.5 | 15.5 | 77.4 | 19.2 | 132% | 67% |

The first three spend the same way and differ only in what they make. The fall in a repeater's results comes from audiences who have just seen the same evening out, not from a rule about studios. The learners pick genres from the research they can see and their own results. They do no better than the fixed plans, so reading the market well is useful but not a winning recipe by itself.

Two of the learners over 15 years:

| Plan, 15 years, 4 seeds | Cash, lowest | Median | Highest | Worth, median | Biggest budget, median |
| --- | --- | --- | --- | --- | --- |
| Learner, careful | 79.6 | 488.0 | 540.3 | 810.8 | 24.1 |
| Learner, ambitious | 281.3 | 4379.3 | 7152.0 | 7293.1 | 239.8 |

A studio that gets through its first years does very well: the ambitious learner ends 15 years making $240M films with billions in the bank. Late careers are easy.

| Difficulty, five years, 6 seeds | Median cash by plan, lowest to highest, $M | Plans that grew in at least half the worlds | First film pays | First five pay |
| --- | --- | --- | --- | --- |
| Easy, $15M | 16.0 (bigger mainstream) to 95.7 (feel-good romcoms) | 8 of 8 | 77% | 90% |
| Hard, $5M | 1.3 (self-releaser) to 31.6 (franchise builder) | 7 of 8 | 77% | 90% |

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

The research rules did not change. Advice about dates now starts from when a film can be ready.

## Departments

Prices and levels did not change. All six cost $2.9M a year at Basic, $8.6M at Established, $25.7M at Advanced, $76.9M at Elite and $231M at World-class. Nothing is paid before a team is hired.

## Against the brief

| Aim | Result |
| --- | --- |
| A healthier middle for small films | Met under $15M |
| Five to ten in a hundred films still fail badly | Met. P5 is below half the cost at every size but the largest, where it is 0.6 |
| One film in a hundred far beyond the rest | Met under $15M. Below 0.5 over $40M, by a tenth to a fifth |
| Excellent packages strongly protected | Partly. They lose 5.7% of the time, against 58% for an ordinary film. In 0.5 it was under 4% |
| A tenth of a point must not decide a film | Met: 8 to 9%. No smaller overall than in 0.5 |
| A real payoff for underserved audiences | Met. 1.6 to 1.9 times, from 1.1 |
| Different strategies viable | Met for seven of eight. Mainstream films from a small start are still a gamble |
| No reward for spam, no penalty for a specialty | Met. See the table above |
| Franchises that grow | Met. Series earn more, lose less often, and one lost actor costs less than it did |
| A living industry | Better. Small companies hold 6.5% of the market against 5.7%, still short of the 9% described |

## Still short

- **It may be too generous.** Automated plans end with two to six times the cash they did in 0.5, and no plan fails often except mainstream films. The brief asked for this direction, but nobody has played it for long yet. `interest` in `config/balance.ts` is the safe thing to lower.
- **The biggest films reach a little less far,** 14 times their cost at P99 against about 16. The biggest film in 256 years took $2.7 billion, against $3.4 billion.
- **Films from $15M to $40M are where they were.** They lose money 48% of the time. The middle of the market did not get the lift that small films did.
- **Drama and thrillers sell more than the reference share,** action less. Nothing pushes them back.
- **A few loved films still climb for months.** About two films every three years pass $500M from an opening under $5M, as in 0.5. That is rarer in life.
- **Self-releasing on Hard does not work.** That plan ended below its $5M in all six worlds. It stayed open, and the other seven plans can grow.
- **Late careers are easy.** See the 15-year learners above.
- **Rich starts are easy,** as they were in 0.5. They were not measured again.
- **Automated players are not people.** They never ask why a film failed.
