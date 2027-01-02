# Fifteenth sprint: from 0.16 to 0.17

The owner reviewed 0.16 point by point and picked an approach for fourteen of them. This sprint builds all fourteen. It starts from commit `afd0d77`. Measurements against that commit are in [BALANCE.md](BALANCE.md), what was tested in [TESTING.md](TESTING.md), and the one change to saves in [SAVES.md](SAVES.md).

## What a player notices

- **A film you cannot pay for cannot be approved.** The studio counts cash, unused credit and what investors have agreed to put into that film, less what its other films already have a claim on. You can still buy a large script, hold it, make it smaller or find money for it. Until the budget is one the studio can fund, nobody is hired to direct or act.
- **The studio page starts with what needs you now.** Then come your films, each with its next step. Offers that can be left alone are listed apart.
- **A casting call.** Your own people put forward a few names for each job, each with one plain reason, and sometimes somebody harder to get with what stands in the way. Everyone in the business is one press away, with filters.
- **The right actor depends on the part.** What a part asks follows from who the character is, the tone, the genre and the strongest tie they have in the story.
- **Doors open for what you have done.** People, lenders, investors and distributors each look at a different part of your record, and say which. Money in the bank and years in business open nothing.
- **A campaign decides who comes and what they were told.** The right way to divide the money is different for a horror film, a star comedy and a small drama. A promise the film does not keep is paid for in the second week.
- **Distributors are good at different things.** A major opens big films everywhere. A specialist is listened to by theatres about the films it knows.
- **The trade has an opinion, and your team has another.** Where they differ, both are shown.
- **Rivals are companies with habits.** Their page says in a line what they go after.
- **Hard is harder in two more ways.** Rivals choose more carefully, and poor work costs more. Sound work is worth the same at every setting.
- **An opening is a card among the week's results.** The weekend, its place on the chart, the scores and one line on how it went, without stopping anything.
- **Stories hang together.** The title, the premise, the place and every main character come from one idea, and a documentary is about somebody.
- **Careers and years can be read back.** What an actor has done well more than once, a year in review for every year, and the studio's own bests.

## From the review to the code

| Review point and choice | What was wrong in 0.16 | What was built | Where |
| --- | --- | --- | --- |
| 3A, access | A general level of trust followed the studio's size and opened every door alike | Two records, what paid and what was admired, each for a kind of film and each read by the people it matters to | `systems/access.ts` |
| 4B and C, difficulty | Hard changed money and nerve. A weak film cost the same at every setting | Rivals compare more ideas, rewrite longer and judge people better. Shortfalls in a film count for more | `BAL.rivalry`, `BAL.consequence`, `systems/production.ts` |
| 5A, creative fit | Every part weighed the same four strengths in nearly the same way, so the same few people suited all of them | Parts, directors and writers each ask for something, and a story can fail to carry what it is about | `systems/demands.ts`, `atHome()` in `filmmath.ts` |
| 6A and casting calls | Seven tabs of ideas over the same list | One list put forward by the studio's people, and one of everybody | `ui/castingCall.ts`, `film/Cast.tsx`, `TalentBrowser.tsx` |
| 7A, performances | A career was a list of titles | What somebody has done more than once, by kind of part and kind of film, counted from finished films | `patternsOf()` in `insight/performances.ts` |
| 8A and C, marketing | Money for critics and for word of mouth was the best use of any budget | Channels meet different people and say different things. The score is given by the people who came | `metBy()`, `says()`, `lateSell()` in `systems/marketing.ts` |
| 9A, distributors | A company's strength was one number for every film | What its word is worth to theatres, and what it gets from a dollar, depends on the film | `systems/specialty.ts` |
| 10D, research | Without a team you read the trade, and with one the trade disappeared | Both, side by side where they differ | `s.trade`, `divergence()` in `insight/intel.ts` |
| 11B, the studio page | Anything important was called a decision | Only what cannot wait comes first. The slate is the page | `insight/required.ts`, `DeskBoard.tsx` |
| 12A, openings | A line of text among others | A card with the facts, and a sheet behind it | `components/Opening.tsx`, `headlineOf()` in `insight/weekly.ts` |
| 14C, rivals | Taste and size differed, behavior hardly did | Six ways of running a company, read from figures each already had | `systems/playbook.ts` |
| 15A, stories | Title, premise and characters were drawn apart and fitted together | One seed for all of them, with counterparts that belong to the idea, 132 subjects for documentaries, and chapters that remember who people were | `config/plots.ts`, `people.ts`, `subjects.ts`, `gen/` |
| 16A, the budget gate | A bold budget could be approved, and the film went on to hire | One function that every command, screen and member of staff asks | `systems/funding.ts` |
| 18E, looking back | Records were there and hard to read | Year in review by year, the studio's own bests, dates and places on every figure | `studio/Review.tsx`, `studio/History.tsx` |

## The budget gate

In the review a studio with $9.97M bought a script for $33K that came with a plan of $33M, could put about $11.5M into it, and could still press Approve. The old rule said a figure the player had set was never questioned.

- `availableFor()` is cash and unused credit, less what the studio's other films have a claim on: films being made, advertising that was approved, and approved films that have not started.
- `ownPart()` is the studio's share of a budget, without what was already spent on the script and without what investors have **agreed** to pay. Investors nobody has asked, box office still to come and offers nobody has signed do not count.
- `fundingProblem()` compares the two. Creating a film, changing or keeping a budget, adapting a script, the greenlight and staff all go through it. A hire is refused while the budget is not settled.
- A budget that was approved and is now well beyond the studio's means, because the cash went elsewhere, asks for a figure again before anybody else is hired. There is 15% of slack, because cash moves a little every week. The greenlight has none.
- Films already being made are never stopped by it. Overruns keep their own questions.

## Found along the way

- A studio with no Casting department knew the same third of the business for a film forever. If nobody in that third would do the part, the film waited for good. After four months or so a script has been passed around and more people hear of it.
- Undo put back an old premise and not who the characters had been in it.
- The studio page could say "No question or offer is open" beside a list of offers.
- Pressing every command at random found that a film already playing could still agree to new terms for its opening, which rewrote a run that had begun. Theatres now quote only for places it has not opened in.
- The comparison runs found a fault 0.16 already had. Good word that exactly undid bad word about a film was stored as minus zero, which a save does not keep.
- A release that opened in some places later never told its later openings. Each now has a line in its own week.

## Rulings

| Ruling | Why | If wrong |
| --- | --- | --- |
| Unused bank credit counts as money the studio has | It can be drawn the same day, on terms already on screen. Investors can say no | `availableFor()` |
| A film may be approved at a figure far below what the story needs | The review asked for a gate on money and not on ambition. The reader's report says when a budget is too thin | Nothing |
| Poor work costs 0.7, 1.1 and 1.6 times as much on Easy, Normal and Hard | Normal had to rise a little for weak casting to matter at all | `BAL.consequence` |
| A casting call has five to seven names, and one to three who are harder to get | Long enough to choose from, short enough to read on a phone | `castingCall()` |
| The trade is printed once a quarter with habits of its own | It has to be worth reading and worth doubting | `RESEARCH.refresh` |
| The films already in the starting world were retold and nothing else about it was changed | New careers should not open with the old stories. Companies, people, dates and costs are the same as in 0.16 | `npm run world -- --words` |
| An old career keeps every word it had | The history belongs to the player | Nothing |

## Left out on purpose

No visual redesign, no changes to series, no goals for the late game, no buildings, no bankruptcies or takeovers, no pictures for films, no new kinds of finance, and no help that says what to do next time. Points 1, 2, 13 and 17 of the review were not picked.
