# Balance

What 0.17 changed comes first, then 0.16, 0.14, 0.13, 0.12 and 0.11. The 0.10 and 0.9 tables below still describe what audiences do.

# 0.17 beside 0.16

The version before is commit `afd0d77`. What changed by design: what a studio has earned with its films opens doors for that kind of film, what a part asks follows from the part, how campaign money is divided decides who comes, distributors are good at different things, rivals follow habits, and poor work costs more on Hard and less on Easy. Ticket prices, production costs, fees and the size of audiences are as they were.

**In short.** The industry is the same size and as profitable as before. Small studios still grow and none closed. Climbing to the largest films now takes much longer, because that has to be earned film by film. No way of dividing a campaign is best for every film any more.

## The same campaign money, divided differently

`npx tsx scripts/campaigns.ts 3`, the same films with the same luck. Gross against a balanced split.

| | Wide | Its own crowd | Critics and awards | Abroad | Word of mouth |
| --- | --- | --- | --- | --- | --- |
| Small horror | 0.96 | **1.09** | 0.98 | 0.95 | 0.95 |
| Romantic comedy | 0.96 | 1.11 | **1.12** | 0.94 | 1.04 |
| Film with a star | 0.97 | 1.11 | **1.16** | 0.96 | 1.08 |
| Small prestige drama | 0.91 | **1.23** | **1.23** | 0.96 | 1.08 |
| Family musical | **1.00** | 0.95 | 0.90 | 0.96 | 0.96 |
| Event film | 0.98 | 1.01 | **1.03** | 1.01 | 0.99 |
| Comedy people did not like | 0.99 | **1.06** | 0.92 | 0.95 | 0.88 |
| Event film people did not like | 0.99 | 1.00 | 1.02 | 1.01 | 0.94 |

In 0.16 critics and word of mouth were the best use of money for every good film, horror included. Now horror belongs to its own crowd, a drama to its crowd and the critics, a family film to everybody at once, and holding money back for word of mouth costs a film people do not like. On an event film the differences are within the noise. **Money spent abroad is never the best choice for these films.** They open at home first, and it is only worth choosing for a film that has its audience elsewhere.

A promise that is not true of the film brings 0.54 to 0.69 of what a true one brings, and the score people give it falls with it: a horror film sold as a comedy drops from 6.9 to 5.7.

## Poor work and sound work on each difficulty

`npx tsx scripts/difficulty.ts 12`, 12 films in each box.

| | Work: Easy, Normal, Hard | Audience score | Gross against Normal: Easy, Hard |
| --- | --- | --- | --- |
| Weak film | 37.6, 34.5, 30.1 | 4.05, 3.52, 3.03 | 1.01, 0.99 |
| Middling | 55.2, 54.9, 54.5 | 5.62, 5.35, 5.11 | 1.03, 1.02 |
| Sound | 65.6, 65.6, 65.5 | 6.96, 6.82, 6.65 | 1.14, 0.97 |
| Strong | 78.8, 78.8, 78.8 | 8.34, 8.23, 8.09 | 1.36, 1.00 |

The work itself moves only where it was poor. The small differences in the scores of sound films, and the gross on Easy, come from rivals, whose own films compete for the same people and are better on Hard. With everything but the cost of poor work left out (`ONLY=mistakes`), sound and strong work are the same on all three. A weak film had already lost nearly all its audience on Normal, so what Hard takes from it is reviews and standing and not box office.

## Studios that put what they earn into larger films

`npm run sim -- --bots --growers --years 15 --seeds 5101,5102`, five plans, 10 careers in each version.

| | 0.16 | 0.17 |
| --- | --- | --- |
| Closed | 0 | 0 |
| Reached a $15M film, $40M, $100M, $200M | 8, 7, 7, 3 | 8, 7, 5, 1 |
| Under $5M: films, lost money | 259, 29% | 311, 30% |
| $5M to $15M | 172, 21% | 127, 20% |
| $15M to $40M | 271, 22% | 129, 23% |
| $40M to $100M | 142, 27% | 34, 44% |
| Over $100M | 117, 43% | 16, 31% |
| Worth after 15 years, middle career of each plan | $3M to $17.2B | $55M to $7.1B |

About as many studios reach each size up to $40M, and they arrive later: the first $40M film came around year 7 to 13 before and year 10 to 14 now. There are far fewer films above $40M. The plan that makes only prestige films, which used to stay worth almost nothing, now grows a little, because its record opens doors of its own.

## Small studios, five years

`npm run sim -- --bots --years 5`, seeds 2101 to 2106, eight fixed plans, 48 careers in each version.

| | 0.16 | 0.17 |
| --- | --- | --- |
| Closed | 0 | 0 |
| Under $5M: films, lost money | 505, 30% | 546, 31% |
| $5M to $15M | 25, 44% | 30, 40% |
| $15M to $40M | 8, 25% | 17, 18% |

On three worlds each, the plans were worth between $21M and $385M in the middle on Normal, $1M to $124M on Hard and $3M to $399M on Easy. None closed on any of them. One plan moves a great deal from world to world, so read these as a range and not as a ranking.

## Ways to start a film

`npx tsx scripts/sources.ts 24`, 12 films for each way and budget.

| Started from | Script, $3M and $15M | Film | Critics | Mean profit at $15M: 0.16, 0.17 |
| --- | --- | --- | --- | --- |
| An original built with its writer | 69, 76 | 69, 72 | 61, 73 | $28.6M ± 16.3, $36.3M ± 15.1 |
| An original planned around the market | 65, 75 | 68, 71 | 55, 73 | $37.2M ± 18.5, $31.5M ± 12.0 |
| The first idea | 69, 72 | 71, 70 | 67, 60 | $22.2M ± 13.0, $16.6M ± 11.5 |
| A finished script | 73, 71 | 69, 72 | 64, 65 | $18.8M ± 7.3, $38.3M ± 19.7 |
| A script that comes with people | 71, 68 | 69, 71 | 58, 69 | $4.5M ± 3.7, $22.0M ± 16.9 |
| A book | 66, 72 | 66, 71 | 54, 66 | $40.3M ± 30.1, $35.5M ± 14.6 |

The margins overlap, so no way in is shown to be better than another. At $15M, working on an original makes a better script than taking the first idea.

## Who will take a film

`npx tsx scripts/access.ts 3`, 18 films in each box, seen by every distributor. The films have no history behind them, so this shows doors that are not open yet.

| | Some offer: 0.16, 0.17 | Companies: 0.16, 0.17 |
| --- | --- | --- |
| $3M, ordinary film, new studio | 12, 9 | 2.4, 1.8 |
| $3M, excellent film, new studio | 18, 17 | 5.5, 4.7 |
| $10M, good film, new studio | 18, 16 | 5.6, 4.3 |
| $60M, ordinary film, new studio | 13, 7 | 4.2, 2.1 |
| $60M, good film, new studio | 17, 10 | 5.9, 3.1 |
| $60M, excellent film, new studio | 18, 16 | 7.5, 4.6 |

A good small film still finds somebody nearly every time. A new studio with an expensive ordinary film often finds nobody, and that is the intended change.

`npx tsx scripts/partners.ts 2` gives the same film and the same money to each company. The horror label opens a small horror film on 157 screens against 115 to 126 elsewhere and takes $1.74M at home against $1.00M to $1.35M. The comedy house takes $7.6M with a romantic comedy against $6.0M to $6.8M. For a prestige drama the two companies known for it take $17.6M and $17.9M against $12.5M to $15.8M. The majors open an event film on 2,170 to 2,190 screens against 1,680 to 2,110, and take the most with it.

## Casting, 45 films

`npx tsx scripts/casting.ts 45`, 15 films for each size of studio.

| | Small: quality | Mean profit | Loss | Middle: quality | Mean profit | Loss | Large: quality | Mean profit | Loss |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Lowest fee | 30.9 | -$1.4M | 100% | 29.2 | -$10M | 80% | 30.2 | -$56M | 100% |
| Best fit, then cheapest | 70.8 | $1.7M | 47% | 71.4 | $49M | 27% | 72.8 | $48M | 47% |
| Most famous in reach | 58.3 | -$0.7M | 80% | 58.3 | $22M | 47% | 61.0 | $38M | 47% |
| First idea | 66.4 | $0.7M | 67% | 67.5 | $29M | 33% | 69.9 | $31M | 40% |
| A name in the lead, a careful search for the rest | 69.4 | $1.4M | 53% | 69.8 | $53M | 7% | 71.1 | $63M | 40% |
| Team, no department | 63.9 | -$0.4M | 73% | 64.2 | $40M | 33% | 66.3 | $59M | 47% |
| Team, level 2 | 67.0 | $0.0M | 60% | 66.8 | $50M | 27% | 69.1 | $59M | 40% |
| Team, level 5 | 69.8 | $1.3M | 40% | 69.1 | $60M | 13% | 70.3 | $91M | 33% |

The trade-offs hold and careless hiring costs more than it did: the lowest fee made films of 37 to 39 before and makes 29 to 31 now. Quality is the steady column. Fifteen films leave wide margins on money, and small films earned less than in the last check while middle ones earned more.

## Rivals by the kind of company they are

`npx tsx scripts/rivals.ts 10 a,b`, two worlds.

| | Films | Middle cost | Over $60M | In a series | In two favorite genres | Opening in the busiest weeks | Straight home |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Franchise-minded | 580 | $76.3M | 59% | 25% | 78% | 66% | 1% |
| Broad | 429 | $35.3M | 38% | 17% | 52% | 33% | 3% |
| Prestige | 366 | $12.8M | 20% | 7% | 98% | 43% | 31% |
| Genre specialists | 480 | $2.8M | 15% | 9% | 96% | 43% | 31% |
| Climbers | 376 | $2.0M | 6% | 7% | 60% | 34% | 45% |
| Strongest abroad | 344 | $2.1M | 0% | 3% | 80% | 32% | 47% |

On Hard the same companies keep the same habits.

## The industry with no player

| | 0.16, 20 years | 0.17, 20 years | 0.16, 8 years | 0.17, 8 years |
| --- | --- | --- | --- | --- |
| Seeds | 3001, 3002 | the same | 3101 to 3104 | the same |
| Worldwide a year, mean | $30.7B | $31.2B | $28.7B | $27.9B |
| Hits, losses | 34%, 33% | 27%, 42% | 31%, 40% | 30%, 38% |
| Median return | 51% | 21% | 30% | 32% |
| Critics, audience | 60, 6.97 | 60, 7.11 | 59, 6.86 | 59, 6.98 |
| Work in the first, middle and last year | 67.6, 69.8, 70.7 | 67.7, 70.5, 70.9 | 67.5, 69.3, 69.5 | 67.6, 69.6, 69.9 |
| Exceptional films that broke out | 71% | 49% | 71% | 59% |
| Thrillers a year | 13.3 | 5.8 | 11.1 | 9.7 |

On two worlds over 20 years the median return looked much lower. Four other worlds show no difference, and the same two worlds have given 28%, 38%, 46% and 51% in earlier versions, so two worlds cannot settle it. Nothing was tuned in answer. Two things do point the same way in both: **exceptional films break out a little less often**, and fewer thrillers are made. Every invariant held.

## Market research

`npx tsx scripts/research.ts 10 3`, 20 new worlds in each version. Across all questions the right word comes up as often as before at every level, and the highest level is always right. What the whole trade believes is right about a genre's demand 74% of the time, about a region 53%, and about the competition for a theme 46%, so it is worth reading and worth doubting.

# 0.16 beside 0.14

The version before is commit `e3c6c6d`. 0.15 changed only screens. Three numbers that decide money changed: what the largest distributors can put behind a film, what a book's readers are worth and cost, and how a campaign convinces. Box office, fees, ticket prices, production costs, the quality curves and series appetite are as they were.

## The same film at four budgets, shown to every distributor

`npx tsx scripts/access.ts 3`, 24 films. Before is the old limit on a studio's distribution arm.

| $60M to make | Companies that offer | Their advertising | Worldwide gross | Kept for each $1 of cost |
| --- | --- | --- | --- | --- |
| Good film, new studio, before | 4.3 | $14.4M | $85.5M | $0.24 |
| Good film, new studio, now | 5.0 | $17.3M | $99.2M | $0.27 |
| Excellent film, proven studio, before | 6.1 | $16.9M | | $0.39 |
| Excellent film, proven studio, now | 7.1 | $26.8M | | $0.46 |

At $3M nothing moved.

## Studios that put what they earn into larger films

`npm run sim -- --bots --growers --years 15`, seeds 5101 to 5104, five plans, 20 careers in each version. This ran before the last changes to books and campaigns, and was not repeated.

| | 0.14 | 0.16 |
| --- | --- | --- |
| Reached a $5M film, $15M, $40M | 15, 14, 10 | 15, 14, 10 |
| Closed | 0 | 0 |
| Films under $5M: number, lost money, middle profit | 699, 31%, $1.4M | 739, 31%, $1.7M |
| $5M to $15M | 231, 21%, $12.2M | 213, 28%, $10.6M |
| $15M to $40M | 229, 30%, $19.8M | 369, 26%, $29.6M |
| $40M to $100M | 57, 19%, $50.1M | 126, 32%, $41.7M |
| Over $100M | 42, 40%, $47.2M | 143, 45%, $10.4M |

Growing was already possible and still is. About the same number get there, and those that do make more large films. The largest are the riskiest: one in ten over $100M loses $88M or more. Plans that make only prestige films stay small in both versions, worth $1M to $95M after 15 years.

## Small studios, five years

`npm run sim -- --bots --years 5`, seeds 2101 to 2106, eight fixed plans, 48 careers in each version.

| | 0.14 | 0.16 |
| --- | --- | --- |
| Closed | 0 | 0 |
| Worth in the middle | $73M | $70M |
| Under $5M: films, lost money, middle profit | 618, 34%, $0.9M | 626, 33%, $0.7M |
| $5M to $15M | 47, 38%, $7.4M | 59, 36%, $6.3M |
| $15M to $40M | 14, 71%, -$5.9M | 14, 57%, -$5.2M |

Fourteen films are too few to say anything about the last row.

## Ways to start a film

`npx tsx scripts/sources.ts`, the same worlds, 96 films for each way and budget, same cast search and release.

| Started from | Script, $3M and $15M | Film | Critics | Mean profit at $15M |
| --- | --- | --- | --- | --- |
| An original planned around the market and its director | 68, 72 | 69, 71 | 62, 69 | $20.8M ± 7.1 |
| A finished script | 70, 71 | 70, 70 | | $23.7M ± 7.2 |
| A script that comes with people | 70, 69 | 69, 68 | | $16.8M ± 4.2 |
| A book | 68, 70 | 67, 71 | | $43.9M ± 13.6 |

At $3M the original made $3.7M ± 2.8 and the book $1.8M ± 0.9. An original costs the least to begin and can end with the best script of the four. The same film with 80 readers in a hundred behind it grosses 1.27 times as much as with none when it is mid-sized, and 1.14 times as an epic, over six pairs each.

## The same campaign money, divided differently

`npx tsx scripts/campaigns.ts 3`, run before the last small adjustment to how much a campaign convinces, nine pairs for each of the first five films and twelve for the last two. Gross against a balanced split.

| | Wide | Its own crowd | Critics and awards | Abroad | Word of mouth |
| --- | --- | --- | --- | --- | --- |
| Small horror | 0.97 | 1.04 | 1.10 | 0.99 | 1.12 |
| Romantic comedy | 0.99 | 1.04 | 1.14 | 0.97 | 1.10 |
| Film with a star | 0.98 | 1.05 | 1.14 | 0.96 | 1.07 |
| Small prestige drama | 0.95 | 1.10 | 1.11 | 0.96 | 1.07 |
| Event film | 0.97 | 1.03 | 1.09 | 0.97 | 1.07 |
| Comedy people did not like | 1.00 | 1.02 | 0.97 | 0.95 | 0.96 |
| Event film people did not like | 0.99 | 1.02 | 1.06 | 1.00 | 1.00 |

The first five films are good ones, which is when it pays to keep money until people have seen the film. Most films are less liked than these. A promise that is not true of the film brings 0.58 to 0.74 of what a true one brings, and selling a star who is not there brings 0.68.

## Market research

`npx tsx scripts/research.ts`. The highest level is right every time in every category, and each level is right more often than the one below. Nothing was changed.

## Twenty years with no player

`npm run sim -- --years 20 --seeds 3001,3002`. Every invariant held in both.

| | 0.14 | 0.16 |
| --- | --- | --- |
| Worldwide a year, low, mean, high | $18.8B, $31.1B, $34.5B | $18.8B, $30.9B, $34.4B |
| Hits, losses | 32%, 37% | 31%, 39% |
| Median return | 38% | 28% |
| Critics, audience | 59, 6.96 | 60, 6.98 |
| Work in the first, middle and last year | 67.7, 70.2, 70.5 | 67.6, 69.7, 70.7 |
| Actors, directors, writers at the end | 618, 99, 127 | 610, 98, 126 |
| Average fame of the top ten, actors over 60, of them new | 81, 117, 25 | 82, 117, 26 |
| Sold straight to a service | 36% | 37% |
| Studios closed | 0 | 0 |

The median return has been 46%, 38% and now 28% on two worlds. Some of that is chance and some may be real, because loved books now cost a studio more and disappoint harder. Takings, hits and the quality of the work have not moved. This run came before the last change to campaigns.

## Casting, 45 films

`npx tsx scripts/casting.ts 45`, on the final rules. The same film under each of nine rules, 15 films for each size of studio. This is a check that the trade-offs are still there and not a new estimate: 15 films leave wide margins on money, and quality is the steadier column. 210 films were measured for 0.12 below.

| | Small: quality | Mean profit | Loss | Middle: quality | Mean profit | Loss | Large: quality | Mean profit | Loss |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Lowest fee | 37.5 | -$1.3M | 93% | 39.4 | -$13M | 100% | 38.1 | -$52M | 100% |
| Best fit, then cheapest | 69.0 | $5.2M | 47% | 71.8 | $15M | 33% | 72.5 | $63M | 33% |
| Most famous in reach | 59.6 | $1.6M | 67% | 61.7 | $18M | 47% | 64.1 | $35M | 53% |
| First idea | 66.7 | $4.0M | 47% | 71.0 | $11M | 47% | 71.0 | $74M | 27% |
| People the director knows | 66.7 | $4.0M | 47% | 70.3 | $18M | 53% | 70.3 | $72M | 40% |
| A name in the lead, a careful search for the rest | 67.8 | $3.6M | 60% | 70.4 | $32M | 27% | 70.8 | $81M | 40% |
| Team, no department | 63.9 | $1.8M | 40% | 67.6 | $21M | 33% | 68.3 | $62M | 40% |
| Team, level 2 | 66.0 | $2.9M | 40% | 68.7 | $23M | 33% | 70.0 | $84M | 33% |
| Team, level 5 | 68.4 | $4.5M | 33% | 70.9 | $29M | 33% | 71.3 | $79M | 33% |

On a small film a careful search earns more than a name. From the middle size a name in the lead with careful choices around it does at least as well. Hiring for fame alone makes a worse film at every size, and the lowest fee loses nearly every time. A better casting team makes better films.

# 0.14 beside 0.13

The version before is commit `ae7ff94`. No price, fee, audience, screen, fatigue or box office number changed. What did change is who approves advertising, how services price a film, which scripts are sent to whom, a small lean of writers and directors toward some stories, and a team that looks further down the list. All of it reshuffles the luck of every world, so nothing below is the same film twice unless it says so.

## The same films with the same luck

Three films, each made 18 times in six worlds in both versions, with the same number behind its luck and the same advertising money. Ratio of worldwide gross, new to old, with one standard error.

| Film | Limited | Wide |
| --- | --- | --- |
| A praised $9M family drama | 1.06 ± 0.13 | 1.04 ± 0.14 |
| A $15M dance musical | 0.93 ± 0.11 | 1.12 ± 0.13 |
| A $6M horror film | 1.21 ± 0.06 | 1.21 ± 0.09 |

What can be known about a film in advance, and the luck on top of it, were also measured directly: -2.232 and -2.233, and 0.2722 in both over 4,000 draws. The horror films did better in these six worlds, which went different ways in the two versions. The six worlds are the sample there and not the 18 films.

An earlier run of this comparison showed half the gross in the new version. It was not a fair one: the films had other luck, and the approved figure was exactly the plan, which left nothing for a trailer. In the game a team keeps the price of a trailer back.

## Films made by automated studios

Two and a half years each, seeds not used elsewhere, a third of the studios starting with $45M so that larger films turn up. Every finished film counts.

| | Before | After |
| --- | --- | --- |
| Films | 850 | 868 |
| Whole film, critics, audience | 68.6, 60.4, 6.80 | 68.3, 58.6, 6.79 |
| Lost money | 36% | 36% |
| Profit, lowest tenth, middle, highest tenth | -$1.7M, $0.7M, $17.9M | -$1.7M, $0.7M, $17.4M |
| Mean profit | $7.0M | $7.1M |
| Sold to a service | 20% | 21% |
| Took $100M or more | 34 | 47 |
| The largest | $923M | $541M |

Critics were 3.5 points lower in the first third of these films and level in the second. With careers counted as the sample, neither is more than chance.

## Automated careers

`npm run sim -- --bots --years 5`, seeds 2101 to 2112 and 2201 to 2208: eight plans in twenty worlds, 160 careers in each version. These are automated plans and not people. The profits are averages of each plan's figure, weighted by its films.

| Budget | Films | Lost money | Profit, lowest tenth, middle, highest tenth | Profit on each of the studio's own dollars |
| --- | --- | --- | --- | --- |
| Under $5M | 1,738 before, 1,638 after | 32%, 33% | -$1.3M, $1.8M, $24.0M before. -$1.3M, $1.7M, $22.4M after | $3.84, $3.63 |
| $5M to $15M | 148, 123 | 32%, 39% | -$7.5M, $12.6M, $97.4M. -$9.7M, $7.8M, $81.9M | $2.58, $1.67 |
| $15M to $40M | 64, 37 | 41%, 49% | -$9.8M, $8.4M, $67.1M. -$9.5M, $16.0M, $73.0M | $1.24, $1.07 |

Nobody made a film above $40M in five years in either version. Every studio stayed open in both, and every one made a profit on some film. 71 careers had a $100M film before and 69 after.

In the first twelve worlds seven of the eight plans were worth less after the change, which looked like a fault and is why the two comparisons above were made. In the next eight worlds five plans were worth more and three less. The $5M to $15M group is a little weaker in both halves. With this few films that is within chance (about 1.2 standard errors), and the matched films above do not show it, so nothing was retuned. It is the group to watch.

## Twenty years with no player

`npm run sim -- --years 20 --seeds 3001,3002`.

| | Before | After |
| --- | --- | --- |
| Worldwide a year, low, mean, high | $19.2B, $30.9B, $34.4B | $18.8B, $31.1B, $34.5B |
| Hits, losses | 33%, 34% | 32%, 37% |
| Median return | 46% | 38% |
| Critics, audience | 59, 6.98 | 59, 6.96 |
| Work in the first, middle and last year | 67.4, 69.7, 70.1 | 67.7, 70.2, 70.5 |
| Actors, directors, writers at the end | 626, 97, 124 | 618, 99, 127 |
| Average fame of the top ten, actors over 60, of them new | 84, 105, 26 | 81, 117, 25 |
| Sold straight to a service | 37% | 36% |
| Studios closed | 0 | 0 |

The median return was 40% in 0.12 on the same seeds, so 38% and 46% are the ordinary spread of two worlds.

# 0.13 beside 0.12

The version before is Long Shadow with its fixes, commit `8545cb6`. No price, budget, audience, screen or box office number changed. What did change is who a film rests on, readings by writers and directors (rivals have them too), who decides, and when a studio's standing moves. All of these reshuffle the luck of every world, so nothing below is the same film twice.

## The work itself

Every film made by rivals in 4 worlds over 104 weeks, about 2,250 films in each version and 1,500 of them released. Measured before the change to when standing moves.

| | Before | After |
| --- | --- | --- |
| Script | 63.3 | 63.5 |
| Direction | 66.0 | 65.9 |
| Cast | 67.4 | 67.1 |
| Whole film | 67.1 | 67.1 |
| Critics | 58.8 | 59.8 |
| Audience | 6.84 | 6.87 |
| Mean gross | $189.3M | $189.5M |

Of 631 films counted, about one in five directors and nearly one in four writers had another reading. 62% of films rested on their leads in the ordinary way, 13% on one person, 12% on two sides, 7% on two people and 6% on the group.

## Automated careers

`npm run sim -- --bots --years 5`, seeds 2101 to 2104 and 2201 to 2208: eight plans in twelve worlds, 96 careers in each version. These are automated plans and not people. Money is what films had brought in and are expected to bring, less what they cost. The medians are averages of each plan's median, weighted by its films.

| Budget | Films | Lost money | Median profit | Profit on each of the studio's own dollars |
| --- | --- | --- | --- | --- |
| Under $5M | 1,978 before, 2,086 after | 30%, 34% | $2.2M, $1.6M | $3.94, $3.58 |
| $5M to $15M | 174, 140 | 34%, 30% | $11.5M, $13.4M | $1.77, $2.62 |
| $15M to $40M | 62, 58 | 42%, 31% | $14.9M, $12.1M | $1.64, $1.00 |

Every studio stayed open in both. The typical career had $64M in cash before and $61M after, and was worth $112M and $108M. 92% had grown before and 94% after. Single plans moved a lot in both directions: the low-budget horror plan fell in one set of worlds and rose in the other. The two larger budget groups are small samples and settle nothing by themselves. Films under $5M lost money somewhat more often. Between single plans the change ran from a few points down to eight points up, so four points over all of them is not clearly more than luck, and it is worth watching.

## Twenty years with no player

`npm run sim -- --years 20 --seeds 3001,3002`.

| | Before | After |
| --- | --- | --- |
| Worldwide a year, low, mean, high | $18.2B, $30.7B, $34.1B | $19.2B, $30.9B, $34.4B |
| Hits, losses | 33%, 36% | 33%, 34% |
| Median return | 40% | 46% |
| Critics, audience | 59, 6.94 | 59, 6.98 |
| Work in the first, middle and last year | 67.4, 69.8, 69.9 | 67.4, 69.7, 70.1 |
| Actors, directors, writers at the end | 621, 97, 126 | 626, 97, 124 |
| Studios closed | 0 | 0 |

The worst-off rival ended at -$0.1M against $0.5M. Two worlds cannot tell those apart.

## When standing moves

From the fourth week in theatres a film is credited with the standing its tickets so far have earned, as if it would lose all it cost. The end of the run takes that out and adds the whole result. A test follows one film both ways to the same three figures.

# 0.12 beside 0.11

## What changed

- **No price, fee, audience or box office number changed.** A world with no player is the same as in 0.11. In one 20-year world, all 3,448 films have the same budget, scores, gross and profit in both versions. The long-run tables below therefore still hold.
- **The player's team and the first ideas look at fewer people.** Without a Casting department that is everybody well known, everybody who has worked with the studio, and about a third of the rest. At the top level it is 92%.
- **The team reads offers from distributors more or less surely,** depending on the Distribution department, and judges a finished film by its reviews and not by what the engine knows.
- **No shoot is made to go wrong.**

## Casting, 210 films

`npx tsx scripts/casting.ts 210`. The same film in the same world, with its director and its named roles chosen by nine rules. 70 films for each size of studio, seven genres, three budgets for each size, a quarter of the larger studios' films in a series. These are modeled rules and not records of people playing. Each looks only at what the hiring screen shows. Everything after the casting is the same for all of them.

"Best fit, then cheapest" stands for a careful player: whoever fits within four points of the best they can afford, at the lowest fee. Loss counts films that cost more than they will bring in.

| | Small studio, $1.5M to $5M | | | Middle, $12M to $40M | | | Large, $60M to $130M | | |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | Quality | Mean profit | Loss | Quality | Mean profit | Loss | Quality | Mean profit | Loss |
| Lowest fee | 40.0 | -$1.2M | 97% | 36.5 | -$13M | 97% | 36.6 | -$47M | 94% |
| Best fit, then cheapest | 70.9 | $9.3M | 19% | 70.9 | $36M | 27% | 72.8 | $117M | 34% |
| Most famous in reach | 62.3 | $1.9M | 51% | 60.4 | $31M | 30% | 63.6 | $73M | 40% |
| First idea | 69.6 | $8.3M | 24% | 68.9 | $36M | 26% | 70.3 | $111M | 37% |
| People the director knows | 69.3 | $6.2M | 27% | 68.1 | $35M | 26% | 69.4 | $106M | 33% |
| A name in the lead, a careful search for the rest | 69.5 | $11.1M | 20% | 69.3 | $48M | 24% | 71.2 | $137M | 31% |
| Team, no department | 66.0 | $1.4M | 31% | 65.1 | $31M | 31% | 67.1 | $88M | 41% |
| Team, level 2 | 67.7 | $4.4M | 31% | 67.1 | $38M | 33% | 67.7 | $102M | 34% |
| Team, level 5 | 70.2 | $8.3M | 17% | 69.6 | $49M | 23% | 71.5 | $146M | 31% |

Share of the people budget used, in the middle case, and what the people cost on average:

| | Small | Middle | Large |
| --- | --- | --- | --- |
| Best fit, then cheapest | 23%, $0.17M | 9%, $0.8M | 3%, $2.2M |
| Most famous in reach | 61%, $0.43M | 72%, $4.8M | 62%, $15.6M |
| First idea | 24%, $0.19M | 15%, $1.4M | 11%, $4.3M |
| A name in the lead | 42%, $0.32M | 34%, $2.3M | 22%, $6.4M |
| Team, level 5 | 25%, $0.19M | 25%, $1.7M | 31%, $8.4M |

What it shows:

- **A careful search saves money and makes a better film.** Against paying for fame it was cheaper and at least as good in 206 of 210 films. Against the first idea it was 1.3 to 2.5 points better for less, though which of the two made more money on one film was close to even.
- **A star is worth it in the right place.** One name in the lead gave up 1.5 points of quality and added $12M on average at a middle studio (standard error $3.5M) and $20M at a large one ($11M). At a small studio the difference is inside the noise. Fame in every part loses to everything except the lowest fee.
- **A better team casts better, and is not magic.** From no department to the top level is 4 to 5 points and a clearly better mean. A careful player still finds a slightly better cast for less, and a top team earned more at larger studios because it will pay for a name.
- **Unused money is a saving.** Low use of the people budget is real at every size, as the owner had noticed. It is a planning figure and nothing is taken off a film for leaving it unspent.
- **Tails.** Leaving out the lowest fee, the worst tenth of small films lost $0.2M to $1.5M, and the best tenth made between $3M and $37M, by rule.
- Awards followed quality: at a large studio 0.9 a film for the careful search, 0.5 for the first idea and next to none for fame.

The same rules in 0.11, which is why suggestions were changed:

| | Small | | Middle | | Large | |
| --- | --- | --- | --- | --- | --- | --- |
| | Quality | Mean profit | Quality | Mean profit | Quality | Mean profit |
| Best fit, then cheapest | 70.1 | $5.3M | 70.7 | $40M | 72.6 | $131M |
| First idea | 71.0 | $9.8M | 70.9 | $48M | 72.5 | $162M |
| Team, no department | 66.7 | $2.5M | 68.2 | $30M | 69.0 | $115M |
| Team, level 5 | 69.2 | $5.6M | 70.0 | $61M | 71.4 | $156M |

In 0.11 the first idea was as good as searching, or better. It solved the hiring. The gap between no department and the best was 2 to 3 points and is now 4 to 5. Mean profits rest on a few hits and carry standard errors of about $3M, $6M and $13M, so read quality first.

## Shoots, 300 of each

`npx tsx scripts/package.ts shoots 300`.

| | Nothing asked, 0.11 | 0.12 | Weeks to a finished film, 0.11 and 0.12 | Over budget on average, 0.11 and 0.12 |
| --- | --- | --- | --- | --- |
| Small | 0% | 76% | 10.2 and 10.0 | $0.02M and $0.02M |
| Middle, $25M | 0% | 65% | 17.4 and 17.3 | $0.25M and $0.28M |
| Large, $90M | 0% | 55% | 27.9 and 27.8 | $1.38M and $1.35M |

A team that runs the set answers by itself, so the player is asked nothing. Quality in this sample is about four points lower than in 0.11 at every size, and as much so for shoots run by a team. That is the sample taking the first idea for every job, the writer included, from a studio with no departments. It is not the shoots.

## Automated players

Eight fixed plans, six seeds each, five years, seeds 2101 to 2106. Every studio stayed open in both versions and none needed a rescue.

| Films that cost | Films, 0.11 | Lost money | Middle result | Films, 0.12 | Lost money | Middle result |
| --- | --- | --- | --- | --- | --- | --- |
| Under $5M | 540 | 31% | $1.6M | 557 | 29% | $1.8M |
| $5M to $15M | 30 | 37% | $8.3M | 23 | 30% | $4.9M |
| $15M to $40M | 16 | 44% | $13.7M | 9 | 78% | -$3.6M |

The last two rows are too few films to say anything. They are printed so that nobody has to wonder.

# 0.11 beside 0.10

## What changed

- **Ability costs money.** A point of skill added 0.6% to a fee. It now adds 3.5% for actors and directors. Writers are as before, because a dearer script line starved small films of a decent draft.
- **The bill for everybody is the same.** Skill counts from 68 for actors and 72 for directors, from 50. Steeper fees counted from 50 raised what the whole trade paid its cast by nearly half, and over twenty years rivals made fewer films, weaker ones, and held half the cash.
- **Every shoot asks something** when the player runs the set. The weekly event rate is unchanged.
- **Ideas suit their film.** A light idea no longer lands on a horror film. Words only.

## Casting, 150 small films

People budget is the plan's own line for cast, director and writer.

| | 0.10 | 0.11 |
| --- | --- | --- |
| First suggestion for every job, share of the people budget | 30% | 31% |
| The strongest people at any price | 38% | 52%, and 98% for one film in ten |
| Finished film, first suggestion | 72.95 | 72.64 |
| Finished film, strongest people | 73.39 | 73.39 |

The first suggestion is still the cheap and sound choice. The best cast is now something a small film has to give up other things for.

## Shoots, 1,000 small ones

| | 0.10 | 0.11 |
| --- | --- | --- |
| Never asked the player anything | 78% | None |
| Finished film | | 0.13 lower, give or take 0.06 |

## Industry with no player

Four worlds of 20 years, seeds 3001 to 3004.

| | 0.10 | 0.11 |
| --- | --- | --- |
| Domestic a year, mean | $11.7B | $11.8B |
| Worldwide a year, mean | $30.6B | $30.8B |
| Films a year, lowest and highest | 116 to 166 | 112 to 169 |
| Hits and losses | 33% and 34% | 33% and 36% |
| Craft in the first, middle and last year | 67.5, 70.2, 70.3 | 67.5, 70.1, 69.8 |
| Rival cash, median | $210M | $163M |
| Mean acting skill | 57.9 | 58.2 |

Median rival cash is lower. It differs a great deal between worlds and four of them cannot settle how much of that is the change. No studio closed in either version.

## Automated players

Eight fixed plans, six seeds each, five years, seeds 2101 to 2106. Every studio stayed open in both versions and none needed a rescue.

| Films that cost | Films, 0.10 | Lost money | Middle result | Films, 0.11 | Lost money | Middle result |
| --- | --- | --- | --- | --- | --- | --- |
| Under $5M | 488 | 31% | $1.5M | 540 | 31% | $1.6M |
| $5M to $15M | 46 | 37% | $5.7M | 30 | 37% | $8.3M |
| $15M to $40M | 13 | 62% | -$1.6M | 16 | 44% | $13.7M |

The middle studio's value moved both ways by plan: small horror $70M to $179M, prestige dramas $51M to $208M, series $295M to $65M, mixed slates $233M to $225M. Six careers of a plan can swing that far with nothing changed, so read the table of films and not the single plans.

This part was written for 0.10. What the 0.10 economy does beside 0.9, how it was measured, and what still falls short. Rules and sources are explained in [SIMULATION.md](SIMULATION.md). Test counts and speed are in [TESTING.md](TESTING.md). What the sprint asked for is in [SPRINT_9.md](SPRINT_9.md).

The first part is new. The second part is the full set of 0.9 tables, kept because this sprint left the economy underneath alone and they still describe it. Where a figure moved, the first part has the new one.

# 0.10 beside 0.9

## In short

- **The shape of the box office did not move.** The brief asked for that. Films past $500M, $1B and $2B come as often as before, and every size of film loses as often as before to within a point.
- **Series are as risky as before in eight years,** 7.9% losing money from 7.5%. Rivals now put tired ones away.
- **Studios with one idea do not run away.** Trust now carries to films like the ones people enjoyed. At first it carried too far, and studios that only made small horror ended six years about twice as rich as in 0.9. It was cut, and 18 careers are back where they were.
- **Mixed slates are still among the best, horror is still the kindest start,** and prestige dramas are the leanest living, with large differences inside every plan.

## How it was measured

- **Industry with no player:** the same 32 worlds of 8 years in both versions, seeds 3001 to 3016 and 5001 to 5016. The second set was never looked at while building. Four worlds of 25 years, 2201 to 2204.
- **Automated players:** eight fixed plans, 6 seeds each for six years in both versions, and two of them on 12 more seeds. Easy, Normal and Hard on the same 4 seeds.
- **Paired films:** the same film in the same world with one thing changed.

The worlds, the 48 careers, the difficulties and the long worlds were run with the final economy. The paired films, festivals and research were measured just before trust was cut. Players that learn, one-kind plans and larger starting studios were not run again after that, and the 0.9 tables below are the last full record of them. The only later change is how soon a rivalry is named, which touches no money.

A changed rule reshuffles every world, so the same seed does not hold the same films. Compare rows, not films. With six careers a plan's median can halve or double without meaning anything.

"Cost" is production without marketing. "Net" is what the producer ends with after theatres, distributor, marketing, people, production and the first home release.

## How many films get far

A year, mean with lowest and highest, years 1 to 7, 32 worlds.

| Worldwide past | $100M | $250M | $500M | $800M | $1B | $2B |
| --- | --- | --- | --- | --- | --- | --- |
| 0.9 | 56.0 (40 to 77) | 33.9 (19 to 46) | 18.4 (9 to 29) | 8.8 (3 to 16) | 5.1 (1 to 11) | 0.29 (0 to 2) |
| **0.10** | 56.2 (41 to 69) | 33.9 (21 to 46) | 18.6 (9 to 27) | 8.7 (3 to 15) | 5.1 (1 to 10) | 0.32 (0 to 2) |

The highest film took $3.30B in 0.9 and $2.93B in 0.10. Of the films past $500M, 72% are originals in 0.9 and 74% in 0.10.

## How far films go, by production budget

Net in $M. "Settled" counts years 4 to 8 only. Films that went straight to digital are left out.

| Budget | | Films | Loses | Loses, settled | P5 | P10 | P25 | P50 | P75 | P90 | P95 | P99 | Worst | Best | Net per $ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | 0.9 | 10,576 | 36% | 40% | -2.5 | -1.9 | -0.9 | 1.4 | 7.6 | 21.0 | 36.8 | 99.7 | -9.5 | 422 | 3.29 |
|  | **0.10** | 10,039 | 35% | 40% | -2.4 | -1.8 | -0.8 | 1.6 | 8.0 | 22.2 | 38.1 | 94.0 | -21.2 | 394 | 3.33 |
| $5M to $15M | 0.9 | 2,963 | 38% | 43% | -11.2 | -8.9 | -3.9 | 5.5 | 28.1 | 72.6 | 122 | 389 | -32.9 | 989 | 2.62 |
|  | **0.10** | 2,799 | 37% | 42% | -11.0 | -9.1 | -3.9 | 5.6 | 29.9 | 72.0 | 116 | 337 | -17.5 | 984 | 2.56 |
| $15M to $40M | 0.9 | 8,386 | 35% | 39% | -21.7 | -17.2 | -7.9 | 16.7 | 67.6 | 163 | 260 | 484 | -62.8 | 1,037 | 2.20 |
|  | **0.10** | 8,542 | 34% | 39% | -21.8 | -16.9 | -7.3 | 17.4 | 70.6 | 164 | 259 | 522 | -45.7 | 1,009 | 2.26 |
| $40M to $100M | 0.9 | 6,850 | 30% | 34% | -57.9 | -45.0 | -12.3 | 58.6 | 193 | 378 | 526 | 847 | -98.4 | 1,718 | 1.87 |
|  | **0.10** | 6,681 | 30% | 33% | -59.3 | -46.4 | -12.7 | 61.7 | 201 | 380 | 526 | 917 | -102 | 1,834 | 1.92 |
| Over $100M | 0.9 | 4,537 | 25% | 26% | -105 | -82.1 | -2.2 | 146 | 354 | 613 | 812 | 1,205 | -220 | 2,155 | 1.37 |
|  | **0.10** | 4,578 | 25% | 25% | -110 | -81.5 | 0.4 | 150 | 349 | 602 | 795 | 1,213 | -240 | 1,846 | 1.37 |
| All | 0.9 | 33,312 | 33% | 37% | -39.7 | -17.6 | -1.6 | 7.8 | 75.2 | 254 | 410 | 812 | -220 | 2,155 | 1.70 |
|  | **0.10** | 32,639 | 33% | 36% | -40.9 | -17.8 | -1.5 | 8.8 | 79.3 | 261 | 415 | 804 | -240 | 1,846 | 1.72 |

"Best" and "Worst" rest on one film each.

## By kind of film

| Genre | | Films a year | Share of domestic gross | Loses | Net P50 |
| --- | --- | --- | --- | --- | --- |
| Action | 0.9 | 29.5 | 26.3% | 32% | 21.5 |
|  | **0.10** | 28.0 | 26.6% | 30% | 26.6 |
| Comedy | 0.9 | 18.2 | 15.8% | 32% | 7.6 |
|  | **0.10** | 18.0 | 16.2% | 32% | 8.4 |
| Documentary | 0.9 | 1.1 | 0.1% | 32% | 0.6 |
|  | **0.10** | 1.0 | 0.1% | 31% | 0.6 |
| Drama | 0.9 | 27.1 | 14.6% | 37% | 3.2 |
|  | **0.10** | 29.0 | 15.7% | 38% | 3.4 |
| Horror | 0.9 | 19.1 | 11.9% | 31% | 5.9 |
|  | **0.10** | 17.5 | 11.8% | 29% | 7.5 |
| Musical | 0.9 | 8.3 | 7.0% | 30% | 6.4 |
|  | **0.10** | 8.5 | 7.3% | 30% | 7.8 |
| Science fiction | 0.9 | 16.1 | 18.1% | 31% | 23.2 |
|  | **0.10** | 14.8 | 16.4% | 31% | 25.3 |
| Thriller | 0.9 | 10.7 | 6.1% | 38% | 4.0 |
|  | **0.10** | 10.6 | 5.9% | 36% | 4.9 |

## Ways out

Films a year by rivals, and how many lost money.

| | Wide | Limited | Platform | Event | Digital, meant for it | Digital, sold for more than nothing | Digital, unwanted |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0.9 | 47.2 (25%) | 78.7 (39%) | 2.7 (3%) | 1.6 (25%) | 1.6 (54%) | 25.1 (66%) | 12.7 (80%) |
| **0.10** | 46.7 (25%) | 76.7 (38%) | 2.7 (2%) | 1.4 (25%) | 1.6 (49%) | 24.3 (65%) | 11.6 (78%) |

## Series against originals

| | Films | Loses | Over $100M | Loses | P1 | P5 | P50 | P95 | Worst | Best |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Series, 0.9 | 2,307 | 7.5% | 1,394 | 6.5% | -82.3 | -16.2 | 271 | 861 | -151 | 2,155 |
| Series, **0.10** | 2,225 | 7.9% | 1,365 | 6.4% | -95.9 | -21.4 | 260 | 822 | -189 | 1,792 |
| Original, 0.9 | 31,005 | 35.2% | 3,143 | 33.8% | -166 | -116 | 83.0 | 779 | -220 | 2,065 |
| Original, **0.10** | 30,414 | 34.4% | 3,213 | 32.9% | -159 | -118 | 95.4 | 766 | -240 | 1,846 |

One $260M film as the next chapter of a series in different health, profit in each of four worlds in $M, 0.10 (`scripts/series.ts`, before trust was cut, which does not touch a repeated kind of film):

| | A very good film (76) | A fair one (60) | A poor one (46) |
| --- | --- | --- | --- |
| Healthy series | 718, 544, 243, 575 | 171, -2, -92, 8 | 88, -105, -143, -142 |
| Tired series | 558, 92, 122, 128 | 54, -238, -145, -266 | -80, -286, -199, -314 |
| Burned audience | 499, -29, 88, -43 | -38, -291, -176, -313 | -154, -322, -226, -341 |

All worlds share their first year, so these four are more alike than four separate careers.

## Long worlds

| 25 years, 4 worlds | 0.9 | 0.10 |
| --- | --- | --- |
| Domestic box office, low / mean / high, $B | 7.2 / 11.9 / 13.6 | 7.2 / 11.6 / 13.4 |
| Worldwide, mean, $B | 31.2 | 30.7 |
| Films a year | 108 to 163 | 115 to 162 |
| Hits / losses | 31% / 35% | 29% / 40% |
| Most taken in one year, $M | 1,971 | 2,312 |
| Series alive | 122 | 128 |
| Richest rival's cash | $6.9B | $7.0B |
| Studios open / closed | 21 / 0 | 21 / 0 |
| Craft, first / middle / last year | 67.7 / 69.7 / 70.2 | 67.5 / 70.9 / 70.0 |

## Player strategies

Normal start of $10M, six years, 6 seeds, 2101 to 2106, the same in both versions. Money in $M. Nobody closed or needed rescuing.

| Plan | Cash, median | P10 to P90 | Worth, median, 0.9 | Worth, median | P10 to P90 | Grew | First film pays | First five pay together | Lowest cash, P10 | Largest cost, median |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 99.6 | 9.2 to 144 | 147 | 217 | 11.9 to 506 | 100% | 83% | 100% | 5.2 | 10.9 |
| Feel-good romcoms | 123 | 27.3 to 228 | 75.3 | 156 | 33.7 to 283 | 100% | 83% | 100% | 4.5 | 14.8 |
| Diversified indie | 135 | 19.1 to 566 | 659 | 455 | 24.5 to 1,317 | 100% | 50% | 83% | 4.0 | 15.8 |
| Prestige dramas | 19.5 | 4.8 to 152 | 56.4 | 26.2 | 7.1 to 165 | 67% | 83% | 83% | 2.6 | 4.1 |
| Talent discovery | 75.1 | 25.1 to 596 | 130 | 109 | 32.6 to 644 | 100% | 50% | 100% | 4.4 | 15.4 |
| Franchise builder | 67.2 | 6.3 to 332 | 186 | 174 | 6.1 to 457 | 83% | 67% | 83% | 3.0 | 14.7 |
| Bigger mainstream | 48.3 | 23.1 to 235 | 50.0 | 95.5 | 33.3 to 496 | 100% | 67% | 100% | 3.1 | 8.8 |
| Self-releaser | 38.6 | 9.1 to 159 | 79.0 | 42.2 | 11.7 to 195 | 100% | 67% | 100% | 2.8 | 2.8 |

What each size of film did for these players:

| Cost | Films | Loses | P10 | P50 | P90 | Net per $ |
| --- | --- | --- | --- | --- | --- | --- |
| Under $5M | 615 | 35% | -1.4 | 1.3 | 20.8 | 3.36 |
| $5M to $15M | 67 | 39% | -8.8 | 4.5 | 64.4 | 1.43 |
| $15M to $40M | 24 | 33% | -14.6 | 5.4 | 82.4 | 1.36 |

Two plans on 12 more seeds, 2601 to 2612:

| Plan | Cash, median | P10 to P90 | Worth, median, 0.9 | Worth, median | P10 to P90 | Grew | First film pays | First five pay together | Lowest cash, P10 | Largest cost, median |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 58.9 | 16.0 to 131 | 89.1 | 148 | 24.7 to 278 | 100% | 58% | 100% | 4.6 | 9.8 |
| Bigger mainstream | 20.5 | 2.4 to 140 | 13.3 | 34.4 | 2.1 to 245 | 75% | 67% | 83% | 2.1 | 4.5 |

How far trust carries, small horror only, median worth over 6 and then 12 careers: 147 and 89 in 0.9, 96 and 150 with none, 217 and 148 at what was chosen (0.45), 521 and 190 at what was tried first (0.8).

## Easy, Normal and Hard

Median cash after five years by plan, $M, 4 seeds, 2401 to 2404.

| Plan | Easy, $15M | Normal, $10M | Hard, $5M |
| --- | --- | --- | --- |
| Low-budget horror | 80.3 | 124 | 37.6 |
| Feel-good romcoms | 292 | 175 | 16.0 |
| Diversified indie | 174 | 14.1 | 17.2 |
| Prestige dramas | 49.1 | 32.0 | 52.5 |
| Talent discovery | 35.9 | 43.2 | 30.7 |
| Franchise builder | 67.9 | 94.6 | 86.2 |
| Bigger mainstream | 76.8 | 25.9 | 9.8 |
| Self-releaser | 104 | 160 | 44.2 |

None closed. With four careers a row can be out of order by luck. Films under $5M lost money 33%, 32% and 40% of the time.

## Festivals

The same 48 finished films sent to a festival or released at once, over 12 worlds. 22 were turned down. Of the 26 shown, 13 played to a strong room, 7 to a warm one, 5 to a mixed one and 1 to a cool one. Going left the producer better off in 20 of 48. The middle difference is a loss of $25,000 and the average a gain of $0.9M, because a few gained a great deal: the best $47M, the worst a loss of $13M. A comedy of ordinary quality was better off in 3 of 12.

## The same film twice

16 pairs each.

| Decision | 0.9 | 0.10 | P10 to P90 |
| --- | --- | --- | --- |
| Nothing like it lately, against plenty | x1.95 | x2.07 | 1.51 to 3.67 |
| The same, small film | x1.89 | x1.92 | 1.03 to 3.51 |
| Campaign promises the film it is, against one it is not | x1.59 | x1.68 | 1.35 to 2.07 |
| A film people love (90) against a fair one (70) | x2.54 | x2.16 | 1.73 to 3.86 |
| Sequel with one loved lead recast | x0.78 | x0.77 | 0.72 to 0.85 |
| Sequel with everybody recast | x0.55 | x0.57 | 0.51 to 0.66 |

More money for the same film, craft held still, net for each extra dollar at the middle of 16 pairs:

| How much it spends against what the story needs | Small | Mid-size | Epic |
| --- | --- | --- | --- |
| From 1 to 1.4 times | -0.54, x1.12 gross | -0.65, x1.31 | -0.87, x1.11 |
| 1.4 to 2 | -0.96, x1.01 | -0.90, x1.11 | -0.96, x1.05 |
| 2 to 4 | -1.00, x1.00 | -1.00, x1.03 | -1.00, x1.02 |

Money buys an audience where the story has a use for it, and even there it pays back in a minority of cases. Spending more never pays by itself.

## Market research

How often each Marketing level gives the word the market would give, how often it is one word out, and how often further. 3 seeds of two years.

| Marketing | Demand, a genre, 0.9 | 0.10 | Competition, a genre, 0.9 | 0.10 |
| --- | --- | --- | --- | --- |
| None | 63%, 33%, 4% | 74%, 25%, 1% | 28%, 53%, 19% | 46%, 53%, 1% |

Exactly right, worldwide, by level from none to World-class: demand 74, 82, 87, 97, 100 and 100%, competition 46, 77, 82, 89, 89 and 100%.

## Still short

- **Six careers a plan is a small sample,** and four by difficulty is smaller. One lucky film moves them.
- **Small horror is still the kindest start,** and growth may still be too kind.
- **There are still about 18 films a year past $500M,** where 2023 and 2025 had 12 and 13. The brief asked for that to be left alone.
- **Rivals' series are safer than the player's.** Resting them helps rivals too.
- **"Bigger mainstream" seldom gets to large films** in six years. A studio that starts with $10M has to earn them.


# The 0.9 tables

What changed in the 0.9 economy, how it was measured, and what still falls short. Rules and sources are explained in [SIMULATION.md](SIMULATION.md). Industry tables, test counts and speed are in [TESTING.md](TESTING.md). What the sprint asked for is in [SPRINT_8.md](SPRINT_8.md). The 0.8 figures are the "before" columns here.

## In short

- **Small and middle films are worth making again.** Once a world has settled, films from $5M to $15M lose money 43% of the time, from 60%, and from $15M to $40M 39%, from 51%. That is about where 0.7 had them. The worst films still lose nearly everything.
- **The biggest films did not get safer.** A film over $100M loses money one time in four, as before, and its worst cases are as deep.
- **$2B is possible and rare.** About one film every three years passes it, from one every twelve. About five a year pass $1B. Fewer films pass $100M and $250M than before.
- **Films nobody wanted are fewer.** Rivals send 13 unwanted films a year to a digital service, from 20, and now make one or two a year on purpose for one.
- **Series wear out.** In the first years few lose money. After 25 years about one in six does.
- **Studios grow faster.** Seven of the eight fixed plans end six years ahead of 0.8, the best of them with several times as much, and prestige dramas end level. Learning players split: some reach the top and 10 of 36 end eight years smaller than they began, from 16. Growth is the part most worth watching once real people play.

## How it was measured

- **Industry with no player:** 32 worlds of 8 years, seeds 3001 to 3032, the same seeds in both versions. Then 32 worlds never looked at while tuning, seeds 5001 to 5032, run once the rules were set and again after the last change to them. Four worlds of 30 years, 2201 to 2204, beside four of 25 years in 0.8.
- **Automated players:** eight fixed plans, 12 seeds each for six years. Three plans that change with what they learn, 12 seeds each for eight years in both versions. Easy and Hard. Larger starting studios. Careers of 15 and 25 years.
- **Paired films:** the same film in the same world, with one thing changed (`scripts/effects.ts`, `scripts/series.ts`, `scripts/routes.ts`, `scripts/spend.ts`).

The last change to the rules made the offer to widen a slow release smaller. The worlds of 8 and 30 years, the fixed plans and the learning players were all run again after it. The worlds barely moved. Single plans moved both ways, by as much as they do between sets of seeds. Careers of 15 and 25 years, larger studios, one-kind plans and the two other difficulties are from just before it. Slow releases are 2% of the films in the long careers.

A changed number reshuffles every world, so the same seed does not hold the same films. Compare the tables, not single films. With twelve careers a plan's median can move by half without meaning anything.

"Cost" below is production without marketing. "Net" is what the producer ends with after everything: theatres' share, distributor's fee, marketing, people, production, and the first home release. "Loses" means net below zero. A film can pass its cost in ticket sales and still lose money. Films that went straight to digital are left out unless a column says so.

There are two questions here and they are answered apart. Whether the industry around the player looks believable is one. Whether a studio is worth running is the other. A good answer to one says nothing about the other.

# Is the industry believable?

## How many films get far

A year, mean with lowest and highest, years 1 to 7.

| Worldwide past | $100M | $250M | $500M | $800M | $1B | $2B |
| --- | --- | --- | --- | --- | --- | --- |
| 0.8 | 61.2 (42 to 77) | 38.3 (23 to 51) | 19.8 (7 to 29) | 8.5 (3 to 14) | 4.5 (0 to 10) | 0.08 (0 to 1) |
| **0.9** | 56.5 (40 to 77) | 34.1 (19 to 46) | 18.5 (11 to 29) | 8.7 (3 to 16) | 5.2 (1 to 10) | 0.29 (0 to 2) |
| 0.9, fresh worlds | 55.9 (42 to 76) | 34.0 (22 to 47) | 18.6 (9 to 27) | 8.9 (2 to 16) | 5.2 (1 to 11) | 0.33 (0 to 3) |
| Published, 2023 and 2025 | 67 and 56 | 33 and 23 | 12 and 13 | | 2 and 4 | 0 and 1 |

Published counts are from the lists named in [SIMULATION.md](SIMULATION.md): Box Office Mojo for 2023 and The Numbers for films released in 2025. They are for comparison. Nothing in the game aims at them.

The highest film in the 64 worlds took $3.66B, and in 30-year worlds $2.57B. Films past $500M take 36% of their money at home and 72% are originals. No genre holds a monopoly on them.

## How far films go, by production budget

Net in $M. "Settled" counts only years 4 to 8, when what a rival releases was also planned under the new rules: every world starts with the same films already under way. "Net per $" is all the net in a row divided by all its production cost.

| Budget | | Films | Loses | Loses, settled | P5 | P10 | P25 | P50 | P75 | P90 | P95 | P99 | Worst | Best | Net per $ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | 0.8 | 12,362 | 48% | 59% | -2.8 | -2.2 | -1.4 | 0.2 | 4.4 | 15.4 | 27.5 | 78.5 | -21.8 | 392 | 2.21 |
|  | **0.9** | 10,350 | 36% | 41% | -2.5 | -1.8 | -0.9 | 1.4 | 7.3 | 21.1 | 36.1 | 103 | -13.8 | 422 | 3.27 |
|  | 0.9, fresh worlds | 10,549 | 36% | 40% | -2.5 | -1.9 | -0.9 | 1.4 | 7.9 | 21.9 | 39.2 | 106 | -10.0 | 397 | 3.39 |
| $5M to $15M | 0.8 | 3,335 | 49% | 60% | -12.1 | -10.4 | -6.2 | 0.2 | 18.1 | 55.1 | 93.5 | 269 | -31.4 | 1,078 | 1.74 |
|  | **0.9** | 2,957 | 37% | 43% | -10.8 | -8.7 | -3.8 | 5.1 | 27.8 | 68.1 | 116 | 341 | -32.9 | 998 | 2.44 |
|  | 0.9, fresh worlds | 2,952 | 38% | 44% | -11.4 | -9.1 | -3.9 | 5.2 | 26.8 | 70.5 | 115 | 332 | -19.6 | 989 | 2.50 |
| $15M to $40M | 0.8 | 10,442 | 44% | 51% | -23.6 | -19.5 | -12.7 | 5.5 | 49.6 | 134 | 213 | 426 | -55.5 | 1,153 | 1.60 |
|  | **0.9** | 8,350 | 35% | 39% | -21.8 | -17.2 | -8.0 | 16.1 | 68.7 | 164 | 264 | 484 | -58.8 | 1,027 | 2.21 |
|  | 0.9, fresh worlds | 8,397 | 35% | 39% | -21.4 | -17.1 | -7.8 | 16.5 | 67.6 | 162 | 261 | 503 | -62.8 | 1,037 | 2.21 |
| $40M to $100M | 0.8 | 8,075 | 33% | 38% | -63.2 | -50.7 | -19.8 | 51.4 | 181 | 336 | 460 | 756 | -111 | 1,460 | 1.61 |
|  | **0.9** | 7,001 | 30% | 34% | -59.2 | -45.6 | -12.1 | 60.5 | 193 | 378 | 524 | 848 | -98.4 | 1,718 | 1.87 |
|  | 0.9, fresh worlds | 6,800 | 30% | 33% | -59.1 | -45.2 | -11.1 | 60.7 | 193 | 377 | 519 | 840 | -99.4 | 1,501 | 1.86 |
| Over $100M | 0.8 | 5,130 | 25% | 26% | -106 | -78.5 | 2.7 | 143 | 324 | 534 | 682 | 996 | -240 | 1,546 | 1.27 |
|  | **0.9** | 4,528 | 26% | 26% | -107 | -81.4 | -3.5 | 145 | 359 | 621 | 823 | 1,196 | -220 | 2,741 | 1.39 |
|  | 0.9, fresh worlds | 4,477 | 24% | 24% | -104 | -76.6 | 8.7 | 162 | 368 | 627 | 830 | 1,266 | -227 | 2,155 | 1.46 |
| All | 0.8 | 39,344 | 41% | 47% | -43.1 | -20.5 | -3.1 | 3.2 | 61.3 | 229 | 363 | 686 | -240 | 1,546 | 1.46 |
|  | **0.9** | 33,186 | 33% | 37% | -39.9 | -17.9 | -1.5 | 7.9 | 76.3 | 258 | 416 | 814 | -220 | 2,741 | 1.71 |
|  | 0.9, fresh worlds | 33,175 | 33% | 36% | -38.5 | -16.8 | -1.5 | 8.2 | 77.1 | 258 | 420 | 815 | -227 | 2,155 | 1.75 |

P99 rests on the best 30 to 120 films in each row, and "Best" and "Worst" on one. Read them as direction. The fresh worlds agree with the others to within about a point everywhere, so the numbers were not fitted to their seeds.

The first three years look alike in both versions, because the films were already on their way. The change arrives in year four, when 0.8's rivals had filled the calendar and 0.9's have not.

## By kind of film

| Genre | | Films a year | Share of domestic gross | Median gross | P95 gross | Loses | Net P50 | Straight to digital a year | Net per $, digital |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Action | 0.8 | 30.8 | 24.0% | 150 | 967 | 36% | 17.3 | 1.3 | -0.64 |
|  | **0.9** | 30.3 | 26.7% | 145 | 1,036 | 32% | 20.3 | 1.3 | -0.49 |
|  | 0.9, fresh worlds | 28.3 | 25.8% | 152 | 1,043 | 31% | 23.3 | 1.2 | -0.45 |
| Comedy | 0.8 | 22.1 | 16.6% | 41.5 | 682 | 41% | 2.8 | 5.8 | -0.42 |
|  | **0.9** | 17.8 | 15.7% | 53.4 | 735 | 33% | 7.2 | 4.9 | -0.27 |
|  | 0.9, fresh worlds | 17.7 | 15.3% | 51.5 | 746 | 32% | 7.9 | 4.6 | -0.23 |
| Drama | 0.8 | 36.2 | 16.2% | 23.9 | 575 | 48% | 0.2 | 16.2 | -0.62 |
|  | **0.9** | 27.7 | 15.1% | 34.9 | 613 | 37% | 3.3 | 11.7 | -0.49 |
|  | 0.9, fresh worlds | 28.7 | 15.9% | 34.9 | 626 | 38% | 3.0 | 12.3 | -0.50 |
| Horror | 0.8 | 21.3 | 11.7% | 34.8 | 668 | 38% | 3.3 | 8.9 | -0.49 |
|  | **0.9** | 18.5 | 12.2% | 45.1 | 754 | 31% | 6.5 | 7.5 | -0.35 |
|  | 0.9, fresh worlds | 19.1 | 11.9% | 42.7 | 719 | 30% | 6.3 | 7.7 | -0.35 |
| Science fiction | 0.8 | 18.1 | 17.8% | 143 | 1,080 | 35% | 18.5 | 1.6 | -0.56 |
|  | **0.9** | 15.5 | 17.5% | 149 | 1,211 | 29% | 25.6 | 1.2 | -0.41 |
|  | 0.9, fresh worlds | 16.4 | 18.1% | 149 | 1,191 | 30% | 24.7 | 1.5 | -0.41 |
| Musical | 0.8 | 10.3 | 8.0% | 46.8 | 882 | 39% | 4.2 | 3.1 | -0.49 |
|  | **0.9** | 8.2 | 7.0% | 47.3 | 967 | 30% | 7.1 | 2.6 | -0.37 |
|  | 0.9, fresh worlds | 8.5 | 7.5% | 47.7 | 1,010 | 30% | 7.8 | 2.6 | -0.39 |
| Thriller | 0.8 | 13.2 | 5.6% | 25.5 | 601 | 47% | 0.6 | 5.1 | -0.45 |
|  | **0.9** | 10.6 | 5.7% | 37.0 | 623 | 37% | 4.1 | 4.4 | -0.24 |
|  | 0.9, fresh worlds | 9.8 | 5.4% | 37.1 | 645 | 38% | 4.1 | 3.9 | -0.28 |
| Documentary | 0.8 | 1.8 | 0.2% | 5.0 | 55.4 | 41% | 0.3 | 6.8 | -0.53 |
|  | **0.9** | 1.0 | 0.1% | 6.3 | 64.1 | 31% | 0.7 | 5.5 | -0.42 |
|  | 0.9, fresh worlds | 1.0 | 0.1% | 5.8 | 66.4 | 34% | 0.4 | 5.5 | -0.40 |

Documentaries were left alone on purpose. They lose less often than in 0.8 for the same reason every small film does, and there are few of them: read that row as direction.

## By how good the whole package was

Craft, crowd appeal, idea, campaign and date together, gross as a multiple of production cost. Before / after.

| Package | Films | P5 | P50 | P95 | P99 | Loses | Net P50, $M |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Weak film | 2,601 / 2,026 | 0.1 / 0.1 | 1.4 / 2.1 | 12.1 / 13.3 | 22.7 / 26.8 | 77% / 68% | -1.5 / -1.3 |
| Ordinary film | 20,392 / 16,646 | 0.1 / 0.2 | 2.4 / 3.1 | 16.6 / 19.7 | 36.2 / 39.4 | 52% / 43% | -0.3 / 1.4 |
| Good film, poorly placed | 979 / 1,273 | 0.2 / 0.4 | 4.7 / 5.2 | 28.1 / 33.9 | 67.0 / 71.9 | 29% / 23% | 4.6 / 5.1 |
| Good film, fairly placed | 3,032 / 3,321 | 0.3 / 0.5 | 4.7 / 5.6 | 43.1 / 48.9 | 126.2 / 129.0 | 28% / 21% | 5.6 / 13.2 |
| Good film, strongly placed | 9,899 / 7,790 | 0.6 / 0.8 | 4.1 / 4.3 | 16.2 / 18.3 | 30.5 / 33.4 | 23% / 18% | 55.2 / 71.8 |
| Exceptional whole package | 2,441 / 2,130 | 1.6 / 1.8 | 6.7 / 7.0 | 24.5 / 25.3 | 45.4 / 50.6 | 6% / 5% | 227 / 256 |

## Ways out

Films a year by rivals, and how many of them lost money.

| | Wide | Limited | Platform | Event | Digital, meant for it | Digital, sold for more than nothing | Digital, unwanted |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0.8 | 54.5 (27%) | 95.5 (50%) | 1.6 (0%) | 2.1 (36%) | 0 | 28.7 (73%) | 20.0 (87%) |
| **0.9** | 47.3 (25%) | 78.3 (39%) | 2.7 (2%) | 1.4 (21%) | 1.6 (51%) | 25.0 (66%) | 12.6 (79%) |
| 0.9, fresh worlds | 46.6 (24%) | 78.6 (39%) | 2.8 (3%) | 1.5 (28%) | 1.5 (56%) | 24.9 (66%) | 12.9 (80%) |

A platform film that rivals make is a good one by selection, which is why so few lose money. The paired table below shows what the route itself does.

## Series against originals

Films that cost over $100M. Net in $M.

| | Films | Loses | P1 | P5 | P50 | P95 | Worst | Best |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Series, 0.8 | 1,406 | 5% | -57.3 | -1.7 | 256 | 771 | -206 | 1,437 |
| Original, 0.8 | 3,724 | 32% | -155 | -114 | 86.8 | 648 | -240 | 1,546 |
| Series, **0.9** | 1,401 | 7% | -83.6 | -17.3 | 270 | 885 | -159 | 2,741 |
| Original, **0.9** | 3,127 | 34% | -166 | -116 | 83.9 | 785 | -220 | 2,065 |
| Series, 0.9, fresh worlds | 1,401 | 6% | -86.5 | -9.4 | 266 | 856 | -167 | 2,155 |
| Original, 0.9, fresh worlds | 3,076 | 32% | -159 | -114 | 100 | 809 | -227 | 1,945 |

Eight years is too short for most series to wear out. All series films in worlds of 30 years:

| Years | 1 to 4 | 5 to 9 | 10 to 14 | 15 to 19 | 20 to 24 | 25 to 30 |
| --- | --- | --- | --- | --- | --- | --- |
| Series films | 62 | 336 | 552 | 713 | 882 | 1115 |
| Loses | 6% | 7% | 14% | 12% | 12% | 16% |
| Median net | 359 | 234 | 176 | 155 | 147 | 98.0 |

The worst lost $226M. How well a chapter is received still decides most of it: of those critics gave less than 30, about four in ten lost money, and of those above 75, 4%.

The danger is easier to see by holding the film still. `scripts/series.ts` gives one $260M film to a series in different health, average worldwide gross in $M over four worlds, with how many of the four lost money:

| | A very good film (76) | A fair one (60) | A poor one (46) |
| --- | --- | --- | --- |
| Healthy series | 1,626, none | 648, all | 488, all |
| Tired series | 942, two | 364, all | 269, all |
| Burned audience | 735, three | 286, all | 205, all |
| No series, an original | 1,052, two | 287, all | 188, all |

A $260M film that is only fair now loses money even in a healthy series. The worst here lost $356M.

## Rivals and their cash

| | 0.8, 25 years | 0.9, 30 years |
| --- | --- | --- |
| Films in theatres, low to high | 130 to 196 | 108 to 163 |
| Median rival's cash | $162M | $179M |
| Richest rival's cash | $9.0B | $6.2B |
| Lost money | 49% | 40% |
| Studios closed | 0 | 0 |
| Craft, first, middle and last year | 67.6, 70.5, 70.3 | 67.7, 70.3, 70.1 |

Owners take what is left once the films under way and the next ones are covered, so cash no longer grows in a straight line. The richest still holds a great deal, and it is the company that makes 25 films a year.

# Is a studio worth running?

## Player strategies

Normal start of $10M, six years, 12 seeds, 2101 to 2112. Money in $M. "Worth" is cash plus library, franchises and scripts, less debt. No studio closed or needed rescuing. The 0.8 worth is the one published for the same plans and seeds.

| Plan | Cash, median | P10 to P90 | Worth, median, 0.8 | Worth, median | P10 to P90 | Grew | First film pays | First five pay together | Lowest cash, P10 | Largest cost, median |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror | 76.0 | 30.3 to 123 | 28.9 | 174 | 34.7 to 542 | 12 of 12 | 6 of 12 | 11 of 12 | 4.9 | 8.3 |
| Feel-good romcoms | 55.9 | 17.2 to 190 | 48.0 | 74.3 | 29.0 to 230 | 12 of 12 | 9 of 12 | 12 of 12 | 4.2 | 11.8 |
| Diversified indie | 188 | 85.1 to 684 | 60.8 | 546 | 170 to 1,337 | 12 of 12 | 8 of 12 | 12 of 12 | 4.5 | 22.7 |
| Prestige dramas | 22.7 | 7.4 to 50.1 | 32.9 | 32.8 | 9.6 to 60.8 | 10 of 12 | 5 of 12 | 11 of 12 | 3.5 | 3.0 |
| Talent discovery | 93.8 | 45.4 to 178 | 61.6 | 123 | 60.6 to 224 | 12 of 12 | 7 of 12 | 11 of 12 | 4.7 | 14.8 |
| Franchise builder | 65.3 | 19.0 to 157 | 28.8 | 164 | 24.2 to 277 | 12 of 12 | 7 of 12 | 12 of 12 | 3.7 | 7.7 |
| Bigger mainstream | 33.2 | 3.1 to 124 | 21.3 | 61.9 | 3.2 to 277 | 10 of 12 | 4 of 12 | 10 of 12 | 2.1 | 3.5 |
| Self-releaser | 43.1 | 14.8 to 321 | 19.6 | 56.1 | 21.4 to 408 | 11 of 12 | 10 of 12 | 12 of 12 | 4.4 | 3.0 |

Making several kinds of film did best by a long way. Among the plans that keep to one idea, the range inside each is wider than the distance between them. What each size of film did for these players:

| Cost | Films | Loses | P10 | P50 | P90 | Worst | Best | Past $100M |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | 1,564 | 34% | -1.3 | 0.9 | 20.4 | -4.6 | 234 | 4% |
| $5M to $15M | 175 | 39% | -9.1 | 4.6 | 66.0 | -14.5 | 318 | 22% |
| $15M to $40M | 94 | 48% | -13.1 | 1.5 | 156 | -26.7 | 480 | 30% |

### Players that learn

Three plans that change what they make by what worked, and three simple ones that never change size, eight years, 12 seeds, 4101 to 4112. 0.8 was measured for the first three.

| Plan | | Cash, median | P10 to P90 | Worth, median | P10 to P90 | Grew | First film pays | First five pay together | Lowest cash, P10 | Largest cost, median |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Learner, careful | 0.8 | 23.9 | 1.0 to 96.2 | 44.0 | 1.2 to 187 | 8 of 12 | 9 of 12 | 9 of 12 | 0.8 | 3.1 |
|  | **0.9** | 28.1 | 0.8 to 199 | 104 | 1.9 to 564 | 9 of 12 | 6 of 12 | 8 of 12 | 0.6 | 3.2 |
| Learner, ambitious | 0.8 | 14.7 | 2.2 to 108 | 27.4 | 1.6 to 208 | 8 of 12 | 9 of 12 | 12 of 12 | 1.3 | 5.4 |
|  | **0.9** | 115 | 34.9 to 607 | 311 | 109 to 1,846 | 11 of 12 | 7 of 12 | 11 of 12 | 2.8 | 14.8 |
| Learner, craft first | 0.8 | 2.1 | 1.0 to 19.3 | 3.6 | 1.3 to 29.7 | 4 of 12 | 8 of 12 | 9 of 12 | 0.8 | 2.9 |
|  | **0.9** | 5.5 | 1.0 to 218 | 8.2 | 1.1 to 283 | 6 of 12 | 9 of 12 | 10 of 12 | 0.9 | 4.0 |
| Same film every time | **0.9** | 40.2 | 13.1 to 98.4 | 51.2 | 18.5 to 129 | 11 of 12 | 8 of 12 | 12 of 12 | 4.8 | 2.5 |
| Same money, one genre | **0.9** | 204 | 56.0 to 275 | 246 | 71.8 to 326 | 12 of 12 | 9 of 12 | 12 of 12 | 5.0 | 3.5 |
| Same money, five genres | **0.9** | 91.6 | 23.9 to 538 | 120 | 32.6 to 661 | 11 of 12 | 7 of 12 | 12 of 12 | 4.7 | 4.2 |

What each size of film did for the three that change:

| Cost | Films | Loses | P10 | P50 | P90 | Worst | Best | Past $100M |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | 561 | 38% | -1.6 | 0.6 | 20.4 | -4.9 | 238 | 5% |
| $5M to $15M | 46 | 26% | -3.9 | 6.1 | 95.0 | -12.5 | 193 | 24% |
| $15M to $40M | 121 | 26% | -9.6 | 21.7 | 125 | -26.0 | 705 | 50% |
| $40M to $100M | 25 | 20% | -27.3 | 43.4 | 235 | -47.9 | 553 | 84% |
| Over $100M | 13 | 62% | -74.9 | -28.3 | 146 | -80.5 | 218 | 54% |

Careers that end smaller than they began fell from 16 of 36 to 10. The poorest tenth is as poor as before: what changed is how far a studio that finds its feet can go. In 0.8 these three made 40 films over $5M between them and lost money on half. In 0.9 they made 205 and lost money on just over a quarter, better than rivals do, because they wait until they can afford one and pick it well. Their films over $100M failed 8 times in 13. The plan that spends everything on craft and nothing on being known fails most often.

A studio that only ever makes small horror films in many themes did well here, worth $246M at the middle and always growing. The mixed plan above did better still and can lose, but horror is the kindest place to start, and that is worth watching.

### When a studio gets somewhere

Careers that reached each step and the middle year it happened, out of 12 for each plan. "Paid" is the first film of that size that made money.

| Plan | A $5M film | Paid | A $15M film | Paid | A $40M film | Paid | First past $100M worldwide | First past $500M |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Low-budget horror, 6 years | 7 (4.6) | 4 | 1 (5.6) | 0 | 0 | 0 | 7 (4.8) | 0 |
| Feel-good romcoms | 8 (4.4) | 7 | 4 (5.5) | 2 | 0 | 0 | 7 (4.2) | 0 |
| Diversified indie | 11 (4.0) | 11 | 10 (4.3) | 9 | 1 (5.7) | 0 | 10 (2.5) | 3 (4.7) |
| Prestige dramas | 1 (3.1) | 1 | 1 (3.1) | 1 | 1 (4.9) | 1 | 4 (4.2) | 1 (3.2) |
| Talent discovery | 11 (4.9) | 6 | 6 (5.3) | 4 | 0 | 0 | 10 (2.9) | 0 |
| Franchise builder | 7 (4.4) | 5 | 2 (4.8) | 1 | 0 | 0 | 5 (5.0) | 0 |
| Bigger mainstream | 6 (4.9) | 3 | 3 (5.0) | 2 | 0 | 0 | 4 (4.0) | 0 |
| Self-releaser | 5 (4.4) | 4 | 4 (5.0) | 4 | 0 | 0 | 5 (1.0) | 1 (5.2) |
| Learner, careful, 8 years | 4 (5.4) | 3 | 3 (5.3) | 3 | 2 (5.7) | 1 | 5 (3.8) | 1 (4.3) |
| Learner, ambitious | 9 (6.3) | 8 | 6 (4.8) | 6 | 2 (4.8) | 2 | 8 (3.9) | 1 (4.1) |
| Learner, craft first | 3 (3.1) | 3 | 3 (3.9) | 3 | 2 (6.4) | 2 | 5 (1.4) | 2 (4.4) |
| Same film every time | 0 | 0 | 0 | 0 | 0 | 0 | 3 (3.0) | 0 |
| Same money, one genre | 0 | 0 | 0 | 0 | 0 | 0 | 9 (3.9) | 0 |
| Same money, five genres | 4 (5.0) | 4 | 0 | 0 | 0 | 0 | 8 (4.3) | 0 |

Four of the plans never start a series, and all four had careers that reached a $15M film. A series is a help and not the only way up.

### One kind of film and nothing else

Six seeds, 2501 to 2506, six years, Normal.

| Plan | Worth, median, 0.8 | Worth, median | P10 to P90 | Largest cost, median | First film pays | Lowest cash, P10 | Grew |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Only documentaries | 14.4 | 19.2 | 11.0 to 61.3 | 1.1 | 3 of 6 | 4.8 | 6 of 6 |
| Only musicals | 95.9 | 120 | 9.4 to 684 | 10.1 | 5 of 6 | 4.6 | 5 of 6 |
| Only middle budgets | 7.7 | 10.9 | 2.7 to 505 | 7.2 | 4 of 6 | 2.8 | 4 of 6 |

Under $5M these films lost money 47% of the time. Documentaries are a modest living, a small part of what a mixed slate makes. The musical row is a gamble with a long tail, as in 0.8, and six careers cannot say more. A small studio that insists on films it cannot yet afford still mostly stands still.

### Easy and Hard

Eight plans, five years, 4 seeds, 2401 to 2404.

| Difficulty | Median cash by plan, lowest to highest, $M | Plans that grew in at least half the worlds | Careers that grew | First film pays |
| --- | --- | --- | --- | --- |
| Easy, $15M | 25.7 (bigger mainstream) to 98.7 (feel-good romcoms) | 8 of 8 | 30 of 32 | 19 of 32 |
| Hard, $5M | 10.0 (bigger mainstream) to 42.0 (diversified indie) | 8 of 8 | 25 of 32 | 22 of 32 |

In 0.8 the medians ran from $3.1M to $79.1M on Easy and from $2.4M to $32.4M on Hard. Films under $5M lost money 31% of the time on Easy and 35% on Hard. In 0.9 difficulty changed money and nothing else.

### Larger studios

Three years played honestly, then cash and standing set to the stage, then five years. 4 seeds, 4201 to 4204. Real games never start here. Money in $M.

| Start | Plan | Cash, median | Worth, median | P10 to P90 | Films, median |
| --- | --- | --- | --- | --- | --- |
| Emerging, $30M | Diversified indie | 182 | 557 | 196 to 823 | 24 |
|  | Learner, careful | 122 | 351 | 39.1 to 778 | 16 |
|  | Learner, ambitious | 286 | 873 | 482 to 1,206 | 16 |
| Established, $150M | Bigger mainstream | 395 | 963 | 489 to 1,903 | 16 |
|  | Learner, careful | 504 | 1,016 | 562 to 1,888 | 22 |
|  | Learner, ambitious | 602 | 1,493 | 1,292 to 3,028 | 24 |
| Major, $1.1B | Franchise builder | 1,741 | 4,005 | 3,829 to 4,356 | 48 |
|  | Learner, careful | 3,121 | 5,937 | 3,402 to 8,216 | 52 |
|  | Learner, ambitious | 2,954 | 5,932 | 5,512 to 6,312 | 50 |

What a major studio's films did:

| Cost | Films | Loses | P10 | P50 | P90 | Worst | Best | Past $100M |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | 37 | 14% | -0.2 | 9.7 | 58.8 | -3.0 | 96.7 | 11% |
| $5M to $15M | 35 | 29% | -5.1 | 12.9 | 89.4 | -9.1 | 243 | 29% |
| $15M to $40M | 212 | 32% | -14.3 | 19.3 | 116 | -29.4 | 668 | 46% |
| $40M to $100M | 176 | 24% | -32.5 | 61.9 | 267 | -72.2 | 868 | 79% |
| Over $100M | 145 | 37% | -67.3 | 33.6 | 341 | -137 | 794 | 89% |

The largest films are the riskiest thing a major studio makes and the only size where more than a third fail. No start was enough to be past failing with one film, and none was close to closing.

### Long careers

Normal start, four seeds for each, 4101 to 4104 for 15 years and 4301 to 4304 for 25. Money in $M.

| Years | Plan | Cash, lowest | Cash, median | Cash, highest | Worth, median | Largest cost, median | Films, median | Grew |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 15 | Learner, careful | 0.9 | 811 | 7,951 | 1,678 | 74.6 | 48 | 2 of 4 |
|  | Learner, ambitious | 6.5 | 1,292 | 2,324 | 2,496 | 126 | 86 | 3 of 4 |
| 25 | Learner, careful | 2.4 | 6,670 | 16,091 | 10,003 | 183 | 180 | 3 of 4 |
|  | Learner, ambitious | 12,610 | 18,073 | 33,354 | 26,266 | 261 | 243 | 4 of 4 |

What the films of these careers did, 15 years first and then 25:

| Cost | Films | Loses | P10 | P50 | P90 | Worst | Best | Past $100M |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | 190 | 35% | -1.5 | 1.3 | 33.0 | -5.2 | 206 | 6% |
| $5M to $15M | 62 | 16% | -2.9 | 20.4 | 60.5 | -12.9 | 198 | 19% |
| $15M to $40M | 198 | 22% | -11.8 | 39.5 | 147 | -26.7 | 399 | 55% |
| $40M to $100M | 79 | 35% | -32.1 | 28.3 | 261 | -66.1 | 562 | 70% |
| Over $100M | 56 | 52% | -84.7 | -6.2 | 258 | -126 | 1,248 | 84% |

| Cost | Films | Loses | P10 | P50 | P90 | Worst | Best | Past $100M |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Under $5M | 361 | 36% | -1.8 | 1.2 | 29.6 | -5.6 | 271 | 4% |
| $5M to $15M | 128 | 14% | -2.3 | 20.7 | 95.1 | -6.7 | 297 | 34% |
| $15M to $40M | 484 | 17% | -9.3 | 50.8 | 173 | -27.8 | 548 | 58% |
| $40M to $100M | 306 | 11% | -5.7 | 112 | 309 | -65.5 | 607 | 87% |
| Over $100M | 356 | 26% | -76.2 | 115 | 450 | -218 | 1,144 | 94% |

The path is long and forked. A $40M film came after 7 years at the median in the 15-year careers that got there and after 11 to 17 in the others, and four careers of sixteen never left the start. After that, money stops being the difficulty: by year 25 a studio that made it can hold several times what the richest rival does, and its middle films fail less than half as often as a rival's. A program that never tires of picking the best script, people and week is better at this than most people will be. The brief asked for success not to be punished, and it is not. Whether the last ten years still hold any tension is an open question.

In 0.7 the same two plans had medians of $201M and $4,033M after 15 years on other seeds.

# What decides a film

## Which way out suits which film

`scripts/routes.ts` sells or opens the same film every way, 20 times over four worlds with nothing changed but luck. Middle profit in $M after production, marketing and fees, and how many of the 20 lost money. The studio releases them itself. Only the action film has a cast people know.

| Film | Cost, $M | Service | Event | Limited | Platform | Wide |
| --- | --- | --- | --- | --- | --- | --- |
| Concert film, loved by its crowd | 2.0 | **-0.4** | -1.9, 16 | -2, 17 | -0.9, 14 | -4.2, 18 |
| Political documentary, good reviews | 1.5 | **-0.4** | -2.1, 20 | -2.1, 20 | -1.5, 20 | -3.6, 20 |
| Dance musical, fair reviews | 15.0 | **-6.6** | -11.2, 17 | -15.4, 18 | -13.2, 18 | -28, 19 |
| Prestige drama, 93% critics | 9.0 | 0.4 | -4.9, 13 | 5.5, 7 | **27**, 0 | -4.5, 12 |
| Ordinary horror | 4.0 | **-2.5** | -5.5, 20 | -5.4, 20 | -4.3, 20 | -9.5, 20 |
| Ordinary romantic comedy | 25.0 | **-16.3** | -31, 19 | -27, 18 | -25, 19 | -51, 19 |
| Large action film, known cast | 60.0 | no offer | 2.8, 10 | **147**, 0 | 125, 2 | 120, 3 |

Middle worldwide gross, $M:

| Film | Event | Limited | Platform | Wide |
| --- | --- | --- | --- | --- |
| Concert film, loved by its crowd | 2.6 | 2.5 | 3.5 | 1.7 |
| Political documentary, good reviews | 0.4 | 0.3 | 0.4 | 0.2 |
| Dance musical, fair reviews | 29 | 18.5 | 17.3 | 24 |
| Prestige drama, 93% critics | 21 | 47 | 106 | 44 |
| Ordinary horror | 1.1 | 1.5 | 0.8 | 1.4 |
| Ordinary romantic comedy | 15.8 | 26 | 16.6 | 27 |
| Large action film, known cast | 239 | 606 | 546 | 688 |

A slow release is right for a film that critics and audiences talk about, and it risks the least money where nobody is sure. It is not the way to open everything. The large action film takes the most when it opens wide, $154M on average against $116M, and holds its own in a limited release. The dance film does best on a few nights only, and a service is the smallest loss for five of these seven. While this table was being made the slow release won nearly every row, because circuits offered too many screens at the first good sign. What they offer at once is now about half as large.

## What a score is worth

The same film with only the audience's appeal changed, 24 pairs over four kinds of film.

| Audience score | 0.8, median | 0.9, median | P10 to P90 |
| --- | --- | --- | --- |
| 8 to 8.1 | x1.03 | x1.04 | 1.03 to 1.09 |
| 8.4 to 8.5 | x1.03 | x1.04 | 1.02 to 1.17 |
| 8.5 to 9.4 | x1.18 | x1.25 | 1.17 to 2.69 |
| 7 to 9 | x1.87 | x2.35 | 1.76 to 10.50 |
| 6 to 7 | x1.48 | x1.52 | 1.33 to 1.79 |
| 7 to 8 | x1.43 | x1.60 | 1.37 to 2.66 |
| 8 to 9 | x1.29 | x1.45 | 1.28 to 3.60 |
| 5 to 7 | x2.04 | x2.06 | 1.61 to 2.79 |

A tenth of a point is worth about 4% and one point about half as much again. Two points can be the difference between a film nobody finds and one everybody does.

## What one decision is worth

The same film twice, 24 pairs each.

| Decision | 0.8 | 0.9 | P10 to P90 |
| --- | --- | --- | --- |
| Nothing like it lately, against plenty | x1.81 | x1.93 | 1.03 to 3.81 |
| The same, small film | x1.54 | x1.78 | 1.09 to 2.76 |
| Campaign promises the film it is, against one it is not | x1.61 | x1.73 | 1.30 to 2.45 |
| A film people love (90) against a fair one (70) | x2.00 | x2.41 | 1.99 to 19.15 |
| $6M more after opening, loved film | x1.10 | x1.12 | 1.07 to 1.20 |
| $6M more after opening, disliked film | x1.05 | x1.04 | 1.02 to 1.06 |
| Sequel with one loved lead recast, against everybody back | x0.79 | x0.79 | 0.61 to 0.92 |
| Sequel with everybody recast, against everybody back | x0.64 | x0.53 | 0.40 to 0.85 |
| The same for characters nobody was attached to | x0.98 | x0.99 | 0.92 to 1.05 |
| Sequel after a long wait, against straight after | x1.33 | x1.36 | 1.00 to 1.42 |

**More money for the same film.** 16 pairs in each row with craft held still. "Net" is what the producer ends with for each extra dollar: -1.00 means it was lost.

| Film and how much it spends against what the story needs | Gross | Net per extra dollar, median | P10 to P90 | Worth it |
| --- | --- | --- | --- | --- |
| Small, from 1 to 1.4 times | x1.11 | 0.29 | -0.73 to 4.03 | 50% |
| Small, 1.4 to 2 | x1.01 | -0.89 | -0.96 to -0.48 | 0% |
| Small, 2 to 4 | x1.00 | -1.00 | -1.01 to 0.80 | 13% |
| Mid-size, 1 to 1.4 | x1.25 | -0.53 | -1.11 to 1.17 | 38% |
| Mid-size, 1.4 to 2 | x1.08 | -0.75 | -0.95 to -0.34 | 0% |
| Mid-size, 2 to 4 | x1.03 | -0.99 | -1.00 to -0.95 | 0% |
| Epic, 1 to 1.4 | x1.08 | -0.76 | -0.91 to -0.55 | 0% |
| Epic, 1.4 to 2 | x1.02 | -0.93 | -1.03 to -0.84 | 0% |
| Epic, 2 to 4 | x1.02 | -1.00 | -1.00 to -0.89 | 0% |

## Market research

How often each Marketing level gives the word the market would give, how often it is one word out, and how often further. Five words, so a guess would be right about a fifth of the time. What a studio with no team reads is what everybody knows.

| Marketing | Demand, a genre | Competition, a genre | Demand, a genre by region | Demand, a theme | Competition, a theme | Demand, a theme by region |
| --- | --- | --- | --- | --- | --- | --- |
| None | 62%, 34%, 4% | 31%, 52%, 17% | 47%, 42%, 12%, North America only | 40%, 50%, 10% | 41%, 43%, 15% | not studied |
| Basic | 68%, 30%, 2% | 54%, 45%, 1% | 48%, 51%, 0% | 51%, 44%, 5% | 48%, 41%, 11% | not studied |
| Established | 81%, 19%, 0% | 77%, 23%, 0% | 78%, 22%, 1% | 59%, 40%, 1% | 82%, 17%, 1% | not studied |
| Advanced | 93%, 7%, 0% | 79%, 21%, 0% | 83%, 17%, 0% | 74%, 26%, 0% | 85%, 14%, 1% | 76%, 24%, 0% |
| Elite | 100%, 0%, 0% | 85%, 15%, 0% | 93%, 7%, 0% | 87%, 13%, 0% | 87%, 13%, 0% | 88%, 12%, 0% |
| World-class | 100% | 100% | 100% | 100% | 100% | 100% |

What everybody knows gets the size of demand about right and competition usually wrong. That is the reason to pay for a team.

# Still short

- **Growth may be too kind.** Every automated plan grows faster than in 0.8, and a studio that lasts 25 years can end with several times the cash of the richest rival. The brief asked that success not be punished, so nothing holds it back. Whether that stays interesting needs real players.
- **There are still too many films past $500M,** about 18 a year, where 2023 and 2025 had 12 and 13.
- **Small horror is the kindest start.** The plan that makes nothing else ends eight years worth $246M at the middle.
- **Rivals' series are safer than the player's,** because rivals rest or restart them in time.
- **The richest rival's cash still grows,** though more slowly than in 0.8.
- **Selling a weak film to a service still loses money** two times in three. Theatres would lose more.
- **Twelve careers for each plan is a small sample,** and four for the long ones is smaller. One lucky film moves them.
- **Nobody but the developer has played this version,** and automated players never ask why a film failed.
