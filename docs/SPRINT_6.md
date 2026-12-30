# Sixth sprint: from 0.6 to 0.7

What the sixth brief asked for, where it lives, what was decided and what was found on the way. Results are in [BALANCE.md](BALANCE.md), what is tested in [TESTING.md](TESTING.md), save changes in [SAVES.md](SAVES.md).

## Scope

The aim was a middle: films between small and giant that can pay, and careers that stay interesting once the first years are behind them. The most urgent item was a fault: the button after scheduling a film could jump past its whole run. The starting world, weekly time, the three starting amounts, five sections, six departments and their prices are unchanged. Nothing was added that the owner had ruled out.

## Checklist

| Brief | Built in | Checked by |
| --- | --- | --- |
| 1 Mid-budget films | `reachOf()` in `systems/filmmath.ts`, `audienceCeiling()` and `formatCap()` in `systems/boxoffice.ts`, `planning` and `formats` in `config/balance.ts`, `systems/marketing.ts` | `scripts/outcomes.ts`, tables in [BALANCE.md](BALANCE.md), `tests/sprint6.test.ts` "money on a mid-size film" |
| 2 Established studio | `systems/follow.ts`, `insight/slate.ts`, `ui/components/Slate.tsx`, `ui/screens/Projects.tsx`, "Promises and options" in `ui/screens/studio/Cash.tsx` | `tests/sprint6.test.ts`, browser test 5 |
| 3 Appeal, satisfaction and sales kept apart | `systems/audience.ts`, `systems/response.ts`, `runBoxOffice()` in `systems/boxoffice.ts`, `systems/reception.ts` | `tests/sprint6.test.ts`, `scripts/effects.ts ratings` |
| 4 Characters and franchises | `systems/series.ts`, `systems/franchise.ts`, `insight/lineage.ts`, `ui/screens/Library.tsx`, `ui/screens/film/Cast.tsx` | `tests/sprint6.test.ts`, browser test 4 |
| 5 Opening weekend | `advance.ts`, `ui/components/Skip.tsx`, `ui/components/Opening.tsx`, `insight/weekly.ts` | `tests/release.test.ts`, browser tests 1a and 1b |
| 6 First hour | `ui/components/Priority.tsx`, `ui/components/Handoff.tsx`, `ui/steps.ts`, `ui/screens/Create.tsx`, `systems/casting.ts` | `tests/sprint6.test.ts`, browser test 1a, click counts below |
| 7 Distribution | `insight/offers.ts`, `systems/houses.ts`, `systems/distribution.ts`, `systems/late.ts`, `ui/screens/film/Offers.tsx` | `tests/sprint6.test.ts`, browser test 3 |
| 8 History | `systems/records.ts`, `systems/yearbook.ts`, `insight/partnerships.ts`, `ui/screens/studio/Review.tsx`, `ui/screens/industry/Records.tsx`, `ui/screens/Person.tsx` | `tests/sprint6.test.ts`, browser test 6 |
| 9 Market history | `systems/research.ts`, `insight/intel.ts`, `ui/screens/industry/Market.tsx` | `tests/sprint6.test.ts`, browser test 6 |

## The skipped opening

A first film was dated for week 38, eight weeks away. "Go to the next decision" should have stopped at the start of week 39, with one weekend played.

| | Clock | Film | Weeks played |
| --- | --- | --- | --- |
| Expected | week 39 | in theatres | 1 |
| 0.6 | week 82 | out of theatres | 4 |
| 0.7 | week 39 | in theatres | 1 |

An opening was only news, and that button skips news. Now every jump stops when one of the studio's own films opens or fails to open, unless the player chose the distance: a number of weeks, or a date. Skipping past one on purpose keeps the report to be read later. The report shows what was known that weekend, and says nothing about figures an older save did not write down.

## A first film in clicks

The same scripted player in both versions, handing the hiring and the release to its team, on four new games. Medians. "Choices" are presses that decide something about the film. The time is the script's, with no reading, so it only shows that no screen got slower.

| | 0.6 | 0.7 |
| --- | --- | --- |
| First film: presses / choices / seconds | 21 / 6.5 / 10 | 21 / 6.5 / 10.5 |
| Second film: presses / choices / seconds | 20 / 6 / 10 | 20 / 6 / 8 |
| Stops on opening weekend | No, in all four games | Yes |

The count did not fall. The stop on opening weekend and the end of the run cost two or three presses that 0.6 skipped by mistake, and the page opening on the waiting job saves about the same. The hiring priority adds no press when Balanced suits you.

## Decisions

- **Money buys reach where a story can use it.** A mid-size film with more than its bare needs plays to more people and travels further. A small one gains less and an epic hardly at all. Nothing pays out for having a certain budget.
- **Specialized releases fit the film.** A limited release of a mid-size film is a few theatres in every city, and its campaign speaks to those cities.
- **A distributor stops spending sooner.** The last dollar of a campaign has to promise more than itself. This made the middle of the market profitable without touching ticket sales.
- **Four things, not one score.** Who might come, who comes, what each kind of moviegoer thinks, and whom they tell. The public score is only the average of whoever went, and nothing reads it to decide who comes next.
- **Followers of a hit see only the trade papers.** Rivals react to released grosses, need most of a year, and each company is drawn to different hits. The player's plans are never read.
- **The slate shows facts, not forecasts.** Dates, people, signed terms and deadlines. It never says what a film will earn.
- **The priority comes before anybody is hired.** One choice for the film, changeable at any time for people still to be hired. Signed contracts stay signed.
- **One next step, the same everywhere.** The studio page, the slate and the film page ask one function what to do.
- **Audiences remember a face.** Each actor who has played a part has their own following. A handover to a new generation is eased when somebody the audience knows is in the film.
- **A shared film belongs to two series and is counted once.** Its gross appears once in every total for the studio, the year and the industry. Each series lists it, and the record page says so.
- **Offers are compared, not ranked.** Tags such as "Lowest fee" appear only when true against offers for the same territories. No offer is called the best.
- **Track records are earned.** What a distributor has done with a genre is read from films it really released.
- **Records are written when they fall,** and the one before stays on the page. An older save gets today's holders and no invented succession.
- **Old research stays as it was, right or wrong.**

## Problems found and fixed along the way

| Found by | Problem | Fix |
| --- | --- | --- |
| Counting clicks | Stopping at each stage made a film take 30 to 36 presses against about 20 | The button goes to the next moment worth seeing: the finished package, first reviews, opening, end of the run. A film's page opens on the job waiting there |
| 20-year runs | Films were liked more and more over the decades | Word of mouth starts only when enough people liked a film, and grows with what the film is rather than with its score |
| Reading weekly runs | Circuits kept screens for a film because of its score, whatever it sold | After the first weekend they go by what it has done |
| Timing a year-20 career | A week took a third longer than in 0.6 | Lists that were rebuilt for every campaign and actor are built once a week |
| Reading screens | Two headings repeated the button beside them, and ranks did not say whether they were domestic | Reworded |
| Old saves | A save from 0.6 opened with no hiring priority | The migration fills in Balanced |
| Opening a 20-year 0.6 career | Two dozen series milestones from past years were announced as news in one week | What happened long ago is written down without a word |
| The same | A series could be told it took a record from itself | The series ahead on the first day holds the record, and only a change of hands is news |
