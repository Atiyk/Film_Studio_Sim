# Saves and upgrades

A save is the whole game as JSON, compressed, with a checksum. The current format is 17. Upgrades live in `src/persistence/migrations.ts`, one step per format, run in order. A shipped step is never edited.

The game saves at least every four weeks and whenever a week brings something that needs you. It also saves when you pause for two and a half seconds. A long career is tens of megabytes, so ordinary autosaves are put together between frames (`encodeGently()`) and never hold up the page. If the game moves on before one is whole it is dropped and started again, and after twelve weeks without one the plain autosave runs. Leaving the tab, closing the game and saving by hand always write at once.

The first time an older game is opened, the original file is copied to its own slot before anything is written, so it can always be reached again.

## What format 17 changed

This is the step for games begun in version 0.16 (format 16). One field is added and nothing else is rewritten: no cash, contract, budget, offer, score, date, title, premise or person changes.

| Part of the game | After the upgrade |
| --- | --- |
| What the trade believes | Kept beside the studio's own research. A studio without a Marketing department was reading the trade's view all along, so that survey moves there. Otherwise the first one is printed at the next quarterly look |
| Budgets already approved | Stay approved and stay as they are. If a film has not started and its budget is well beyond what the studio can now pay, the film page asks for a figure again before anybody else is hired. Films being made carry on |
| Openings already told | Keep the lines they had. The one-line summary of an opening exists only for films that open from now on |
| Characters in films already written | Have no line saying who they are, and nothing is made up for them |
| Everything that is worked out as it is read | Applies at once: what a studio's films have earned it, what kind of company a rival is, what somebody has done on screen. None of it is stored |

`tests/fixtures/save-v16.atl` is a career played by the program in the version before. `tests/sprint15-saves.test.ts` opens it, compares it film by film, saves it and plays on.

## What format 16 changed

This is the step for games begun in version 0.14 or 0.15 (format 15). No cash moves, and no contract, offer, score, filmography, title, premise or date changes.

| Part of the game | After the upgrade |
| --- | --- |
| Scripts for sale or already owned | Say whether they are live action and how long they run. Older scripts never recorded it, so they are live action of 110 minutes, which is what their price was worked out from |
| Budgets on films in development | Count as chosen. The new question about a budget nobody has looked at is asked only for scripts bought, or stories that change size, from now on |
| The shortlist and the people followed in the paper | One list. Somebody who was on both is there once |
| Films made from books, graphic novels and old films | Keep the small push every adaptation used to have. How many readers they came with was never written down |
| Films on hold | Keep their question and their offers. Everybody can be asked again straight away |
| Introductions, turns in a career, the summary of the last stretch of weeks | Start empty. Nothing is made up for the past |
| Viewers' votes already counted | Stay as they were counted. New weeks follow the new rules |

`tests/fixtures/save-v15.atl` is a four-year career played by the program in the version before, with three films on the calendar. `tests/sprint14-saves.test.ts` opens it, compares it film by film, saves it and plays on.

## What format 15 changed

This is the step for games begun in version 0.13 (format 14). No cash moves, and no contract, offer, score, filmography or date of an opening changes.

| Part of the game | After the upgrade |
| --- | --- |
| Advertising already running | Approved as far as it was planned, and no further. It goes on to its end |
| A cap you had set | Becomes the figure you approved |
| Films with no cap and no campaign | Nothing is approved. The film asks for a figure when it needs one |
| Objectives (reach, efficient and so on) | Become shares of the figure in percent, as close to the old plan as they go |
| Sales to a service | Dated from the record of the sale. Where there is none, no date is made up |
| Advertising spent on old films | The accounts never said which part of marketing was advertising, so all of it is counted for films with a campaign. Costs in the accounts do not move |
| Films that closed before the upgrade | Keep their costs. They have no approved figure, and none is shown |
| Scripts, people, followed items, tracked tables | Nothing to change. What is new starts empty |

## What format 14 changed

This is the step for games begun in version 0.12 (format 13). No cash moves, and no contract, offer, score or date changes.

| Part of the game | After the upgrade |
| --- | --- |
| Who decides | One setting with three levels replaces two switches and a sign-off. Work done by hand stays Manual. Work the team prepared and you signed is Recommend. Only what really ran without a question is Delegate |
| Films in work | Follow the studio's setting, unless they were set differently before. A release handed over entirely still asks before it sells to a service, as it did |
| Short explanations | On. They can be turned off in Settings. Nobody is sent back to the guide |
| Hoped-for weeks, other readings of a film, what a film rests on | Empty until something is chosen. What a film rests on is read from its parts |
| What films became | Read from their own results in the weeks after the upgrade. What is long past is written down without news |
| Standing earned by a film still playing | Starts to count from its next week. The end of its run settles the same total once |
| Distribution offers already on the desk | Keep their terms. Those without a week say that the distributor will name one |
| Posters | Were drawn from a number and never stored as pictures. The number stays in the save and is not used |

## What format 13 changed

This is the step for games begun in version 0.11 (format 12). No cash moves, and no contract, offer, score or date changes.

| Part of the game | After the upgrade |
| --- | --- |
| The inbox | Starts empty. Questions, offers and deadlines still open are read from the game itself, so none is lost. Older news stays in the trades |
| Delegation | The greenlight is a job of its own and starts as yours, for every film and as the studio's default |
| How pairs of actors were together | Kept from now on. Films finished before say that there is no record. Nothing is made up for them |
| Each actor's performance | Kept since earlier versions, and shown as before |
| Opening reports waiting to be shown | Gone as a queue. The reports stay on each film's page |

## What format 12 changed

This is the step for games begun in version 0.10 (format 11). No cash moves, and no contract, offer, score or date changes.

| Part of the game | After the upgrade |
| --- | --- |
| Films on the floor | A shoot that has already had a creative quarrel counts as having asked its question. Any other may still ask one |
| Films that have paid for themselves | Marked as such with the last week of their run, so that none of them is announced as news |
| Fees already agreed | Exactly as they were. New talks follow the new fees, where ability counts for more |
| Posters | Drawn again from the record. One whose title names a thing may now show it |
| How big moments are shown, and sound | Kept on the device and not in the save |

## What format 11 changed

This is the step for games begun in version 0.9 (format 10). No cash moves, and no contract, person, offer, score or date changes.

| Part of the game | After the upgrade |
| --- | --- |
| Cash, films, budgets, people, agreements, offers on the table, talks under way, dates, series, awards and history | Exactly as they were |
| Opening weekends already recorded | Unchanged. The rest of that weekend's chart was not kept, so an old opening shows the film’s own weekend and no top three |
| Offers and contracts | None carries a growing guarantee, because none was agreed |
| Festivals | No film has been to one |
| Rivalries, rests and people followed | Start empty. Who met whom before the upgrade was not written down |
| Plans from sought-after people | Stay on the table as they were, with no companion and no other studio |
| Your team | Goes ahead without asking, as it was told to. You can change that under Studio, Delegation |
| The guide | One in progress carries on. One nobody had answered is off, and can be started in Settings |

## What format 10 changed

This is the step for games begun in version 0.8 (format 9). No cash moves, and no contract, person, offer or date changes.

| Part of the game | After the upgrade |
| --- | --- |
| Cash, your films, budgets, people, agreements, offers on the table, films with a date, series, awards and history | Exactly as they were |
| Rival films no service bought | They used to be filed as digital releases, with scores from viewers who never saw them. They become finished films that were never released: no viewers, no place on anyone's credits or in a year's list. A film with a recorded sale, or with any income, keeps its release |
| Slow releases already in theatres | Had their whole campaign committed. They carry on as planned, and nobody is asked about going wider |
| Films approved before the upgrade | What the market looked like on that day was never written down, so no notice compares it with today |
| Old yearbooks | Unchanged. "What stood out" starts with the year in progress, because later results cannot be told apart from the year's own |
| People with a plan for several films | None are waiting. They can come from the first week on |
| Rival cash | Stays. Companies with far more than they need start paying their owners at the next quarter |

## What format 9 changed

This is the step for games begun in version 0.7 (format 8). No cash moves, and no contract, film, person, offer or date changes. The market goes on from where the save left it. It is not reset to the new starting audience.

| Part of the game | After the upgrade |
| --- | --- |
| Cash, films, budgets, people, agreements, offers on the table, films with a date, series, credits, awards and history | Exactly as they were |
| Demand | Today's level of each genre and theme becomes what people are used to |
| Films in the works | Carry on. A draft being rewritten counts as a polish, which is what every rewrite was. What earlier drafts changed is not known, so the log is empty |
| Films with a date | Open everywhere on the day they had. Nothing is held back unless you choose it |
| Series | How long a run of loved chapters has been is read from the scores of the films themselves |
| Market research, now and in past years | What it said about demand stays word for word. Nobody counted competition then, so it shows as Unknown |
| Old yearbooks | Unchanged. What films had taken on the last day of a year was not written down, so those pages show what the films have taken since |
| Scripts on offer | Keep their price and date. No rival bid or attached person is added to them |
| Digital services | Begin the year with nothing bought |

## What format 8 changed

This is the step for games begun in version 0.6 (format 7). No cash moves, and no contract, film, person, offer or date changes.

| Part of the game | After the upgrade |
| --- | --- |
| Cash, films, budgets, people, agreements, offers on the table, films with a date, series, credits, awards and history | Exactly as they were |
| Films in theatres | Keep what they have earned and the score they have. Who bought the tickets was never written down, so the new count starts with films that open after the upgrade |
| Characters | Keep their name, part and actor. Who played them before, and how much people liked it, is filled in only where the credits say so |
| Industry records | Read from the released films the first week after the upgrade. The past is not announced as news |
| Year in Review | Starts with the year in progress. Earlier years are not made up |
| What market research said in earlier years | Unknown. It was not kept |
| What a team looks for when it hires | "Balanced", which is what teams did before. Films already handed over keep the setting they had |

## What format 7 changed

This is the step for games begun in version 0.5 (format 6). No cash moves, and no contract, film, person or date changes.

| Part of the game | After the upgrade |
| --- | --- |
| Cash, films, budgets, people, agreements, series, credits, awards and history | Exactly as they were |
| Multi-picture deals | Hold for any part, as they did when they were signed. New ones can name a series and a part |
| Milestones | What the studio had already done is noted without being announced again. New ones are told in the week they happen |
| Who the studio discovered | Nothing is claimed. Older saves never wrote down how well known people were when they first signed |
| People | The ones the career already has. The lesser-known skilled people added to the shared start appear only in new games |
| Films in theatres | Keep what they have earned. Their weeks left to play use the new rules |

## What format 6 changed

This is the step for games begun in version 0.4 (format 5). No cash moves and no title, name or premise is rewritten.

| Part of the game | After the upgrade |
| --- | --- |
| Cash, films, budgets, people, agreements, series, credits, awards and history | Exactly as they were |
| Films in work and out | Made with a balanced direction, with no test screening, no disagreement on set and no cultural moment on record |
| Films now in theatres | Keep what they have earned. How people talk about them starts from neutral and builds from the next week |
| Campaigns | Momentum starts at zero |
| Franchises | Appetite for another film is worked out from how long ago the last one came out. Everything so far is one continuity |
| Digital windows | None. A film whose run had already ended is not offered one |
| Market research | Taken again the same week, at the level of your Marketing department |
| Studio identities | Settled at the next year end |
| People's filmographies | Films that were already finished when the game began were missing from their makers' lists. They are put back |
| Tutorial | Off. It can be started from Settings |

A returning player will notice that research shows one word for each kind of film, that a hit can keep growing for weeks, that big films can fail harder, and that distributors may ask for a film after it has opened.

## What format 5 changed

This is the step for games begun in version 0.3 (format 4). No cash moves, and no studio that has closed comes back.

| Part of the game | After the upgrade |
| --- | --- |
| Cash, films, people, contracts, series, accounts and history | Exactly as they were |
| Staff | Each person becomes a small department at the pay already agreed: Established for someone skilled, Basic otherwise. The usual cost of a level starts only when you change it |
| Distribution arm | Becomes an Advanced Distribution department at the same yearly cost, together with anyone hired to run it |
| Market research | None is held. The first survey arrives with the next week, at the level of your Marketing department |
| Rivals | Their size today becomes the size they settle back to. They start with no record of long success or failure |
| Theatres | Every region starts from the usual number of screens |
| Films that skipped theatres | Counted as a choice, because older games did not record why |
| Titles and premises | Kept word for word. They count as yours, so nothing rewrites them |
| Delegation defaults | All off |
| First-film guide | Off for a studio that has released a film |

Links to the old Finances pages open the Studio section.

A returning player will notice that market pages speak in words, that rivals no longer close, and that films still to open follow the new audience and theatre rules. Films already out keep what they have earned.

## What format 4 changed

This is the step for games begun in version 0.2 (format 3). Games from version 0.1 go through the earlier steps first.

| Part of the game | After the upgrade |
| --- | --- |
| Cash | Exactly as it was. The new starting amounts are only for new games |
| Films, people, projects, contracts, relationships, dates and history | Kept |
| Difficulty | Relaxed becomes Easy, Standard becomes Normal, Tough and Brutal become Hard |
| Reputation | The scores already earned stay. Nothing goes back to unknown |
| Franchises | Awareness is worked out from popularity and loyalty. Hype starts at zero and builds from the next announcement |
| Multi-picture deals | Keep their price, taken from what the person was last paid, with no raise and no profit share |
| Films under way or out | Counted as wide releases. Announcement and trailer count as done for films already dated |
| Distribution offers and deals | Counted as wide |
| Home rights | A film whose income stopped early is marked as sold, so it is not paid for again |
| Accounts | Quarters are rebuilt from the ledger entries the save still holds and always end on today's cash |
| Staff, loans and yearbooks | Start empty. The first yearbook covers the first full year played |
| Studio mark | Kept. Initials come from the studio's name and can be changed |

## Differences a returning player will notice

- **No weekly overhead.** Version 0.2 charged every studio. An old career simply stops paying it.
- **Rivals on all settings judge equally well.** Old settings also changed rival skill and how willing people were to work with you. Those effects end.
- **Fees on franchise films change.** People used to ask for a share of the last film's gross. They now ask for a share of what your studio made from it, within a limit.
- **Films still to open follow the new economy.** Advertising, home income and guarantees use the new numbers. A film that is already out keeps what it has earned, and its weeks left to play use the new rules.
- **Home income already promised is honored.** The total worked out for a finished film does not change.
- **The industry is the save's own.** Older careers keep their own rivals, people and calendar instead of the new shared start.

A rights sale made more than about five years before the save was written cannot be told apart from a film that simply finished paying. Such a film may earn a small yearly licence again.

## Tested

`tests/saves.test.ts` opens real files from the earlier formats, kept in `tests/fixtures`, checks cash, films, franchises, agreements and accounts, runs the full consistency check, plays on for two years, saves and reads the result back. Other tests cover damaged files, files from a newer version, a full disk, several careers side by side and falling back to the previous copy.
