# Balance

What changed in the 0.3 economy, how it was measured, and what still falls short. Rules are explained in [SIMULATION.md](SIMULATION.md). Test counts, industry tables and speed are in [TESTING.md](TESTING.md).

## What was wrong

In 0.2 the best plan was to make very cheap horror and sell it before anyone saw it. Guarantees and home income paid for films that failed, so quality hardly mattered at the bottom. Other plans ended near zero after eight years. In long games the median film lost money.

## How it was measured

- Eight automated players, each with a fixed plan, for eight years on 32 worlds with the same seeds. They use the same commands as a person, so every refusal applies to them too. They do not adapt.
- The whole industry without a player for 10, 20 and 30 years.
- Both on the old code and the new code.

Three things make the before and after comparison imperfect. The old game started with $5M and the new Normal start is $10M. The old bots spent badly (they bet too much on one film and rarely improved a weak script) and were repaired first. And a changed number reshuffles every world, so the same seed does not mean the same films.

## Player strategies

Normal start, eight years, 32 worlds. Money in $M. "Studio value" is cash plus the library, franchises and films in progress, less debt. All 256 studios stayed open and none needed rescuing.

| Plan | Before: median cash | Before: 10th to 90th percentile | Before: ended above $5M start | After: median cash | After: 10th to 90th percentile | After: median studio value | After: worth more than the $10M start |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 71.5 | -0.1 to 225 | 26 of 32 | 12.9 | 4.8 to 50.0 | 25.6 | 23 of 32 |
| Feel-good romcoms | 13.3 | -0.1 to 167 | 20 of 32 | 10.8 | 2.9 to 33.5 | 22.8 | 22 of 32 |
| Diversified indie | -0.5 | -2.3 to 154 | 12 of 32 | 7.9 | 3.2 to 67.7 | 21.0 | 22 of 32 |
| Prestige dramas | -0.1 | -1.3 to 2.3 | 1 of 32 | 8.5 | 3.6 to 22.9 | 14.3 | 22 of 32 |
| Talent discovery | 0.0 | -2.0 to 32.7 | 11 of 32 | 7.0 | 3.5 to 33.4 | 13.5 | 22 of 32 |
| Franchise builder | 57.5 | -1.5 to 260 | 20 of 32 | 20.1 | 3.9 to 86.3 | 34.5 | 27 of 32 |
| Bigger mainstream | -1.1 | -1.9 to 0.9 | 0 of 32 | 3.2 | 1.6 to 65.3 | 5.8 | 10 of 32 |
| Self-releaser | 0.4 | -0.4 to 19.3 | 10 of 32 | 13.0 | 4.0 to 46.1 | 25.4 | 26 of 32 |

| Plan, after | Films | Average cost | Film profit, eight years | Return on films | Profitable films | Biggest film, worldwide | Critics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 29 | 1.6 | 12.4 | 28% | 38% | 33 | 58 |
| Feel-good romcoms | 28 | 1.5 | 14.1 | 38% | 34% | 32 | 52 |
| Diversified indie | 32 | 1.4 | 8.8 | 26% | 38% | 22 | 57 |
| Prestige dramas | 16 | 1.9 | 4.8 | 14% | 47% | 26 | 67 |
| Talent discovery | 30 | 1.6 | 6.6 | 14% | 34% | 30 | 61 |
| Franchise builder | 27 | 2.1 | 26.2 | 45% | 42% | 41 | 55 |
| Bigger mainstream | 14 | 1.8 | -2.9 | -10% | 31% | 17 | 50 |
| Self-releaser | 27 | 2.2 | 20.6 | 30% | 41% | 22 | 58 |

Franchise building is now the strongest plan and horror is one of several good ones instead of the only one. Seven of the eight plans make money in a median world. Star-led mainstream films are a gamble for a small studio: most worlds end below the start, and the best tenth do as well as most other plans. The plans are not meant to tie. A game has better and worse ways to play, and several should work.

Medians are lower than the old horror figure on purpose. That figure came from being paid for films nobody saw.

### Starting bigger

Six years, eight worlds each. Cash / studio value, and return on films. The starting cash is 40, 180 and 600 $M.

| Plan | Established | Return | Mini-major | Return | Major | Return |
| --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 48.3 / 89.8 | 42% | 294 / 504 | 66% | 1,243 / 1,868 | 68% |
| Feel-good romcoms | 41.2 / 61.2 | 46% | 279 / 376 | 52% | 846 / 1,097 | 36% |
| Diversified indie | 85.2 / 159 | 80% | 600 / 986 | 106% | 1,949 / 2,749 | 111% |
| Prestige dramas | 38.2 / 52.4 | 32% | 182 / 278 | 42% | 622 / 870 | 26% |
| Talent discovery | 38.5 / 52.2 | 28% | 164 / 252 | 22% | 584 / 801 | 23% |
| Franchise builder | 57.9 / 84.4 | 40% | 453 / 903 | 78% | 1,161 / 1,997 | 64% |
| Bigger mainstream | 49.2 / 101 | 46% | 210 / 339 | 28% | 626 / 1,106 | 31% |
| Self-releaser | 59.8 / 88.6 | 40% | 401 / 554 | 62% | 1,832 / 2,305 | 70% |

Mainstream films pay once a studio can afford several of them, and franchises pay at every size. Diversified slates do best with real money behind them. Eight worlds show direction, not exact ranking.

The Easy and Hard starts were not simulated again after the last change. Difficulty only changes cash, credit, interest and investor terms.

## Big films and franchises

Good expensive films used to lose money too often in later decades. A film that puts more than about $30M on screen is now an event. How much people want it, how long they talk about it and how well it holds all depend more on its craft, in both directions, and bad luck hurts a good one less. The rule is the same for rivals, who also return to their own hits more often.

Rival films from year 9 on, four worlds over 20 years:

| Films | Median return, before | After | Lost money, before | After |
| --- | --- | --- | --- | --- |
| Strong, over $120M | 18% | 35% | 36% | 26% |
| Exceptional, over $120M | 55% | 86% | 15% | 9% |
| Strong franchise films, over $60M | 69% | 83% | 9% | 4% |
| Strong films outside a franchise, over $60M | 9% | 21% | not kept | not kept |

"Before" here is this branch without the event rule, not 0.2.

Events take audiences from smaller films in the same weeks. That costs a small studio money when it opens beside one, so the calendar matters.

## The long run

A 30-year run also showed studios with full bank accounts adding films until 95% of screens were booked, 59% of films lost money and the median film lost 13%. Studios now judge themselves on what their last two years of films returned, not on all their income. The median film now earns 1%, 1% and 3% over 10, 20 and 30 years, against 4%, -11% and -7% in 0.2, and craft levels off instead of rising each year.

## Against the brief

| Aim | Result |
| --- | --- |
| Several viable plans, horror not dominant | Met. Franchise, horror, self-released, romcom, prestige, diversified and newcomer plans all grow in a median world |
| No plan goes bankrupt by default | Met. No closures or rescues in these runs |
| Quality decides, not cheapness | Mostly. Return rises with craft at every size, but strong mid-budget films still lose money too often |
| Good big films and franchises pay | Met, for the player and rivals |
| Stable for 10, 20 and 30 years | Prices, quality and returns are stable. The number of companies is not |
| Company and genre shares near the published figures | Partly. Crownlight and Meridian are within three points. Atlas runs high and small companies low. Action is under its share by five to ten points |

## Still short

- **Small companies fade.** About 6 studios close in ten years and 18 in thirty, against 1 and 5 in 0.2. New ones open, but about 17 are active instead of 24, and companies outside the top eight fall from 7% of the market to between 1% and 4%. Atlas gains most of it.
- **Good films fail more than the brief asked.** 11% of strong films flop badly against a target of 3%, and 8% break out against 25%.
- **The middle is hard.** Strong films costing $20M to $60M lose money a little more than half the time. They are too expensive for a small release and too small to be events.
- **Screens fill up.** Average use reaches 80% over ten years and 90% over thirty, and about 40% of films go straight to digital.
- **Bots are not people.** They follow a recipe, never read the calendar well and never change their minds.
