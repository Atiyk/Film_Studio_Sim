# Balance

What changed in the 0.5 economy, how it was measured, and what still falls short. Rules are explained in [SIMULATION.md](SIMULATION.md). Industry tables, test counts and speed are in [TESTING.md](TESTING.md). The story of 0.3 to 0.4 is in [SPRINT_3.md](SPRINT_3.md).

## In short

- **The best films go much further than before.** One small film in a hundred now earns 45 to 60 times its production cost, up from about 40. The biggest of 256 simulated years was a small drama at 553 times.
- **The worst do worse.** More than half of all films under $15M lose money, and films that lose over $100M come about 1.3 times a year, up from 0.7.
- **Skill decides which side you are on.** Average work loses money about three times in four at most sizes. Exceptional work loses money 2 to 6% of the time.
- **Many hits are not visible on opening weekend.** Among limited releases that earned at least 12 times their production cost, 72% opened no better than expected.

## How it was measured

- **Industry with no player:** 32 worlds of 8 years, and 4 worlds each of 20 and 30 years, on the same seeds before (0.4) and after (0.5). 40,000 theatrical films on each side.
- **Eight automated players** for six years on Normal, Easy and Hard, and from three richer starts.
- **Paired films:** the same film in the same world, with one thing changed (`scripts/effects.ts`).
- Seeds 1 to 8 and 101 to 104 were used while tuning. Seeds 105 to 124, 201 to 204 and 301 to 308 were not looked at until the rules were frozen, apart from one earlier pass over the full list.

A changed number reshuffles every world, so the same seed does not hold the same films. Compare the tables, not single films.

"Cost" below is production without marketing. "Loses" counts everything: production, marketing, fees and what theatres keep. Films that went straight to digital are left out.

## How far films go, by production budget

Worldwide gross as a multiple of production cost.

| Budget | | P1 | P5 | P10 | P50 | P90 | P95 | P99 | Most | Loses |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | before | 0.3 | 0.7 | 1.0 | 3.6 | 13.4 | 19.9 | 41.7 | 158 | 48% |
| | **after** | 0.2 | 0.4 | 0.6 | 2.6 | 12.8 | 20.9 | **60.3** | **553** | 58% |
| $5M to $15M | before | 0.2 | 0.4 | 0.6 | 2.6 | 11.0 | 17.6 | 37.1 | 125 | 49% |
| | **after** | 0.1 | 0.3 | 0.5 | 2.4 | 12.1 | 18.6 | **44.9** | **156** | 53% |
| $15M to $40M | before | 0.1 | 0.4 | 0.6 | 2.6 | 11.0 | 15.1 | 24.8 | 54 | 44% |
| | **after** | 0.1 | 0.2 | 0.4 | 2.2 | 11.0 | 16.4 | **33.1** | **108** | 50% |
| $40M to $100M | before | 0.1 | 0.3 | 0.6 | 3.2 | 8.8 | 11.3 | 18.6 | 44 | 41% |
| | **after** | 0.1 | 0.4 | 0.7 | 3.5 | 12.2 | 17.6 | **28.9** | **59** | 35% |
| Over $100M | before | 0.3 | 0.8 | 1.3 | 3.5 | 7.5 | 9.6 | 13.4 | 23 | 28% |
| | **after** | 0.2 | 0.6 | 1.0 | 3.2 | 8.8 | 11.1 | **15.5** | 23 | 28% |

The films at P99 under $40M earn 15 to 23 times the median one, where before they earned 10 to 14 times. Small films paid for their longer reach: the median one now earns less than it did.

## The same, by how well the film was made

After. "Execution" is craft: average is 52 to 65, strong 66 to 76, exceptional 77 and up.

| Budget | Execution | P1 | P5 | P10 | P50 | P90 | P95 | P99 | Loses | Lost before |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | Average | 0.1 | 0.3 | 0.5 | 2.0 | 8.0 | 11.6 | 23.6 | 73% | |
| | Strong | 0.3 | 0.6 | 0.9 | 3.7 | 18.7 | 30.2 | 86.9 | 40% | 30% |
| | Exceptional | 0.9 | 1.7 | 3.1 | 23.8 | 143 | 251 | 553 | 2% | 2% |
| $5M to $15M | Average | 0.1 | 0.2 | 0.3 | 1.5 | 6.1 | 8.9 | 17.7 | 73% | |
| | Strong | 0.1 | 0.4 | 0.7 | 3.5 | 15.7 | 23.2 | 56.8 | 39% | 30% |
| | Exceptional | 1.1 | 2.2 | 2.8 | 11.3 | 37.9 | 49.8 | 118 | 6% | 3% |
| $15M to $40M | Average | 0.1 | 0.1 | 0.2 | 1.2 | 4.5 | 6.9 | 15.5 | 76% | |
| | Strong | 0.2 | 0.4 | 0.6 | 2.9 | 11.6 | 16.5 | 32.1 | 39% | 33% |
| | Exceptional | 1.0 | 2.8 | 3.5 | 12.1 | 32.5 | 43.0 | 61.5 | 3% | 3% |
| $40M to $100M | Average | 0.0 | 0.1 | 0.2 | 1.4 | 4.5 | 5.6 | 9.1 | 73% | |
| | Strong | 0.1 | 0.5 | 0.9 | 3.7 | 10.5 | 14.9 | 23.2 | 32% | 28% |
| | Exceptional | 1.2 | 2.5 | 3.2 | 9.7 | 25.5 | 30.5 | 41.0 | 3% | 4% |
| Over $100M | Average | 0.1 | 0.2 | 0.4 | 1.8 | 4.4 | 6.3 | 13.8 | 61% | |
| | Strong | 0.2 | 0.7 | 1.1 | 3.1 | 7.4 | 9.3 | 13.7 | 27% | 21% |
| | Exceptional | 1.3 | 2.1 | 2.8 | 6.6 | 13.4 | 15.3 | 18.9 | 3% | 1% |

Better work moves the whole range up, and most of all the bottom. Its top is just as uncertain as before. Exceptional films under $15M are rare, about one every two years in the whole industry, so read those two rows as direction.

## By kind of film

| Kind | Films, before / after | P50 | P95 | P99 | Most | Earn 10 times their cost |
| --- | --- | --- | --- | --- | --- | --- |
| Horror under $10M | 2,177 / 2,225 | 4.8 / 3.4 | 24.7 / 24.8 | 42.4 / 58.0 | 158 / 390 | 22.5% / 17.8% |
| Romantic comedy under $40M | 788 / 822 | 2.9 / 2.4 | 17.4 / 18.2 | 33.7 / 51.8 | 57 / 91 | 13.2% / 11.7% |
| Drama under $20M | 2,749 / 3,203 | 2.7 / 2.2 | 15.1 / 16.8 | 31.6 / 56.8 | 102 / 553 | 11.2% / 10.6% |
| Comedy, thriller or horror, $15M to $60M | 6,584 / 7,624 | 2.5 / 2.3 | 14.5 / 16.3 | 23.5 / 32.4 | 54 / 108 | 10.7% / 11.5% |
| Action or science fiction over $100M | 2,809 / 2,473 | 3.7 / 3.0 | 9.1 / 9.7 | 12.4 / 14.4 | 19 / 22 | 3.4% / 4.4% |

Series films, after: median 3.6, P95 10.9, P99 18.7, most 49. They rarely fail badly (P10 is 1.7, against 0.7 for original films over $40M), and originals keep the longer reach. So a franchise is the surer bet and an original the bigger surprise.

## Hits that take time

Films that earned at least 12 times their production cost, after:

| Release | Films | Opened no better than about expected | First week under 15% of the total | Best week was not the first |
| --- | --- | --- | --- | --- |
| Wide | 1,684 | 59% | 39% | 2% |
| Limited | 1,116 | 72% | 83% | 23% |
| Platform | 911 | 38% | 100% | 64% |

23% of films now play for 20 weeks or more, up from 13%. Of the small films that passed $100M, 31% had their best week in the fifth week or later.

### Runs worth reading

Picked by rule from two worlds of five years: `npx tsx scripts/stories.ts 5 stories` and `run-3`. Worldwide gross by week, in millions. They were printed just before the last fix to circuits, so the same command now shows other films.

- **A sleeper.** *One Note at Midnight*, a $1.8M drama critics disliked (47%) and audiences loved (8.3): 10, 11, 8, 6, 6, 5, 6, 6, 10, 15, **22**, 16, 9 and on for 34 weeks. $172M.
- **A slow giant.** *Survived by No One*, a $2.8M thriller: opened to $53M, fell to $17M, was back at $36M in week 16. $631M over 32 weeks.
- **A record.** *Legend of the Guide: Second Fire*, a $161M sequel: $445M in its first week, still $238M in week 7. $2.96B.
- **A flop.** *Day of the Water Ration*, a $157M science fiction film audiences rated 6.6: 63, 28, 13, 8, 2, 1. $114M, and off nearly every screen by week 5.
- **A collapse.** *Return to Mercy Ridge*, a $107M action sequel rated 4.4: 134, 62, 12, 4, 1. A big opening could not save it.

## What one decision is worth

The same film twice, 24 pairs each.

| Decision | Median effect on worldwide gross | P10 to P90 |
| --- | --- | --- |
| Nothing like it lately, against plenty of it | x1.12 | 0.80 to 1.53 |
| The same, for a small film | x1.07 | 0.72 to 1.82 |
| A campaign that promises the film it is, against one that does not | x1.65 | 1.52 to 2.16 |
| A film people love (90) against a fair one (70) | x9.3 | 5.5 to 13.9 |
| $6M more after opening, on a film people love | x1.13 | 1.00 to 1.28 |
| $6M more after opening, on one they do not | x1.01 | 1.01 to 1.02 |
| A sequel with one loved lead recast | x0.58 | 0.47 to 0.69 |
| A sequel with everybody recast | x0.36 | 0.27 to 0.41 |

The audience's opinion is worth far more than anything else, because it repeats every week. The gap in the market is smaller and noisy: it helps in about two films of three.

How often things happen, in two worlds of four years:

| Event | Result |
| --- | --- |
| Test screenings | 23 to 24% of films. A recut usually helps (median +0.8 to 1.1 craft) and makes it worse in 22 to 31% of cases. A reshoot +1.1 to 1.3, worse in 20 to 23% |
| Creative disagreements | 10 to 11% of films |
| Cultural moments | 8 to 9% of films played, spread over five kinds |
| Straight to digital | 31 to 34% of films. 71% of those had a workable theatre plan and chose digital |
| Territories sold after opening | About 4% of films |
| Digital window sold after the run | 62 to 65% |
| Unknown actors who become well known, two years on, by skill | Below 60: 1 of 164. 60 to 70: 9 of 102. 70 to 80: 14 of 41. 80 and over: 5 of 6 |
| The week after a Best Picture nomination or win | x1.04 to 1.13 on the week before, where most films would be falling |

## Creative directions

Change in craft and in crowd appeal, median, on a 100-point scale.

| Direction | Craft | Crowd appeal |
| --- | --- | --- |
| Balanced | 0 | 0 |
| Commercial | -0.8 | +2.4 |
| Artistic | +0.9 | -2.2 |
| Character | +0.4 | 0, or -1.2 with a weak cast |
| Spectacle | +0.2 | -0.7, or +2.1 with the money for it |
| Filmmaker | +0.6 | 0, and wider swings |

None is best everywhere.

## Player strategies

Normal start, six years. Money in $M, medians. "Value" is cash plus library, franchises and scripts, less debt. The before column has 4 worlds and the after column 8, so these show direction, not ranking. No studio closed or needed rescuing in any run.

| Plan | Cash, before | After | Lowest to highest, after | Value, before | After | Return on films, before | After | Biggest film, median | Biggest of all |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 11.9 | 19.5 | 10.7 to 86 | 17.9 | 29.3 | 72% | 96% | 58 | 161 |
| Feel-good romcoms | 26.8 | 84.1 | 4.6 to 299 | 36.1 | 107.7 | 112% | 142% | 153 | 802 |
| Diversified indie | 25.0 | 21.8 | 0.8 to 92 | 65.5 | 33.7 | 112% | 94% | 36 | 199 |
| Prestige dramas | 5.7 | 34.0 | 4.9 to 109 | 8.8 | 41.1 | 36% | 192% | 124 | 244 |
| Talent discovery | 14.3 | 36.2 | 6.7 to 265 | 23.2 | 47.1 | 71% | 150% | 71 | 259 |
| Franchise builder | 44.5 | 23.6 | 5.0 to 63 | 66.9 | 33.8 | 169% | 84% | 80 | 204 |
| Bigger mainstream | 4.3 | 5.0 | 1.2 to 19 | 6.8 | 4.5 | 26% | 18% | 45 | 96 |
| Self-releaser | 27.9 | 12.1 | 8.5 to 38 | 42.5 | 14.2 | 103% | 62% | 17 | 53 |

The distance between a good career and a poor one is wider than before, which is what a longer tail does. Plans that make films people love gained most.

| Difficulty and start | Worlds | Median cash by plan, lowest to highest | Plans worth more than they started with in most worlds |
| --- | --- | --- | --- |
| Easy, $15M | 4 | 2.8 to 50.4 | 4 of 8, two more in half |
| Normal, $10M | 8 | 5.0 to 84.1 | 7 of 8 |
| Hard, $5M | 4 | 2.7 to 13.1 | 5 of 8, two more in half |
| Established, six years | 2 | 36 to 483 | 7 of 8, the last in half |
| Mini-major | 2 | 389 to 1,792 | all |
| Major | 2 | 475 to 4,673 | 7 of 8, the last in half |

Hard is no longer the wall it was in 0.4. Romantic comedies are the plan that stalls there.

## Market research

How often each Marketing level gives the word the market would give, and how often it is one step out, over twelve careers of three years, counting weeks when a survey has gone old. Five words, so a guess would be right about a fifth of the time.

| Marketing | A genre | A theme | A genre and theme | A genre by region |
| --- | --- | --- | --- | --- |
| None | 43%, 49% next to it | not studied | not studied | not studied |
| Basic | 50%, 49% | 51%, 45% | not studied | not studied |
| Established | 59%, 41% | 64%, 36% | not studied | 60%, 39% |
| Advanced | 83%, 17% | 77%, 23% | 81%, 19% | 73%, 27% |
| Elite | 95%, 5% | 89%, 11% | 91%, 9% | 88%, 12% |
| World-class | 100% | 100% | 100% | 100% |

Each level is more accurate than the one below. From Established up, no more than about 1% of readings are further than one step out. With no department 8% are.

## Departments

Prices did not change. All six cost $2.9M a year at Basic, $8.6M at Established, $25.7M at Advanced, $76.9M at Elite and $231M at World-class. Nothing is paid before a team is hired.

## Against the brief

| Aim | Result |
| --- | --- |
| Exceptional results several times greater than ordinary successes, at every size | Met under $100M, where P99 rose by a fifth to just over a half. Over $100M it rose from 13.4 to 15.5 and the single best film did not move: such films already fill the screens there are |
| A real left tail | Met. More losses, and nearly twice as many losses over $100M |
| Skill cuts the risk of disaster without fixing the size of a success | Met. Losses fall from about 73% to 38% to 3% with craft, while P99 is 5 to 23 times the median |
| No unexplained roll on the final gross | Met. A test adds up the weeks and finds the total |
| Hits discovered after opening | Met. Most big limited hits opened no better than expected |
| Every kind of film can break out | Met. Musicals and originals most often, very large films least |
| Screens, seats and tickets stay physical | Met. Checked weekly in every long run |

## Still short

- **Small films lose money more often than before,** 58% under $5M against 48%. The long tail pays for it on average, but a careful small studio will see more quiet failures. Raising what small films earn at home is the safe change if this proves harsh.
- **Strong films lose more often too,** 27 to 40% against 21 to 33%. Good reviews and a well-run production are not enough without a crowd.
- **Theatres are busier,** 82 to 85% full of bookings against about 65%, because loved films stay. It is stable over 30 years, but more films meet a crowded week.
- **Billion-dollar films are common,** about six a year against three. Published records had nine in 2019 and fewer in most years.
- **Rich starts are easy.** From a mini-major or major start nearly every plan makes money, and most make a great deal.
- **Small companies hold on, no more.** Those outside the top eight hold 5 to 6% of the market against the 9% described, but they no longer fade over thirty years.
- **Crownlight and Atlas** stay close to their described share in the average world, and one world in 32 can be up to seven points away.
- **Automated players are not people.** They follow one recipe and never ask why a film failed.
