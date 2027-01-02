# Fourteenth sprint: from 0.15 to 0.16

This sprint starts from 0.15, commit `5f49bf8`, and is made for the layout that version brought. Balance was compared with 0.14, commit `e3c6c6d`, because 0.15 changed no rule. Results are in [BALANCE.md](BALANCE.md), what was tested in [TESTING.md](TESTING.md), save changes in [SAVES.md](SAVES.md).

## What a player notices

- **A script you buy is the script you read about.** Live action stays live action, and the size, length, people and rough cost are the same the day after. If the budget that came with it is more than the studio can find, the film page opens on "What you bought" and asks for a figure before it asks for a director. A story that is made smaller asks the same way.
- **Your own film is the one you can shape.** New ideas are one or two sentences about one thing, with titles that belong to them. Anything you write yourself is never touched.
- **People know people.** After a film that went well, a writer, director or actor may suggest somebody they worked with. The suggestion says who made it and from which film. It makes a yes a little likelier and nothing else.
- **Careers turn.** Somebody known for one kind of film who does outstanding work in another can be known for that from then on.
- **One star.** It is beside everybody in every list. People you follow have a page, a filter, their news and a line in the weekly summary. Nobody in the business knows that you do.
- **Advertising says "Not decided" until it is decided.** Nothing is an answer too, and then it says $0 approved. The campaign keeps a dated list of what was seen along the way, in words.
- **A film on hold can be shown to everybody again,** once in six weeks. An offer that is far better than the last one from the same company counts as news too.
- **Films at home find their own audience.** Votes follow the film and who subscribes to the service, not the price of the licence. A small sale can be the most watched film of the month.
- **A stretch of weeks is told as one.** The desk says from when to when, how many of the weeks you asked for have passed, what happened to the cash, what your films did, and news of people you follow.
- **The paper says where and when.** An opening is an opening in North America or worldwide, over three days or seven.
- **Large distributors spend like large distributors.** See below.

## The eight corrections

| Report | What was wrong | Now |
| --- | --- | --- |
| A script's cost range changed when it was bought | The format was drawn again on purchase | Format, length and rating are part of the script, and both figures come from one function |
| A budget nobody could pay, and "Hire a director" under it | The figure that came with a script counted as the player's | It is marked as not chosen, the budget comes first, and no team hires before that |
| A $43.5M plan on a film rewritten for $3M to $8M | The old figure stayed without a word | The same question, with the old and the new size beside it. The figure never changes by itself |
| An advertising figure nobody had set looked like an approved $0 | One field for two things | The field is empty and says "Not decided" |
| Newspaper figures without a place or a period | Lines left it out | Every line names both |
| A far better offer from the same service did not reopen a film | Only a new company counted | A third more and at least $50,000 counts. Small changes do not |
| Popularity at home followed the licence price | Votes were counted from the price | They come from the film, its fit with the service's subscribers and chance |
| Scripts were sent by what the studio had in the bank | The list was cut by cash | It is cut by what the studio is known to make |

## What was wrong with distributors

The largest companies offered every film about $2M of advertising, whatever it was. Their distribution arms hand everything they earn to the studio they belong to each week, so an arm's own account always read as empty, and the limit on a campaign was worked out from that account. It is now worked out from the studio behind it: a twentieth of its cash, and never more than the ceiling the company always had. It is the same for rivals' films and the player's.

This is the only number changed for the sake of growth. Fees, prices, audiences and the quality curves are as they were.

## What was wrong with campaigns

How convincing a campaign was came from the split on paper. A channel that had already reached everybody it could went on convincing people it never met, so money for critics and previews was the best use of any large budget, whatever the film. It now counts the people each channel reached. Keeping money for critics or for word of mouth still pays when people like the film, and it costs a little when they do not, which nobody knows for certain when the split is chosen.

## What was wrong with books

A book or an old film is sold with a built-in audience, and the price follows it. After the purchase the number was thrown away: every adaptation got the same small push, whether ninety people in a hundred loved the book or nobody had read it. The number now stays with the film. Its readers have heard of the film and are curious, in proportion to how many there are. They also compare. A good film pleases them a little more than others, and a poor one a good deal less. Films already begun keep what they had. The rights to a loved book also cost more when the film is large, because its readers are worth more there: about twice as much as before for a mid-sized film and about three times for an epic.

## Where each part is

| Part of the brief | Code |
| --- | --- |
| Bought scripts, budgets nobody chose | `systems/properties.ts`, `insight/readiness.ts`, `components/PlanReview.tsx` |
| Ideas and titles | `config/plots.ts`, `gen/synopsis.ts`, `gen/titles.ts`, `scripts/pitches.ts` |
| Growth | `campaignPurse()` in `systems/distribution.ts`, `GROWERS` in `src/sim/bot.ts`, `scripts/access.ts` |
| Ways to start a film | `systems/adaptation.ts`, `scripts/sources.ts` |
| Introductions, turns, following | `systems/introductions.ts`, `systems/talent.ts`, `components/Follow.tsx`, `Talent.tsx` |
| Advertising | `film/Ads.tsx`, `observed()` in `insight/marketing.ts`, `scripts/campaigns.ts` |
| Films on hold | `systems/impasse.ts`, `film/Ways.tsx` |
| Films at home | `config/digital.ts`, `systems/digital.ts` |
| The weekly summary | `insight/period.ts`, `components/Recap.tsx` |
| The paper | `config/lines.ts`, `insight/stories.ts`, `insight/paper.ts` |

## Rulings

| Ruling | Why | If wrong |
| --- | --- | --- |
| Everybody can be asked again after six weeks | Long enough that asking every week is no use, short enough to try before the next season | `RECHECK` |
| An offer counts as far better at a third more and at least $50,000 | A price that moves a little every week is not news | `BETTER` |
| An introduction is worth 8 points of willingness for ten weeks, at most two for a film | About what a good meeting is worth. It decides close calls and no others | `INTRO` |
| A suggested budget may count on investors, and says so | Most films above $10M are paid for that way | `planCheck()` |
| Market research was left as it is | The highest level was measured and is right every time, and each level is better than the one below | Nothing |
| Casting was measured, not changed | See [BALANCE.md](BALANCE.md) | Nothing |
| The value of a split was left to depend on the film | Money kept until people have seen it is a bet on them liking it | `PRIORITIES` |
| Following somebody has no effect in the world | It used to make news about them reach teams earlier, which made a bookmark into a tactic | Nothing |

## How the design guide was used

- **One thing to do first.** A bought script asks for its budget and nothing else has the main button until it is settled.
- **Recognition over recall.** The plan a script came with stands beside what the studio can find. An introduction names the film. The summary carries its dates.
- **Words that say what is counted.** "Not decided", "$0 approved" and a spent figure are three things and look like three things.
- **Nothing added at the top.** No new page, window or step. The list of followed people replaced the shortlist in the same place.
- **Small phones and keyboards.** Every changed page fits 320 pixels, the star is 44 pixels square and works from the keyboard.
- **No decoration added.** No pictures, badges, gradients or motion.

## What stayed as it was

The starting world, difficulty, ticket prices, fees, production costs, box office, the quality curves, series appetite, screens and the layout. No facilities, takeovers, objectives, ranks, posters, new navigation or windows that take over the screen.

## What the tests found

- **A crash from 0.13.** A film with nowhere to open could be sent back to the edit while the question about it was still on the desk. Answering the question then booked a cut that did not exist, and the week it was due to open the game stopped. The edit now takes the question away, and a career saved with one left over is safe. Two thousand random presses a career found it, and `tests/sprint14-recut.test.ts` holds it.
- **Names cut short at 320 pixels.** The new star left "Cesa..." where a name should be. Names now wrap.

## Limits

- Automated players follow fixed plans. They show whether an idea can work and what it risks. They do not show what is fun, and they say nothing about how often a person would find the same path.
- With 20 long careers and 48 short ones in each version, a plan's middle result can move by half through luck alone. Only differences measured on the same film, with the same luck, are claimed as effects.
- The comparison of ways to start a film puts books ahead at $15M and behind a finished script at $3M. The ranges overlap. Which kind of start earns most is not settled, and no fix was made to force an answer.
- Story ideas are assembled from written parts. There are far more of them than before, and somebody who reads hundreds will still meet a turn twice.
- Nobody but the developer's own tools has played this version. Safari, Firefox, real phones and screen readers were not tried.
