# Tenth sprint: from 0.10 to 0.11

A review of the live game found that its simulation and writing were good and that its screens hid them. This sprint changes how the game is read and decided, in the steps the brief set out. It was built on the merged 0.10 game. Results are in [BALANCE.md](BALANCE.md), what is tested in [TESTING.md](TESTING.md), save changes in [SAVES.md](SAVES.md).

## Findings

The brief came from playing the older live game. Each finding was checked against the 0.10 source first.

| Finding | Was it so? | Now in |
| --- | --- | --- |
| The guide covers what it teaches | Yes | `components/Tour.tsx`: a strip with its own room. Names the stage, no counter |
| The first offer suggested is refused | Yes | `components/Negotiate.tsx`. In the guide's first talks only |
| A finished script does not say how good it is | Yes | The notice gives the score and opens the reader's report |
| Nobody says plainly whether a film made money | Yes | `insight/money.ts`, `components/BottomLine.tsx`: opening, end of run, film, Library |
| A home figure judged against a worldwide forecast | Yes | The opening leads with the worldwide first week |
| A film paying for itself passes unseen | Yes | `paidOff()` in `tick.ts`, once for each film |
| Streaming offers sit below the rest | Yes | `insight/routes.ts`, `film/Ways.tsx` |
| $9.96M reads $10M, committed cash is hidden | Yes | `engine/usd.ts`, used everywhere. `components/Purse.tsx` |
| "Only the money changes" on Hard is untrue | Already reworded in 0.10 | |
| "Want it" can pass "Know it" | Yes | Labelled as a share of those who know |
| A rating with a reason that argues against it | Yes | `insight/dates.ts` puts the reason that agrees first |
| "Hardly known" on half the actors | Yes | `talentTools.ts` keeps it for real finds |
| Posters and premises that do not fit | Yes | `Poster.tsx` draws the noun in the title. `IDEA_MOOD` keeps light ideas out of horror and grave ones out of comedy |
| The suggested cast is cheap and nothing is given up | Yes | `BAL.salary.skillSlope`, see below |
| Most small shoots ask nothing | Yes, 78% | `dayOnSet()` in `systems/clash.ts` |

## What is new

- **Ways out.** A streaming sale, the best distributor and releasing it yourself stand on one scale: what is certain today, and the box office at which the film is square. The sums are the payout code's own. A test signs each deal and checks that the film breaks even where the screen said.
- **Big moments.** Greenlight, trouble on set, the script, reviews and the opening take the whole screen. Each can be skipped, and Settings has one line at a time, all at once, or off. Three short sounds are off until somebody turns them on.
- **A day on set.** A producer who runs the set is asked something on every shoot. Who quarrels follows from their traits and history, and what they say comes from `config/voices.ts`.
- **The paper as home.** The Studio page opens on the studio's own news, and on the industry's when there is none. Each story has the one thing that could be done about it. Anything with a deadline is listed apart under Closing soon.
- **The wall.** Projects, Schedule is one year on one axis. An opening is moved with a slider, by week buttons or by keyboard, and nothing is booked until it is confirmed.

## Rulings

What was decided where the brief left room or the game had moved on, and what it costs if the call was wrong.

| Ruling | Why | If wrong |
| --- | --- | --- |
| All steps in one run | The owner asked for one autonomous run | Less say between steps |
| Ability counts for more in fees of actors and directors, and not of writers | The owner chose this. A dearer script line starved small films of a decent draft | Writers stay a bargain |
| The trade's wage bill stays where it was | Steeper fees alone made everybody dearer, and over twenty years rivals made fewer and weaker films | Two numbers in `BAL.salary` |
| "Best distributor" is the largest guarantee, then the lowest break-even | It is the only figure that is certain | Somebody who wants reach has to open the full table |
| Breaking even on your own release leaves booking costs out, and says so | They are not known until theatres answer | The true figure is a little higher |
| The wall moves films with a slider and buttons, not by dragging strips | One control works for mouse, finger and keyboard | Less direct |
| No empty stages on the front page | Buildings are out of scope | None |
| The shared starting world was not rebuilt | The rule about ideas and tone is for new ideas | A few old rival films keep an odd premise |
| Posters of old films may change | They are drawn from the record each time | A familiar poster looks different once |
| Next week is outlined on a page that has its own main button | One solid button on a screen | It stands out a little less |

## Found on the way

- The guide kept an old line on screen after the control it pointed at had gone.
- The guide went on saying "Pick a date" after a date was picked, if distributors were also bidding.
- While the phone's bottom bar was being changed the date went missing from it. An older browser test caught it.
