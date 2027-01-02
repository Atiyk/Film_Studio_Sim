# Testing

## Suites

### 0.17

| Command | What ran | Result |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | Strict TypeScript, ESLint, the production build | Clean, on the code that was merged |
| `npm test` | 45 files, 660 tests | All 660 passed in one run |
| `npm run e2e -- --trace off` | 117 scenarios at each of two sizes | 231 passed in one run. 3 were skipped, which set their own sizes |
| `npm run sim -- --bots --years 5`, `--difficulty hard`, `--difficulty easy`, `--bots --growers --years 15` | 48 short careers on Normal and 10 long ones in each version, and 24 short ones each on Hard and Easy | In [BALANCE.md](BALANCE.md). No studio closed |
| `npm run sim -- --years 20 --seeds 3001,3002`, `--years 8 --seeds 3101,3102,3103,3104` | Six worlds with no player, in each version | In [BALANCE.md](BALANCE.md). Every invariant held |
| `npx tsx scripts/exploits.ts hammer 4 40 60`, and two more careers from seed 2 | Every command at random, each pressed twice | It found one fault, described in [SPRINT_15.md](SPRINT_15.md). After the fix nothing gave way in five careers |
| `npx tsx scripts/campaigns.ts`, `difficulty.ts`, `access.ts`, `sources.ts`, `partners.ts`, `rivals.ts`, `casting.ts`, `research.ts` | The same films with one thing changed | In [BALANCE.md](BALANCE.md) |

The measurements ran just before the last two small fixes, for a minus zero and for opening terms after an opening. Neither changes a number in them.

**An earlier full pass** found one real fault, a premise that Undo put back without its characters, and ten failures from five older browser stories that held screens and wording this sprint replaced. All were corrected before the run above.

`tests/sprint15-budget.test.ts`, `sprint15-hiring`, `sprint15-saves`, `sprint15-stories` and `sprint15-studio` are new. The saves file opens a real career saved by 0.16 and plays on. `e2e/sprint15.spec.ts` is eight stories through the real screens, opened at 320, 390, 820 and 1280 wide in both themes and checked for sideways scrolling. Contrast and controls without a name are checked on the main screens by `e2e/sprint12.spec.ts`.

**Speed.** One week on the same six-year career takes 106 to 109 ms against 97 to 100 in 0.16, and the slowest of 40 took 165 against 185.

**Not run:** Safari, Firefox, physical phones, screen readers, and play by people other than the developer.

### 0.16

| Command | What ran | Result |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | Strict TypeScript, ESLint, the production build | Clean |
| `npm test` | 40 files, 610 tests | 604 passed in the last full run. The other six pass since, run by themselves: see below |
| `npm run e2e -- --trace off` | 109 scenarios at each of two sizes | 204 passed and 3 were skipped, which set their own sizes. 11 failed, from six older stories: three held wording this sprint changed, and three held the date, the offer or the question one seed used to bring. They were corrected and all 12 runs of them pass |
| `npm run sim -- --bots --growers --years 15`, `npm run sim -- --bots --years 5` | 20 long and 48 short automated careers in each version | In [BALANCE.md](BALANCE.md). No studio closed |
| `npm run sim -- --years 20 --seeds 3001,3002` | Two worlds with no player, in each version | In [BALANCE.md](BALANCE.md). Every invariant held |
| `npx tsx scripts/exploits.ts hammer 4 40 60`, and eight more careers from seeds 2 and 3 | Every command at random, each pressed twice | It found a crash, described in [SPRINT_14.md](SPRINT_14.md). After the fix nothing gave way |
| `npx tsx scripts/access.ts`, `sources.ts`, `campaigns.ts`, `casting.ts`, `research.ts` | The same films with one thing changed | In [BALANCE.md](BALANCE.md) |

**Tests that rested on luck.** Two full engine runs had seven and six failures, different ones each time. Each needed a film that somebody wanted, in a world that had just been reshuffled, and a changed constant decides which. To be sure nothing had really become harder, the same films were priced in both versions with the luck averaged over 300 draws: how curious people are about them is within a few percent, and the worlds differ among themselves by more. `lab()` can now make a film with ordinary luck, and the tests look for a world where there is a buyer, take the middle of several, or say what they need.

`tests/sprint14.test.ts`, `sprint14-release`, `sprint14-time`, `sprint14-people`, `sprint14-stories`, `sprint14-recut` and `sprint14-saves` are new. The last opens a career saved by 0.15 (`tests/fixtures/save-v15.atl`) and plays on. `e2e/sprint14.spec.ts` is seven stories through the real screens.

**Speed.** One week on the same career takes 142 ms of processor time against 151 in 0.14, on a busier machine than the figures below.

**Not run:** Safari, Firefox, physical phones, screen readers, and play by people other than the developer.

### 0.15

| Command | What ran | Result |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | Strict TypeScript, ESLint, the production build | Clean |
| `npm test` | The 32 files from 0.14, 554 tests, and `tests/layout.test.ts`, 4 tests | All pass |
| `npm run e2e -- --trace off` | 102 scenarios at each of two sizes | All 102 pass on desktop. On a phone 99 passed in the full run and two are skipped because they set their own sizes. The other, a new one, pressed a button behind an open window. It was corrected and passes |

`e2e/layout.spec.ts` covers old addresses, a film as one page, moving between films, the casting table, and widths from 320 to 1120. `tests/layout.test.ts` covers which messages share a row and that a date outside this year says its year. No simulation was run for balance, because nothing in the simulation changed.

### 0.14

| Command | What ran | Result |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | Strict TypeScript, ESLint, the production build | Clean |
| `npm test` | All 32 engine files, 554 tests, in three parts side by side | 551 passed in the last full run. The other three pass since, run by themselves: see below |
| `npm run e2e -- --trace off` | 98 scenarios at each of two sizes | 192 passed in the last full run. One, at both sizes, looked for the guide at the button it used to point at. It was corrected and passes at both. Two are skipped on the phone project because they set their own sizes |
| `npm run sim -- --bots --years 5` | 160 automated careers in each version | In [BALANCE.md](BALANCE.md) |
| `npm run sim -- --years 20 --seeds 3001,3002` | Two worlds with no player, in each version | In [BALANCE.md](BALANCE.md). Every invariant held |
| `npx tsx scripts/exploits.ts hammer 4 40 60` | Every command at random, the new ones included, in a new studio and in a career from 0.9 | Nothing gave way |
| A crawl of every kind of page | Three careers at 320, 390 and 1280 wide, up to 42 pages each | No errors, no controls without a name, no broken text. Three pages spilled sideways at 320 and are fixed |

**The first full engine run** had 17 failures. Some were faults in the game, which [SPRINT_13.md](SPRINT_13.md) lists, and the rest held an old rule or needed something one world's luck used to give them. **The last one** had three. Two took the middle of five or six lucky draws and now take 16 and 24. The same measurements on the old code give the same answer. The third, twenty years in two worlds, ran out of time with three parts sharing the machine, and passes by itself in four minutes.

`tests/sprint13.test.ts` covers approval, zero and undecided, the split, a film with nowhere to open under all three ways of deciding, the services and the five corrections, and opens a real career saved by 0.13 (`tests/fixtures/save-v14.atl`, played by the program). `sprint13-development.test.ts` covers scripts, sizes, ideas, hold and scrap. `sprint13-people.test.ts` covers careers, fit and filmmaker projects. `sprint13-industry.test.ts` covers rankings, tracking, the paper and follows.

`e2e/sprint13.spec.ts` is new: eight stories through the real screens on a phone and a desktop.

These older tests held rules this sprint changed:

| What the test held | What it holds now |
| --- | --- |
| An empty or zero campaign figure leaves the amount to the team | Zero is none, and undecided stops and asks |
| A film nobody will show goes back to the player with a note | It raises one question, and time stops once |
| "Create a sequel" is the first button on any finished film | It is one of the quiet ones |
| The guide points at the button beside the writer | It points at the main button at the top, which a phone shows without scrolling |

**Speed.** One week on the same 0.13 career takes 65 to 73 ms against 56 to 60 before, and the slowest of 52 took 137 ms. In a seven-year career with a 12 MB state it takes 91. Opening a main page on a phone with the processor slowed four times takes 40 to 84 ms, the studio page 342, and the same pages took 35 to 78 and 459 before. The start screen shows its largest part in 0.27 seconds with no layout shift. These are single runs on one machine and not figures from players.

**Not run:** Safari, Firefox, physical phones, screen readers, and play by people other than the developer. The rule-by-rule casting, series and market research scripts were not repeated, because none of the numbers they measure changed.

### 0.13

Everything below ran on the final code. Only these notes changed afterwards.

| Command | What ran | Result |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | Strict TypeScript, ESLint, the production build | Clean |
| `npm test` | All 28 engine files | 500 of 500 passed in one full run |
| `npm run e2e -- --trace off` | 90 scenarios at each of two sizes | 178 passed in one full run. Two are skipped on the phone project because they set their own sizes |
| `npm run sim -- --bots --years 5` | 96 automated careers in each version | In [BALANCE.md](BALANCE.md) |
| `npm run sim -- --years 20 --seeds 3001,3002` | Two worlds with no player, in each version | In [BALANCE.md](BALANCE.md). Every invariant held |
| `npx tsx scripts/exploits.ts hammer 4 40 60` | Every command at random, the hoped-for week included | Nothing gave way |

The first full engine run had ten failures. None was a fault in the game. Four held the old sign-off or needed a second job handed over, and six needed something one world's luck used to give them. They set up what they need now. Writing the new tests did find faults in the game, which [SPRINT_12.md](SPRINT_12.md) lists.

`tests/sprint12.test.ts` is new: fit words and order, who decides with plans, refusals, older settings and money paid once, what a signed offer makes true, the same world under every kind of guidance, the shares of the acting, readings, what is said of a reception, what films become, standing counted once, the library with hundreds of films, hoped-for weeks, and the paper.

`e2e/sprint12.spec.ts` is new: nine stories through the real screens, and every main screen of a busy studio at 390, 820 and 1280 wide in both themes, checked for sideways scrolling, text contrast and controls without a name.

These older tests held rules the owner has changed:

| What the test held | What it holds now |
| --- | --- |
| The list is in exact order of fit | It is in order of the five words |
| A plan is always signed off, whatever was handed over | Recommend asks and Delegate goes ahead |
| "My team" and "I decide everything" | Manual, Recommend, Delegate |
| The new studio's page shows an unknown reputation | It says nobody knows the name yet, and has no reputation panel before there is a record |

**Not run:** the rule-by-rule casting, series and release scripts, because none of the numbers they measure changed.

### Long Shadow and five fixes, after 0.12

| Command | What ran | Result |
| --- | --- | --- |
| `npm test` | All 27 engine files, 474 tests | 473 passed in the full run. The last, in `sprint11.test.ts`, waited for a shoot that happened to have trouble. It now sets up its own question and passes |
| `npm run e2e` | 80 scenarios at two sizes | 158 passed in the full run and one failed: the first romantic comedy, on a phone, where a signed actor now left before the shoot. The test now casts the part again, as a player would, and passes at both sizes |
| `npm run sim -- --bots` | The same six seeds on old and new code, 48 careers each, five or six years | No studio closed in either. On the four seeds run for five years, films under $5M lost money 31% of the time before and 32% after, and $5M to $15M 44% and 40%. Single plans move a great deal both ways, because the luck of every career is reshuffled |

`tests/review12.test.ts` and `e2e/review12.spec.ts` are new. They cover the last week of an offer and the week after it, for distributors and for scripts, how a change is written after a very small week, and films that keep their places and columns while the weeks go by.

**Not run:** a 20-year comparison. Without a player the industry run is the same to the last figure on one seed for two years, because only offers made to the player changed.

### 0.12

| Command | Covers | Result for 0.12 |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | Strict TypeScript, ESLint, the production build | Clean |
| `npm test` | All 26 engine files on the final engine code, 469 tests | 468 passed in the full run. The last, in `review.test.ts`, held the old number of names in a shortlist, was changed and passed alone |
| `npm run e2e` | 79 scenarios at each of two sizes | 155 of 157 passed in the full run of the final build, and one is skipped on a phone because it sets its own sizes. The other two were tests behind the design: the shortcuts a phone leaves to its dock, and a list longer than its window. Both were corrected and passed alone |
| `npx tsx scripts/casting.ts 210` and the same in 0.11 | The same film cast by nine rules | In [BALANCE.md](BALANCE.md) |
| `npx tsx scripts/package.ts shoots 300` and the same in 0.11 | 1,800 shoots in each version | In [BALANCE.md](BALANCE.md) |
| `npm run sim -- --years 20 --seeds 3001` and the same in 0.11 | A world with no player | Identical, film by film |
| `npm run sim -- --bots --years 5`, seeds 2101 to 2106 | 48 automated careers in each version | In [BALANCE.md](BALANCE.md) |

`tests/sprint11.test.ts` is new. It covers one jump of eight weeks against eight of one and four of two, questions that stop time and news that does not, the inbox against the things it is about, offers for a film already in theatres, what a stretch of weeks settled however it is cut, a team that takes a film from idea to theatres, one that may not, one that would have to borrow, jobs taken back, clashes between films, saves in the middle of its work, what departments add, the full list in exact order, pairs and performances before and after, readings that can mislead, directors who say no, the marketing brief, the schedule, the three routes and a real 0.11 save.

`e2e/sprint11.spec.ts` is new. It plays the week menu from the keyboard, a question in the way of a jump, a studio that hands over everything and takes one film back, a film that starts with a director, and a career from 0.11.

These older tests held rules the owner has reversed, and were rewritten for the new ones:

| What the test held | What it holds now |
| --- | --- |
| Every shoot the player runs asks something | Quiet shoots exist, trouble still comes, and both the player and the team can settle it |
| Openings, drafts, reviews and a greenlight take the whole screen, and can be shortened in Settings | Each is told in place, stays on the film's page, and no window opens by itself |
| A jump of weeks stops for an opening or an offer | It goes on, and the message is in the inbox |
| The studio's page opens on a story | It opens on what needs an answer and the films in work |
| Ways out are drawn on one break-even scale | Three cards with the contract's own terms |
| Chemistry between strangers is shown, and exact after an audition | Only what two people have made together, and an impression |
| Delegation is under Settings | It is under Departments |
| Three names on a shortlist with no department | Four, and one more for each level |

An accessibility check (axe, WCAG 2.2 A and AA) of 27 pages in two careers, with the inbox and the week menu open, in light and dark at 375 by 812, 1024 by 768 and 1440 by 900 found no fault. A message that was still fading in was reported once for contrast. Nothing scrolled sideways.

### 0.11

| Command | Covers | Result for 0.11 |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | Strict TypeScript, ESLint, the production build | Clean |
| `npm test` | All 25 engine files | 436 of 438 passed in the full run. The other two relied on what one world happened to hold, were given more draws, and passed alone |
| `npm run e2e` | 77 scenarios at each of two sizes | All pass. They ran in parts, and a scenario that needed a new step was run again alone |
| `npx tsx scripts/package.ts` | What a cast costs, and shoots that ask nothing | In [BALANCE.md](BALANCE.md) |

`tests/sprint10.test.ts` is new. It covers the breaking-even sums against real contracts, committed cash, a film paying for itself once, a shoot that asks exactly when it should, two sides who each have a line, ideas and tone, the front page's choice of story, deadlines, the year on the wall, what skill adds to a fee, and a real 0.10 career with a film on the floor.

`e2e/sprint10.spec.ts` is new. It checks that the guide never lies over the page, over the control it points at or off the screen at 1024 by 768, 1440 by 900 and 375 by 812, through nine steps. It also covers the three ways out, a greenlight at full size and in a window, the studio's front page, and an opening moved on the wall from the keyboard.

Older scenarios changed where a screen did: offers are behind Compare, a new film starts from three choices, and hiring stays in one window. None was skipped or removed.

An accessibility check (axe, WCAG 2.2 A and AA) of 20 pages in light and dark, at 1024 and 375 wide, found nothing.

### 0.10

For 0.10 the owner asked for a short set of checks before the merge in place of the whole suite. This is what ran.

| Command | Covers | Result for 0.10 |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | Strict TypeScript, ESLint, the production build | Clean |
| 13 engine test files: sprint9, exploits, saves, contracts, commands, casting, release, insight, sprint4, sprint8, review, business, determinism | The new rules and everything that handles money, contracts, saves and dates | 214 of 218 passed. The other four were older tests that did not know the new rules, listed below. They were changed and pass alone |
| Seven more: sprint, sprint5, sprint6, people, loopholes, world, career | Delegation, series, people and the start | 113 of 114 passed. The last was a fifth of those older tests, changed and passing alone |
| `e2e/sprint9.spec.ts` | Nine scenarios for what is new, at phone and desktop | All 18 pass |
| `npx tsx scripts/exploits.ts hammer` | Every command twice at random, about thirty careers | Nothing gave way, before the last change to trust |

**Not run for 0.10:** four engine files (sprint3, sprint7, market, longrun) and the older browser scenarios in the final code. The older browser scenarios last ran during the sprint: 122 of 126 passed, and the four were fixed and passed alone. In 0.9 the whole suite was 378 engine tests and 126 browser runs.

Five older tests changed because the rules did:

- A new studio's team now asks before it signs, so handing over a release is tested both ways, and so is opening in theatres after a digital sale is turned down.
- A plan you pass on can go to another studio that had asked to hear it, so passing is tested with and without one.
- A yearbook has room for seven things that stood out, from six.
- What a service pays for a window is judged by the middle of five worlds. The price code is the same as in 0.9, where one world in eight also fell outside the old limit.

`tests/sprint9.test.ts` and `tests/exploits.test.ts` are new. They cover trust, festivals, territories, guarantees that grow, plans that wait for a yes, the opening weekend's chart, follows, careers, rivalries, what rivals can see, difficulty, own films as competition, research that never changes its mind, a real 0.9 save, and every exploit in [SPRINT_9.md](SPRINT_9.md).

An accessibility check (axe, WCAG 2 A and AA with best practice) of 27 pages, light and dark, phone and desktop, found no contrast fault. It found missing page regions, small links on the awards page and an empty table heading, all fixed.

`npm run e2e` reuses a server already running on port 4173. If one is running, rebuild first or it will test old code.

The engine tests check behavior, not only return values: a gifted unknown beats a famous average actor, money opens a bad film but cannot hold it, direct competition hurts more than unrelated competition, circuits book exactly the number agreed, a budget never grows unless the player raises it, exclusive people cannot be hired by anyone else, no research screen changes the game, a reloaded game continues identically, the best market research always matches the market, a department costs what it says, no rival is lost to bankruptcy, a concept never drops what the player chose, a rival bid is a real film with real money, films do not get better every year, and every dollar of cash appears in the ledger.

The newest engine tests cover the spread of results for the same film, runs that add up to their total and survive a reload, moments that cannot be fished for, late bids, digital offers, recasting and rest in a series, directions, test screenings, awards that follow the credits, and saves from every earlier version.

Since 0.6 they also cover what a tenth of a point is worth, near-copies against films that only share a genre, contracts that bring an actor back in a named part, a long series and a recast one, distributors who remember, milestones written once and kept after a reload, readiness and dates, starter films, passing time until a decision, and a real save from 0.5 opened and played on.

Since 0.7 they cover the first film through the default button to the exact week it opens (`tests/release.test.ts`), what does and does not stop time around an opening, and an opening report that stays as it was. `tests/sprint6.test.ts` covers a real save from 0.6, every ticket counted in one crowd, characters played by several actors, new generations, two series in one film counted once in every total, offers compared on the same ground, team priorities that change who is hired, warnings on a full slate, records that keep who held them before, the yearly review, partnerships from the credits, old research kept word for word, rivals who follow public hits, and what more money does for a mid-size film.

Since 0.8, `tests/sprint7.test.ts` covers the start against published figures, a shortage that shrinks with the number of people who care and closes when films fill it, services that run out of places, a rival's year against its cash and people, an event for a film that is one and for one that is not, territories held back, a series that wears out, two answers and no third, script bids won and lost, a script put away and taken up unchanged, every kind of revision, people attached in name and in ink, the weekly trades and the yearbook against the charts, a save written a piece at a time equal to one written at once, and a real save from 0.7 opened and played on.

Since 0.9, `tests/sprint8.test.ts` covers one group for each part of the brief: small and middle campaigns, shared marketing costs, money past the need, events and two of them in one week, interest that moves while a film is made, chapters that have to be wanted again, a slow release paid for, held or left alone, rivals who keep reserves and pay out the rest, films made for home and films nobody bought, services after the same film, a record that opens terms and scores that do not, what everybody knows and what has to be paid for, every trade story against the record, the tutorial's stops, screens and audiences taken apart, rivals that grow and shrink, unknowns worth finding, slates of 5, 12 and 25 films, proposals signed, countered, passed and refused, rankings and the year, films looked forward to, what a career reached, and a real save from 0.8 opened and played on.

Changed in 0.9 for the same reason: tests that judged one film in one world now take the middle of many draws, because one world says little. Market tests expect the world and North America to be known without a team, and three, six or nine names on a scout's list. The test of an event uses a $225M film.

Older tests whose limits or setup changed with the rules in 0.8, listed so that nobody has to look for them. A rival after the same people is now compared over four worlds instead of one and must cost at least three times what an unrelated one does, and the unrelated one may cost up to 18% instead of 14%: it took about 14% off on average, from 8%, because theatres are fuller where the films are. A praised documentary with a crowd behind it must earn 2.5 times one without, from 4, and it does better in each of six worlds. A worn-out series needs two years of rest to recover, not one. The test of a small advertising limit uses a dance film.

The browser tests play whole workflows: a first romantic comedy from a blank page to its analysis, saved and reopened; a self-released film with an exact campaign and bargained theatres; a series with a roadmap; scouting and signing people; years of industry news, awards and changing demand; a delegated film with a distributor; a clash resolved by moving the shoot; and a run extension. The newest cover the start screen after a first game, the tutorial through a stop and a reload, a creative direction and a private test screening, a digital offer and an opening weekend that is shown once. Others cover market research that shows words and no money, opening and canceling a department, the date picker, a film's profit and loss, and the trades in an empty and a busy industry. The rest cover export and import, a damaged save, a full disk, offline play, and the fit and control names of every screen in a new game and a later one.

The 0.6 scenarios are a first film made with a team from a starter idea, every story choice still reachable and kept, openings told once each with reduced motion, a digital-only film, milestones after a reload, a series contract used in the next film, and past films filtered by size. Some start from a prepared save, such as the one with two openings in one week. The two first-film stories are played from a new game.

The 0.7 scenarios are a first film with a priority chosen before anybody is hired, a 0.6 save that stops at its opening weekend, offers compared, countered and signed, a sequel, a new generation and a crossover, a full slate sorted, filtered and handed over, and the year in review, records, partnerships and old research with their empty states. The first and second start from a new game and a real old save. The other four start from states built by the engine's own commands for the test, not from natural play.

The 0.8 scenarios are the tutorial, played four ways by a robot that presses only what is lit: to the end by hand, with a team and a reload in the middle of talks, with a sale to a service, and skipped and picked up again. Then a revision, a script put away and taken up again, a rival bid beaten, the two readings on Create and in the list, the trades with a film's run and the yearbook, and a 0.7 save opened. The tutorial starts from a new game. The others start from states built by the engine's own commands, and the last from a real old save.

The 0.9 scenarios (`e2e/sprint8.spec.ts`) are a proposal signed, countered and passed, a slow release that reaches its decision, the films people look forward to, the note before a very large commitment, and a 0.8 save whose new pages all open. They start from states built by the engine's own commands and from a real old save. The tutorial robot now also checks how often it is asked to confirm something: four times from a blank studio to the money, from nine.

An automated accessibility check (axe, WCAG 2.1 A and AA) on nine new or changed screens, light and dark, at both sizes, found one contrast fault, now fixed. That was in 0.7. It is not part of the suite and was not run again.

## Invariants

`src/sim/invariants.ts` runs inside the long simulations and the bots. It checks for double-booked people, oversold screens or seats, ratings out of range, gross that does not match its weeks, receipts that do not add up, overpaid contracts or investors, and any `NaN` or `undefined`. Since 0.7 also yearly and studio totals that do not add up, crowds that do not match tickets, a shared film counted twice, and records out of order.

## Industry runs

The 0.10 runs are in [BALANCE.md](BALANCE.md). Invariants hold in all 36 worlds of the final economy and in all 168 careers. The tables below are 0.9.

No player, final economy. Invariants hold in all 68 runs. The first two columns are the same 32 seeds, 3001 to 3032. The third is 32 seeds never used while tuning, 5001 to 5032. The long runs are 2201 to 2204. A changed number reshuffles every world, so compare the averages and not single films.

| | 0.8, 8 years | 0.9 | 0.9, fresh worlds | 0.8, 25 years | 0.9, 30 years |
| --- | --- | --- | --- | --- | --- |
| Worlds | 32 | 32 | 32 | 4 | 4 |
| Domestic box office, low / mean / high, $B | 7.3 / 11.3 / 13.5 | 6.6 / 10.6 / 13.0 | 6.7 / 10.6 / 12.7 | 7.4 / 12.7 / 14.2 | 7.2 / 12.0 / 13.7 |
| Worldwide, low / mean / high, $B | 19.7 / 29.5 / 35.0 | 18.1 / 27.9 / 33.9 | 18.2 / 28.0 / 33.6 | 20.0 / 32.9 / 36.8 | 19.7 / 31.4 / 35.4 |
| Films a year | 122 to 201 | 109 to 162 | 112 to 162 | 130 to 196 | 108 to 163 |
| Median cost / gross, $M | 35.9 / 44.6 | 38.6 / 69.1 | 37.5 / 65.3 | 60.2 / 81.8 | 60.9 / 110.5 |
| Median return on a film | -3% | 28% | 29% | 4% | 22% |
| Hits / losses | 22% / 51% | 30% / 40% | 30% / 40% | 21% / 49% | 25% / 40% |
| Top opening / most taken in one year, $M | 136.8 / 2374.6 | 166.8 / 2601.8 | 167.3 / 2966.9 | 140.0 / 1943.0 | 137.2 / 2551.8 |
| Median run, multiple, second-week drop | 10 weeks, 4.18, 43% | 11 weeks, 4.21, 45% | 11 weeks, 4.17, 45% | 10 weeks, 3.89, 48% | 11 weeks, 3.96, 47% |
| Critics, audience, mean / spread | 58 / 20, 6.87 / 0.91 | 59 / 20, 6.85 / 0.92 | 59 / 20, 6.85 / 0.91 | 59 / 19, 7.00 / 0.88 | 59 / 19, 6.91 / 0.87 |
| Studios open / closed, series | 21 / 0.0, 57 | 21 / 0.0, 55 | 21 / 0.0, 55 | 21 / 0.0, 118 | 21 / 0.0, 135 |
| Average acting skill | 58.1 | 57.7 | 57.6 | 58.8 | 58.3 |
| Screens in use, straight to digital | 78%, 33% | 75%, 33% | 75%, 33% | 81%, 41% | 72%, 39% |
| Craft of all films, first / middle / last year | 67.7 / 68.7 / 69.6 | 67.6 / 69.4 / 69.5 | 67.7 / 69.3 / 69.6 | 67.6 / 70.5 / 70.3 | 67.7 / 70.3 / 70.1 |

Craft settles by year ten and does not climb after it.

The first year is the one built from published figures. Domestic theatres took $8.49B on average in the 32 worlds, between $7.6B and $9.2B, from 128 films, and $8.42B in the fresh ones. In 0.8 it was $8.70B when run again on these seeds. From year two to seven the average is $10.83B, from $11.62B. The game's year has more hits than real ones since 2020: see [BALANCE.md](BALANCE.md).

Commands: `npm run sim -- --years 8 --runs 32 --from 3000 --csv films.csv`, the same with `--from 5000`, then `--years 30 --runs 4 --from 2200`. `npx tsx scripts/outcomes.ts films.csv` prints tables by budget, package and kind. For the "before" side, check out commit `74f6d0c` and run the same line there.

### Share of domestic distribution

| Company | Expected | 0.8, 8 years | 0.9 | Lowest and highest world | Fresh worlds | 30 years | Films a year |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Crownlight Entertainment | 26.0% | 28.0% | 26.1% | 22.1 to 29.2% | 27.2% | 24.6% | 16.6 |
| Atlas Motion Pictures | 20.0% | 20.9% | 22.2% | 17.2 to 25.8% | 21.7% | 24.6% | 19.7 |
| Meridian Entertainment | 11.4% | 10.8% | 11.2% | 7.2 to 16.5% | 11.0% | 10.1% | 6.8 |
| Redwood Studios | 10.4% | 10.3% | 9.3% | 6.3 to 12.4% | 9.2% | 11.9% | 12.3 |
| Stillwater Pictures | 7.0% | 7.3% | 8.4% | 6.1 to 13.2% | 8.3% | 10.3% | 13.2 |
| Summit Crest Pictures | 6.7% | 6.3% | 6.3% | 4.1 to 10.2% | 6.1% | 6.2% | 8.0 |
| Silvergate Entertainment | 5.7% | 5.9% | 6.0% | 2.4 to 9.2% | 5.9% | 3.6% | 8.8 |
| Horizon Pictures | 3.9% | 3.4% | 3.2% | 1.7 to 5.6% | 3.0% | 1.8% | 9.0 |
| Other companies | 9.0% | 7.1% | 7.3% | 5.4 to 9.4% | 7.5% | 6.8% | 34.8 |

### Genres

Share of domestic gross. The reference sets the first year only.

| Genre | Reference | 0.8, 8 years | 0.9 | Fresh worlds | 0.8, 25 years | 0.9, 30 years |
| --- | --- | --- | --- | --- | --- | --- |
| Drama | 12% | 16.2% | 15.1% | 15.9% | 16.5% | 16.7% |
| Comedy | 16% | 16.6% | 15.7% | 15.3% | 21.7% | 19.9% |
| Action | 30% | 24.0% | 26.7% | 25.8% | 19.8% | 24.5% |
| Science fiction | 13% | 17.8% | 17.5% | 18.1% | 16.8% | 13.4% |
| Thriller | 6% | 5.6% | 5.7% | 5.4% | 5.4% | 3.9% |
| Horror | 12% | 11.7% | 12.2% | 11.9% | 12.4% | 14.6% |
| Musical | 10% | 8.0% | 7.0% | 7.5% | 7.5% | 6.9% |
| Documentary | 1% | 0.2% | 0.1% | 0.1% | 0.1% | 0.1% |

Percentiles by budget, execution and kind of film, and what falls short, are in [BALANCE.md](BALANCE.md).

## Player strategies

Eight fixed plans: `npm run sim -- --bots --years 6 --runs 12 --from 2100`. One kind of film only: `--bots --stress --years 6 --runs 6 --from 2500`. By difficulty: `--bots --years 5 --runs 4 --from 2400 --difficulty easy` or `hard`. Healthy, tired and burned series: `npx tsx scripts/series.ts`. The same film by every way out: `npx tsx scripts/routes.ts`. Players that learn, and three that never change: `--bots --learners --years 8 --runs 12 --from 4100`. Larger studios: `--bots --stage emerging --plans "Learner, careful/Learner, ambitious/Diversified indie" --years 5 --runs 4 --from 4200`, and `established` or `major`. Long careers: `--bots --plans "Learner, careful/Learner, ambitious" --years 15 --runs 4 --from 4100` and `--years 25 --runs 4 --from 4300`. One decision at a time: `npx tsx scripts/effects.ts pairs 6`. What a score is worth: `npx tsx scripts/effects.ts ratings 6`. What more money does: `npx tsx scripts/spend.ts 4`. Runs worth reading: `npx tsx scripts/stories.ts 4 sprint6a`. Market research: `npx tsx scripts/research.ts 6 3`. Results are in [BALANCE.md](BALANCE.md).

## Notices

In nine automated careers, news about a rival's date near one of the player's films came 0 to 16 times in the last year. It never stops time. Notices of one film moving back and forth are at least three weeks apart.

## Size and speed

One career on the same seed in each version, played by the program for 30 years with no films of its own, one after the other on a quiet machine. "One week" is the engine alone, over the last 26 weeks of that year.

| Year | State as text, 0.8 | 0.9 | Saved file, 0.8 | 0.9 | One week, median, 0.8 | 0.9 | Slowest of 26, 0.8 | 0.9 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 2.9 MB | 2.9 MB | 0.7 MB | 0.7 MB | 42 ms | 46 ms | 67 ms | 73 ms |
| 10 | 16.0 MB | 14.3 MB | 3.6 MB | 3.3 MB | 78 ms | 69 ms | 170 ms | 124 ms |
| 20 | 28.2 MB | 25.2 MB | 6.3 MB | 5.7 MB | 76 ms | 63 ms | 139 ms | 107 ms |
| 30 | 40.0 MB | 36.9 MB | 8.9 MB | 8.3 MB | 101 ms | 81 ms | 193 ms | 212 ms |

The new work costs about 4 ms a week in the first year. Later there are about a sixth fewer films to play, which more than pays for it. The same machine is slower at year 30 of 0.8 than the 73 ms published last time, so compare the columns and not the two documents.

## Not covered

Safari and Firefox were not available. Nor were physical phones, real screen readers, or play by people other than the developer.
