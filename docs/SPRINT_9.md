# Ninth sprint: from 0.9 to 0.10

What the Sprint 9 brief asked for, where it lives, what was decided, what was tried in order to break it, and what was found on the way. Results are in [BALANCE.md](BALANCE.md), what is tested in [TESTING.md](TESTING.md), save changes in [SAVES.md](SAVES.md), the rules in [SIMULATION.md](SIMULATION.md) and the look in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). The baseline is commit `c956637`.

## Scope

A larger studio should still have something to fight for. Different kinds of studio should work, and people, series and rivals should be worth remembering. The opening weekend should be the payoff. The game should look like the trade paper of the industry it is about, and it should report results and never explain them.

The shared start, the three starting amounts, exact budgets, weekly play, five sections, three offers to a person and one counteroffer to a company are unchanged.

## Checklist

| Brief | Built in | Checked by |
| --- | --- | --- |
| 2B Scarce talent | `systems/courtship.ts`: rivals come for people in talks with a real film, part, purse and dates | "are bolder on Hard than on Easy", "keep a rivalry only on what really happened" |
| 2C Changing goals | `insight/frontpage.ts`, Studio page, records and firsts. No imposed targets | "tells new stories from the next chapter", screens |
| 2D Real exposure | Unchanged costs. Large films still lose as deeply | Tables by budget, "can sink a very expensive chapter" |
| 2E Rivals that earn their nerve | `confidence()`, `visible()`, `BAL.rivalry` | "gain confidence from their own results, and none from the player's", "cannot see how much money the player has" |
| 3 Studio identities | `systems/trust.ts`: trust carries to films near the ones people enjoyed | "carries to films like the ones people enjoyed", fixed plans in [BALANCE.md](BALANCE.md) |
| 4 Bigger budgets | Scope, cast and need were already the mechanism. Now confidence decides how much rivals stake | "reaches more people when a story can use it", `scripts/spend.ts` |
| 5 Box office distribution | **Unchanged, as asked** | Counts past $500M, $1B and $2B are level |
| 6 Series | `reviewSeries()` in `systems/rivals.ts`, `Franchise.rest` | `scripts/series.ts`, "want more after a wait and less right after a film" |
| 7B Own films compete | Calendar conflicts name the studio's own films, `insight/dates.ts` | "names the studio's own film as competition", "eat into each other when five of a kind open together" |
| 7C Decisions, not chores | Release plans that wait for a yes: `askPlan()`, `answerPlan()`, `settings.signoff` | "a team that asks before it signs", "what the code review found" |
| 8 Shared knowledge | `systems/research.ts`: smaller and steadier errors, fresher by level | `scripts/research.ts`, "gives the same reading however often it is opened" |
| 9 Talent | Reinvention, cooling partnerships, companions and real suitors in `systems/proposals.ts`, `insight/histories.ts` | "a career, laid out", "lets a partnership cool" |
| 10A Festivals | `systems/festivals.ts`, `config/festivals.ts` | "festivals", `e2e/sprint9.spec.ts` |
| 10B Conditional terms | `raise` in a contract: a guarantee that grows when a film earns it. Slow releases as in 0.9 | "pays a larger guarantee once" |
| 10C Regional rights | Home-only offers, `narrow()`, `insight/offers.ts` | "never sells a place twice, whatever order the contracts are signed in" |
| 10D Relationships | Distributors' memory from 0.8, trust in how keen they are | "remember how a studio's films did for them" |
| 11B Art direction | `styles.css`, `Halftone.tsx`, `FrontPage.tsx` and all eight main surfaces | [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), accessibility check, screenshots |
| 12 Opening weekend | `WeekendChart`, `ui/components/Opening.tsx` | "the opening weekend", four scenarios in `e2e/sprint9.spec.ts` |
| 13 No explanations | **`insight/postmortem.ts` deleted.** Results show facts | "says what happened and never why, there or anywhere else" |
| 14D Guided or unrestricted | Start screen, `ui/tour.ts` | "nobody is guided who did not ask to be" |
| 15 Animation | **Unchanged, as asked** | No file of that kind touched |
| 16 A living industry | `systems/rivalries.ts`, follows, front page, yearbook | "the trades", "rivals" |
| 17 Trying to break it | `src/sim/hammer.ts`, `scripts/exploits.ts` | `tests/exploits.test.ts` and the table below |

## Decisions

- **Difficulty now changes how boldly rivals compete.** It used to change money only. The brief asked for this. It still touches no film, audience, price, chance, person or starting world, and a test compares the same world on two settings.
- **Rivals act on what anybody can read.** Their nerve comes from their own results. What they notice about the player is the player's share of the public charts. Giving the player $400M changes no rival decision.
- **A rivalry does nothing.** It is counted from dates, prizes and people two studios really competed for. If it gave a bonus it would be a story the game tells itself.
- **Festivals promise nothing.** They have no prizes and guarantee no buyer. The real price is weeks. The best of what they give is a room, and only a warm one helps.
- **A guarantee that grows is not extra money.** It starts lower, pays once and still counts against what the film earns.
- **A team lays out the plan and waits.** Silence signs nothing. Older careers keep teams that act by themselves, because that is what they were told to do.
- **The guide is asked for, not offered twice.** Guided and unrestricted starts differ in nothing else.
- **The opening is short and can always be skipped.** Five beats in four and a half seconds. The figures are settled before the first, and with reduced motion it is all there at once.
- **No screen says why.** The page that ranked what helped and hurt a film is gone, with its advice. What remains is on the record: money, seats, holds, scores, reviews.
- **What everybody knows is now mostly right.** It misses by one word and rarely by more. Regions, themes, freshness and certainty are still what a Marketing team is for.
- **The look is a paper, and the desk stays a desk.** Rules and headlines in place of cards, one spot color, tables left as tables.

## What was tried in order to break it

`npx tsx scripts/exploits.ts hammer 4 40 60` presses each of 65 commands at random with sensible, silly and impossible values, always twice, and checks every rule of the books after each week. About thirty careers were played this way in new and mature studios. Four faults came out of it and out of reading the numbers. After the fixes nothing gave way.

"Fair" means strong or weak for a reason a player could see. "Fault" means the game was wrong.

| Tried | How | Verdict | What was done, and proof |
| --- | --- | --- | --- |
| Overpay a writer, then sell the script | A $10M script of quality 80 sold for $0.8M more than it cost | **Fault** | A script is now worth what somebody would pay for it, whatever was spent. The same trade loses $1.0M. "is not made by paying a writer far too much" |
| Send a counteroffer that is not a number | It was accepted into the contract and used up the counter | **Fault** | Refused, and the counter is still there. "is not made by counting on a figure that is not one" |
| Offer a person nothing or a negative fee | It opened talks before it was refused | **Fault** | Checked first, nothing changes. Same test |
| Recut a film while a festival has it | The game stopped | **Fault** | Refused with a reason. "keeps the cut it was sent" |
| Buy and sell series rights again and again | $50M, 3 worlds, 10 years, 64 bought and 59 sold | Fair | Ends with $40M to $47M |
| Buy or write scripts to sell | Repeated on several qualities | Fair | Each loses $19,000 to $26,000 |
| Five similar films on one weekend, or a week or five weeks apart | 8 worlds, $35M campaigns | Fair | Each takes about 45% of what one alone takes. Spacing hardly helps, because it is the same people. "eat into each other when five of a kind open together" |
| One kind of cheap film for ever | Small horror, documentaries, musicals, middle budgets | Fair, horror is strong | [BALANCE.md](BALANCE.md), one kind of film. A run of the same thing thins its own crowd |
| Pay far past what a story needs | 2 to 4 times the need | Fair | Every extra dollar is lost. `scripts/spend.ts` |
| Send one film to a festival again until it says yes | Same festival twice, or two at once | Closed | One answer, fixed when the film is finished. "take a film once, are paid once" |
| Open a film while a festival has it, to get both | | Closed | It is withdrawn and the fee is gone. "lose the film when it opens first" |
| Festivals as certain profit | 48 films sent or not sent, same worlds | Fair | Better in 20 of 48, middle result a small loss. No certain profit |
| Sell the world and then parts of it, in any order | Contracts signed in every order | Closed | Each signature takes its places out of every other offer. "never sells a place twice" |
| Collect a growing guarantee twice | Pass the bar again, reload | Closed | "pays a larger guarantee once" |
| Bid up a guarantee and keep the later rise as well | Counter for more up front | **Fault**, found in review | The rise is dropped once what is up front comes near it. "never offers a bonus smaller than what has just been agreed" |
| Ask for a better reading of the market by looking again | Open, sort, copy, reload | Closed | "gives the same reading however often it is opened, copied or reloaded" |
| Press Open twice, reopen a finished run, close an opening three times | | Closed | Nothing is counted twice. "cannot be opened again once a film has run" |
| Skip the opening or half of it for a different result | Skip, Escape, reduced motion | Closed | Settled before it is shown. `e2e/sprint9.spec.ts` |
| Let a team spend without a yes | Hand over everything and press Next week | Closed | "is how a new studio starts, and commits nothing until it is answered", "keeps to a figure it was given" |
| Approve a plan whose contract has gone | Wait past the date, then approve | **Fault**, found in review | Nothing is signed and the studio is told. "says so when a contract in an approved plan has gone" |
| Follow somebody to learn more or gain by it | Follow everybody, compare two worlds | Closed | The industry never hears of it, and there is a limit. "are only sorted by it" |
| Farm one breakthrough again and again | Same person, several hits | Closed | Each kind is written once in a career. "are told once, together, and never twice" |
| Get a person who is busy or promised elsewhere | Random offers, 30 careers | Closed | "are never booked twice" |
| More than three offers, or a second counter | Pressed twice at random | Closed | "raises the ask after every refusal, ends after three, and cannot be reset", "allows exactly one distribution counteroffer" |
| Rivals bidding with money they do not have | | Closed | `couldTake()` is read again on the day. "judge the same year differently, and never give what they do not have" |
| Rivals reading the player's cash | $400M given to the player | Closed | Every rival decision is the same. "cannot see how much money the player has" |
| Swap a loved lead, or restart a tired series at once | `scripts/series.ts`, `scripts/effects.ts` | Fair | It costs what the audience had put into them, and a fresh start only part of the way |
| Widen a slow release for ever | | Closed | One offer, one charge, only screens that exist. "asks before it goes wider, books what it offered and charges once" |

The strongest finding came from comparing careers and not from pressing buttons. Making many small horror films, each on a new subject, had become worth about twice what it was in 0.9, because each arrived nearly as trusted as the last. **Fault**, corrected in `trust.ts`, with a test that a film which is only similar gets less than half the trust.

One command, a bid for a rival's finished film, was never reached by the random presses, because no studio in them had its own distribution arm at the right moment. It is covered by "needs a distribution arm, then competes with a real offer".

## Problems found and fixed along the way

Besides the faults above, reading the whole change once more as a reviewer found these. Each has a test under "what the code review found".

| Problem | Fix |
| --- | --- |
| A plan showed only the contracts it had picked and withdrew the other bids | Every bid stays on the desk |
| A plan could wait longer than the offers in it lasted | It waits no longer than the first of them |
| Turning down a digital sale let the team open in theatres without asking | It asks there too |
| A studio with credit but little cash was refused by a festival after being chosen | Travel can be paid from credit, like everything else |
| A shelved film was still waiting for a festival | It is withdrawn |
| A small company's film reached the player's market while it was at a festival | It arrives when the festival is over |

## Results

**Is the industry believable?** As much as in 0.9, which was the aim. Over 32 worlds of 8 years on the same seeds, each size of film loses money as often to within about a point. $500M, $1B and $2B films come 18.6, 5.1 and 0.32 times a year, from 18.4, 5.1 and 0.29. Over 25 years no company closes and craft levels off.

**Is a studio worth running?** Yes, by several roads, and still kindly. All eight fixed plans stay open and at least two thirds of their careers grow. The first version of audience trust made small horror studios twice as rich. That was found by comparing 18 careers with 0.9, traced to one number and corrected.

**Do the new things happen?** In worlds of 8 years with no player, rivals show 27 to 41 films at festivals and are turned down 7 to 14 times, 6 to 22 people reinvent themselves, and two or three rivalries earn a name. The first rule for a rivalry was so strict that none ever did, which was found the same way.

The tables are in [BALANCE.md](BALANCE.md). Everything here was played by programs.

## Against the brief

| Part | Result |
| --- | --- |
| 2 Late game | Met in mechanism. Rivals gain nerve from their own films. Whether it feels harder needs players |
| 3 Studio identities | Met. Paths differ, and prestige is the leanest |
| 4 Bigger budgets | Partly met by what was there. Money pays where the story has a use for it, and mostly does not by itself |
| 5 Box office distribution | Unchanged, as asked |
| 6 Series | Met. Rests, recasting and recovery work. Eight-year risk is level with 0.9 |
| 7 Own films and delegation | Met |
| 8 Shared knowledge | Met. Demand is exactly right 74% of the time without a team, and more than one word out 1% |
| 9 Talent | Met |
| 10 Distribution | Met. A festival helps fewer than half of the films sent |
| 11 Art direction | Met on all main surfaces, light and dark, phone and desktop |
| 12 Opening weekend | Met |
| 13 No explanations | Met. The page that explained results is deleted |
| 14 Guided or unrestricted | Met |
| 15 Animation | Unchanged, as asked |
| 16 A living industry | Met |
| 17 Exploit tests | Met. See above |
| 18 Checks | Partly met. The owner asked for a short set at the end in place of the whole suite. [TESTING.md](TESTING.md) says what ran |

## Known limits

- The last whole run of every engine and browser test was not made for this version, by the owner's decision. What ran is listed in [TESTING.md](TESTING.md).
- Players that learn, one-kind plans and larger starting studios were not measured again after the last change to trust.
- Easy, Normal and Hard rest on four careers a plan.
- Nobody outside development has played this version. Safari, Firefox, physical phones and screen readers were not available.
- Small horror is still the kindest start.

## Exact commands

```
npm run typecheck && npm run lint && npm test && npm run build && npm run e2e -- --trace off
npm run sim -- --years 8 --runs 16 --from 3000 --csv films.csv      # and --from 5000
npm run sim -- --years 25 --runs 4 --from 2200
npm run sim -- --bots --years 6 --runs 6 --from 2100
npm run sim -- --bots --years 6 --runs 12 --from 2600 --plans "Low-budget horror/Bigger mainstream"
npm run sim -- --bots --years 5 --runs 4 --from 2400 --difficulty easy   # and normal, hard
npx tsx scripts/research.ts
npx tsx scripts/effects.ts pairs 4
npx tsx scripts/series.ts 4; npx tsx scripts/spend.ts 4; npx tsx scripts/routes.ts 2 concert prestige horror
npx tsx scripts/exploits.ts hammer 4 40 60
```

The "before" side is commit `c956637` with the same lines.
