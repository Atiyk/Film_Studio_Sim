# Balance

What changed in the 0.4 economy, how it was measured, and what still falls short. Rules are explained in [SIMULATION.md](SIMULATION.md). Industry tables, test counts and speed are in [TESTING.md](TESTING.md). The story of 0.2 to 0.3 is in [SPRINT_2.md](SPRINT_2.md).

## What was wrong in 0.3

- Strong films costing $20M to $60M lost money about half the time.
- 11% of strong films flopped badly and only 8% broke out.
- Screens filled from 80% to 91% over the decades. A film people liked could not grow.
- About 6 rivals closed in ten years and 18 in thirty.

## What changed

| Change | Effect meant |
| --- | --- |
| Word of mouth counts for more when audiences rate a film highly, most of all when few had heard of it | More sleepers, fewer good films that vanish |
| A film whose seats are full can add screens much faster | Success is not capped by the opening booking |
| Idle screens go to films that are playing. Circuits book openings a little generously | Fewer sold-out rooms beside empty ones |
| Choosing a date counts what is really still playing, seasons abroad and events of the same size | Good films avoid weeks that would bury them |
| Forecasts learn from every opening | Rivals and distributors stop paying for openings that crowded weeks cannot give |
| Rivals change size after years of results, and are refinanced instead of closing | A lasting industry in which failure still costs |

No rule looks at a film's budget band, its genre's market share or who made it. Large event films keep the higher ceiling they had.

## How it was measured

- The whole industry without a player for 10, 20 and 30 years: 8, 4 and 4 worlds, on the same seeds as 0.3.
- Eight automated players, each with a fixed plan, for eight years on 32 worlds. Then 16 worlds each on Easy and Hard, and 8 worlds for six years from three richer starts.
- Automated players use the same commands as a person. They do not adapt, read the calendar badly and never ask why a film failed.

One warning. A changed number reshuffles every world, so the same seed does not hold the same films. The measurements were taken just before the review fixes listed in [SPRINT_3.md](SPRINT_3.md). Eight worlds of Normal careers were then run again on the final code, and all 64 gave identical results.

## Films by cost

Rival films that opened in theatres in the last four years of all 16 industry runs. "Cost" is production without marketing. Each cell is the median return on everything spent, and the share that lost money.

| Craft and cost | Films, 0.3 | 0.3 | Films, 0.4 | 0.4 |
| --- | --- | --- | --- | --- |
| Strong, $1M to $5M | 790 | 1%, 49% lost | 712 | 15%, 39% lost |
| Strong, $5M to $20M | 696 | -5%, 54% | 632 | 18%, 40% |
| **Strong, $20M to $60M** | 1,596 | **5%, 46%** | 1,603 | **24%, 38%** |
| Strong, $60M to $120M | 873 | 28%, 33% | 1,331 | 36%, 31% |
| Strong, over $120M | 623 | 46%, 19% | 1,138 | 53%, 19% |
| Exceptional, $20M to $60M | 111 | 58%, 14% | 98 | 153%, 8% |
| Exceptional, over $120M | 84 | 96%, 0% | 166 | 155%, 3% |
| Average, $20M to $60M | 552 | -30%, 71% | 579 | -38%, 70% |
| Average, over $120M | 133 | -7%, 56% | 213 | -3%, 52% |
| All, $1M to $5M | 1,438 | -10%, 60% | 1,333 | -4%, 53% |
| All, $20M to $60M | 2,260 | -2%, 51% | 2,281 | 10%, 45% |
| All, over $120M | 840 | 41%, 23% | 1,517 | 52%, 22% |

Median profit in dollars still rises with size: $11M for a strong film of $20M to $60M, $48M for one of $60M to $120M and $111M above that. Weak craft was not rescued. Average films lose as often as they did.

| How it opened | 0.3 | 0.4 |
| --- | --- | --- |
| Wide | 20%, 36% lost | 37%, 31% lost |
| Limited | -22%, 70% | -17%, 62% |
| Platform | 23%, 34% | 84%, 12% |

A platform release is reserved for small films critics liked, which is most of why it does so well.

## Theatres and digital

Screens in use fell from 80, 90 and 91% to 65, 66 and 66% over 10, 20 and 30 years, and no longer climb. About 40% of films still skip theatres. The game now records why. Two thirds were better paid by a digital service. For the other third no theatre plan was worth its advertising at any size. Most cost under $5M and have average craft or less.

## Player strategies

Normal start, eight years, 32 worlds. Money in $M. "Value" is cash plus the library, franchises and scripts, less debt. All 256 studios stayed open and none needed rescuing.

| Plan | Median cash, 0.3 | 0.4 | 10th to 90th percentile, 0.4 | Median value, 0.3 | 0.4 | Worth more than the $10M start, 0.3 | 0.4 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 12.9 | 28.0 | 10.5 to 116 | 25.7 | 42.9 | 72% | 97% |
| Feel-good romcoms | 11.3 | 17.6 | 3.4 to 68.7 | 23.7 | 29.8 | 69% | 84% |
| Diversified indie | 8.1 | 29.6 | 7.7 to 86.5 | 21.3 | 57.1 | 69% | 97% |
| Prestige dramas | 8.5 | 9.2 | 4.5 to 35.9 | 15.1 | 13.5 | 69% | 75% |
| Talent discovery | 7.1 | 29.2 | 3.1 to 60.8 | 13.6 | 47.4 | 69% | 81% |
| Franchise builder | 21.8 | 51.7 | 8.2 to 116 | 35.4 | 100.5 | 84% | 91% |
| Bigger mainstream | 3.3 | 5.9 | 0.9 to 44.5 | 5.9 | 11.0 | 31% | 50% |
| Self-releaser | 14.8 | 20.9 | 6.3 to 49.1 | 27.1 | 29.7 | 81% | 88% |

| Plan, 0.4 | Films | Average cost | Film profit, 0.3 | 0.4 | Return on films, 0.3 | 0.4 | Profitable films | Biggest film, worldwide | Critics |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 31 | 1.7 | 13.4 | 63.2 | 30% | 104% | 67% | 43 | 59 |
| Feel-good romcoms | 28 | 1.6 | 15.5 | 36.4 | 39% | 75% | 56% | 40 | 54 |
| Diversified indie | 37 | 1.9 | 9.5 | 63.3 | 27% | 97% | 55% | 51 | 57 |
| Prestige dramas | 15 | 1.8 | 4.9 | 17.6 | 14% | 66% | 63% | 33 | 66 |
| Talent discovery | 34 | 1.9 | 6.8 | 58.5 | 14% | 89% | 53% | 59 | 61 |
| Franchise builder | 28 | 2.6 | 26.3 | 95.2 | 46% | 117% | 59% | 92 | 55 |
| Bigger mainstream | 17 | 2.3 | -2.7 | 13.9 | -10% | 34% | 44% | 44 | 49 |
| Self-releaser | 28 | 2.3 | 20.9 | 48.6 | 33% | 68% | 70% | 25 | 56 |

Film profit is much larger than the growth in cash because these players now pay for departments, which they had no use for in 0.3.

### How much was the players and how much the economy

The automated players had one flaw: short of cash, they stopped making films and kept paying their teams. It was fixed late. The same eight worlds were run on the new economy with the old players and again with the repaired ones.

| Plan, 8 worlds | Return on films, old players | Repaired | Films made, old | Repaired | Median cash, old | Repaired |
| --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 83% | 98% | 26 | 30 | 12.3 | 25.9 |
| Feel-good romcoms | 74% | 72% | 20 | 28 | 8.4 | 13.4 |
| Diversified indie | 33% | 90% | 12 | 35 | 2.4 | 29.3 |
| Prestige dramas | 80% | 66% | 16 | 15 | 6.1 | 9.6 |
| Talent discovery | 76% | 88% | 25 | 34 | 14.6 | 35.5 |
| Franchise builder | 59% | 88% | 17 | 28 | 7.3 | 42.4 |
| Bigger mainstream | 16% | 46% | 12 | 19 | 2.0 | 10.7 |
| Self-releaser | 57% | 74% | 26 | 28 | 12.7 | 21.2 |

So the return on a film rose mostly with the economy, and the growth in cash came mostly from the repair. Some smaller economy changes landed between the two runs, so the split is approximate.

### Easy and Hard

Eight years, 16 worlds each. Easy starts with $15M and Hard with $5M. All 256 studios stayed open and none needed rescuing.

| Plan | Easy: median cash, 0.3 | 0.4 | Return on films, 0.3 | 0.4 | Hard: median cash, 0.3 | 0.4 | Return on films, 0.3 | 0.4 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 26.5 | 58.5 | 44% | 128% | 6.7 | 12.9 | 44% | 71% |
| Feel-good romcoms | 21.8 | 13.2 | 46% | 58% | 3.0 | 4.2 | -8% | 42% |
| Diversified indie | 41.5 | 45.6 | 62% | 107% | 3.5 | 1.6 | 2% | -3% |
| Prestige dramas | 11.9 | 12.8 | 8% | 64% | 6.3 | 7.9 | 32% | 58% |
| Talent discovery | 15.1 | 26.1 | 24% | 86% | 5.9 | 1.9 | 22% | 7% |
| Franchise builder | 32.9 | 50.9 | 42% | 120% | 4.6 | 15.3 | 24% | 97% |
| Bigger mainstream | 6.8 | 14.1 | 0% | 43% | 2.0 | 1.4 | -36% | -6% |
| Self-releaser | 21.2 | 37.8 | 20% | 72% | 5.3 | 1.0 | 18% | -2% |

Hard pulled apart. Horror, prestige and franchises do better than in 0.3. Diversified, talent discovery, mainstream and self-release mostly end below their $5M. In four worlds followed year by year, the ones that stalled had opened a team in the first year and paid it $1.7M to $2.8M in all, up to half of the starting cash, while releasing five films or fewer. They stay open but stuck. To test that, the same 16 worlds were run with a plan that waits for two finished films before opening a Development team:

| Plan on Hard | Median cash, team at once | Team after two films |
| --- | --- | --- |
| Low-budget horror | 12.9 | 14.2 |
| Feel-good romcoms | 4.2 | 10.1 |
| Diversified indie | 1.6 | 2.9 |
| Prestige dramas | 7.9 | 9.1 |
| Talent discovery | 1.9 | 6.0 |
| Franchise builder | 15.3 | 9.6 |
| Bigger mainstream | 1.4 | 1.6 |
| Self-releaser | 1.0 | 2.1 |

So hiring early is part of it: five plans then end above their start and three do not. On Hard, make films first and hire later. The other tables keep the original plan.
 On Easy, romcoms ended with less cash although their films returned more, because they paid for teams.

### Bigger starts

Six years, 8 worlds each. Cash and value in $M.

| Plan | Established: cash / value, 0.3 | 0.4 | Mini-major, 0.3 | 0.4 | Major, 0.3 | 0.4 |
| --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 48 / 90 | 124 / 183 | 294 / 504 | 506 / 792 | 1,243 / 1,868 | 2,169 / 3,425 |
| Feel-good romcoms | 41 / 61 | 68 / 107 | 279 / 376 | 543 / 798 | 846 / 1,097 | 1,714 / 2,248 |
| Diversified indie | 85 / 159 | 58 / 127 | 600 / 986 | 672 / 1,161 | 1,949 / 2,749 | 3,003 / 4,440 |
| Prestige dramas | 38 / 52 | 26 / 43 | 182 / 278 | 361 / 529 | 622 / 870 | 1,387 / 1,962 |
| Talent discovery | 39 / 52 | 45 / 70 | 164 / 252 | 412 / 585 | 584 / 801 | 1,350 / 1,954 |
| Franchise builder | 58 / 84 | 186 / 356 | 453 / 903 | 501 / 908 | 1,161 / 1,997 | 2,203 / 4,166 |
| Bigger mainstream | 49 / 101 | 73 / 140 | 210 / 339 | 283 / 502 | 626 / 1,106 | 819 / 1,409 |
| Self-releaser | 60 / 89 | 47 / 68 | 401 / 554 | 849 / 1,095 | 1,832 / 2,305 | 4,017 / 4,978 |

Major studios gain most, and return 49 to 160% on films. A large studio run by a fixed plan is now hard to lose with. Eight worlds show direction, not exact ranking.

## Market research

How often each level gives the same word as the market, over six careers of three years, counting the weeks when a survey has gone old: `npx tsx scripts/research.ts 6 3`.

| Marketing | New survey every | Demand for a genre | Trend | Opportunity | Demand for a pair | Opportunity for a pair | Calls a good pair bad, or the reverse |
| --- | --- | --- | --- | --- | --- | --- | --- |
| None | 26 weeks | 47% | 33% | 39% | not read | not read | not read |
| Basic | 13 weeks | 55% | 62% | 58% | 53% | 59% | 0.5% |
| Established | 8 weeks | 78% | 71% | 81% | 64% | 68% | 0.2% |
| Advanced | 4 weeks | 81% | 78% | 87% | 83% | 85% | 0% |
| Elite | 2 weeks | 89% | 85% | 93% | 93% | 93% | 0% |
| World-class | always | 100% | 100% | 100% | 100% | 100% | 0% |

With three words to choose from, guessing would be right about a third of the time. Mistakes are nearly always one step out. A test compares the top level with the market itself.

## Departments

| Level | Cost of all six, a year | What it takes to carry it |
| --- | --- | --- |
| Basic | $2.9M | One team makes sense for a studio with a few films out |
| Established | $8.6M | A steady small studio |
| Advanced | $25.7M | Several films a year. The first level at which a studio releases its own films |
| Elite | $76.9M | A mini-major |
| World-class | $231M | A major |

A new studio has $10M, so even Basic teams in everything would eat it in under four years. In nine automated careers on Normal, players opened two or three teams, mostly at Basic to Advanced, and spent $6M to $24M on them over eight years. One very successful franchise studio went to Elite and spent $74M. None could have carried a World-class team. The figures by level are in [SIMULATION.md](SIMULATION.md).

## Against the brief

| Aim | Result |
| --- | --- |
| Strong middle-budget films lose money less than half the time | Met. 38%, from 46% on the same seeds |
| Strong films rarely flop badly | Better, not met. 8 to 9%, from 11%, against 3% |
| Strong films break out more | Mostly. 17 to 22%, from 8%, against 25% |
| Big films keep the largest upside, small ones the best return for the money | Partly. Big films keep it. Exceptional small films return most, but most films under $5M still lose money |
| Rivals last, and failure still counts | Met. None closed in 16 runs, and weak companies shrink |
| Screens no longer crowd out good films | Met |
| Several viable plans | Met on Normal, where every plan is worth more than it started with in a median world. Not on Hard, where four of eight stall |
| Market shares start where they were described and then move | Met at the start, within about three points |

## Still short

- **The game is easier than 0.3.** Seven of eight plans now grow in at least three worlds out of four. That follows from good films doing better. If it proves too kind in play, starting cash and interest are the safe things to change.
- **Hard has fewer ways to win.** Four of eight plans run short of money for new films, partly from hiring too early. **Big studios have it easy** at the other end.
- **Good films still flop.** About one strong film in twelve does very badly.
- **Small companies lose ground.** Those outside the top eight fall from 9% of the market to 4.5% after ten years and 2.7% after thirty. That is better than 3.5% and 1.4% in 0.3, but still a slow fade.
- **Two companies gain.** Atlas ends four to six points above its described share, and Crownlight releases about 20 films a year, more than its described 13 to 19.
- **Action stays under its published share,** at 27 to 29% against 35%.
- **Forecasts start too high.** The model's raw forecast allows too little for crowded weeks. Learning corrects it, to about 0.65 of the raw figure after ten years and 0.56 after thirty, close to its limit of 0.55. Readings on screen include the correction. A better raw forecast would be cleaner.
- **Automated players are not people.**
