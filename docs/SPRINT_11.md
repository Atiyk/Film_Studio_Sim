# Eleventh sprint: from 0.11 to 0.12

The owner played the direction 0.11 took and chose against parts of it. This sprint replaces those parts and builds the decisions around them. It starts from the merged 0.11 game, commit `da7df08`. Results are in [BALANCE.md](BALANCE.md), what is tested in [TESTING.md](TESTING.md), save changes in [SAVES.md](SAVES.md).

## What a player notices

- **The Studio page is a desk.** What needs an answer, every film in work with its next step, what the last weeks settled, and what the cash already owes. The paper moved to Industry.
- **One inbox.** Newest first. Action required means time waits. Important means it runs out or changes what the studio can do. An answered or lapsed matter says so and stops asking.
- **Next week, or 2, 4 or 8.** Eight at once is eight ordinary weeks. Only a question that time has to wait for, or money trouble, stops a jump early.
- **Nothing takes over the screen.** Drafts, greenlights, reviews and openings are told in place and stay where they can be found.
- **Quiet shoots exist again.** No shoot is made to go wrong.
- **You find out on screen.** Before a film is made you see what anybody could. Once it has been seen, its page tells how each actor did and how the leads were together.
- **First ideas are only that.** The suggested names come from a short look. The full list is exact, sorts by any column, and often has somebody better.
- **Hand over everything or nothing.** Any job on a film, the greenlight included, can go to the team, for all new films or for one. Better departments look at more people and read offers better.
- **Three ways out.** Streaming, a distributor, or your own release, each with the same few terms and one action.
- **Start from anywhere.** Your own idea, a script for sale, a writer, or a director who is asked before there is a script.
- **One schedule.** Your films, tentative plans and rivals' announced dates on one axis. On a phone, a list by month.
- **The Library is a filmography,** by year.

## What was replaced from 0.11, and why

| From 0.11 | Now | Why |
| --- | --- | --- |
| Every shoot the player runs asks something | The ordinary chance of trouble only | A smooth shoot is a valid result. The owner chose this |
| Full-screen moments and their setting | Result strip, inbox and the film's page | They took the player out of the game |
| The paper as the studio's home | The desk. The paper is in Industry | The home has to answer what needs doing |
| Ways out on one break-even scale | Three cards with real terms. What has to come back is in each contract's details | It read as a forecast |
| Jumps stop for any offer, opening or talent news | They stop for what blocks | Eight weeks should mean eight weeks |
| The guide suggests whatever the first person accepts | It explains the asking fee, and a refusal is a real one | It should teach and not play |
| "A good match" before two people have worked together | Shown only from a film they made | It read out a hidden figure |
| An audition showed the real chemistry | An impression, which can be wrong | The same |

Kept: what ability adds to a fee, the guide that never lies over the page, committed cash beside cash, the plain profit line, deadlines, the year on one axis, the posters.

## Rulings

What was decided where the brief left room, and what it costs if the call was wrong.

| Ruling | Why | If wrong |
| --- | --- | --- |
| A question blocks unless it is an optional offer: an extension, an awards campaign, an agreement, a campaign moment, going wider, late rights | Each of these says what happens without an answer | Somebody who jumps eight weeks can miss one. It is marked Important |
| The other two jumps, to a decision and to a point in a film, still stop for offers and openings | They exist to find the next thing to do | None |
| A team's knowledge is a smaller search and a rougher reading, and no change to the film | The brief rules out a penalty on results | The size of the search is one line, `lookout()` |
| First ideas come from the same short look as the team's own hiring, so they widen with the Casting department. Other views and every sort are exact | A sort that lies would be worse than a dull suggestion | One line in `shortlist()` |
| A director's yes to an idea books nothing and lasts a year | A contract needs a script and a date | It is worth a little in the talks that follow |
| Pairs on films finished before this version have no record, and the page says so | Nothing is made up for an old career | None |
| The greenlight starts as the player's in every older save | Nobody asked for it to be handed over | One press |
| Rivals are unchanged | They already look at everyone with a judgement of their own | None |
| The shared starting world was given the new fields and nothing else | Nobody in it changes | None |

## What was measured

- Taking the first suggestion for every job was as good as a careful search in 0.11. It is now 1.3 to 2.5 points of quality behind one, and ahead of a team with no department.
- A careful search was cheaper than hiring for fame and made a film at least as good in 206 of 210 cases. One name in the lead still earned more at middle and large studios.
- No fee, audience or quality number was changed, because nothing measured called for it.
- With no player in it, the world is the same as in 0.11.

## Also fixed

- Taste and form could be stored as minus zero, which a save file turns into zero, so a reloaded game could differ by that much.
- An opening in the papers was told twice in the inbox.
