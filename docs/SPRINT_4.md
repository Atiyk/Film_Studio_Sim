# Fourth sprint: from 0.4 to 0.5

What the fourth production brief asked for, where it lives, what was decided and what was found on the way. Results are in [BALANCE.md](BALANCE.md), what is tested in [TESTING.md](TESTING.md), save changes in [SAVES.md](SAVES.md).

## Scope

The aim was an industry that feels alive: films that surprise people weeks after they open, companies with a character, and people whose careers have a story. Nothing was added that the owner had ruled out. There are no physical facilities, mergers, permanent rival closures, television or streaming divisions, theatre ownership, staff micromanagement, awards campaign budgets or corporate finance. There are still five sections, six departments, two awards shows, one starting world and three starting amounts. The game calls no model, image service or server while it runs.

## Checklist

| Brief | Built in | Checked by |
| --- | --- | --- |
| 1 Start screen | `ui/screens/Start.tsx` | `e2e/sprint4.spec.ts`, screenshots |
| 2 Interactive tutorial | `ui/tour.ts`, `ui/components/Tour.tsx` | `tests/sprint4.test.ts` "the first film", browser test through stop, reload and resume |
| 3 Market research as one list | `insight/intel.ts`, `systems/research.ts`, `ui/screens/industry/Market.tsx`, `ui/components/MarketBrief.tsx` | `tests/insight.test.ts`, `scripts/research.ts` |
| 4 Honest campaigns, momentum, moments | `systems/marketing.ts`, `systems/moments.ts`, `systems/response.ts` | `tests/sprint4.test.ts`, `scripts/effects.ts` |
| 5 Identities, rivals, who made and who released | `systems/brand.ts`, `systems/ai.ts`, `ui/screens/Industry.tsx` | Industry runs, browser test |
| 6 Box office tails | `systems/response.ts`, `systems/room.ts`, `systems/boxoffice.ts` | Percentile tables in [BALANCE.md](BALANCE.md) |
| 7 Direction, test screenings, disagreements | `systems/direction.ts`, `systems/screening.ts`, `systems/clash.ts` | `tests/sprint4.test.ts`, browser test, `scripts/effects.ts` |
| 8 Partnerships, genre breakthroughs, breakouts | `systems/talent.ts`, `systems/partners.ts`, `insight/careers.ts` | `tests/people.test.ts`, `scripts/effects.ts` |
| 9 Franchises | `systems/series.ts`, `systems/franchise.ts`, `ui/screens/Library.tsx` | `tests/sprint4.test.ts` "franchises", `scripts/effects.ts` |
| 10 Distributors, late territories, digital | `systems/distribution.ts`, `systems/late.ts`, `systems/digital.ts`, `config/digital.ts` | `tests/sprint4.test.ts` "distributors after opening", "digital services" |
| 11 Weekly recap and opening weekend | `insight/weekly.ts`, `ui/components/Recap.tsx`, `ui/components/Opening.tsx` | `tests/sprint4.test.ts` "opening weekend", browser test |
| 12 One film page, films in work | `ui/screens/Film.tsx`, `ui/components/Handoff.tsx`, `ui/screens/Studio.tsx` | Browser tests, screenshots |
| 13A Names, titles, premises, news | `gen/names.ts`, `gen/titles.ts`, `gen/synopsis.ts`, `config/lines.ts`, `systems/beats.ts` | 8,000 generated concepts, samples read by hand |
| 13B Awards race, effects, records | `systems/awards.ts`, `insight/records.ts`, `ui/screens/Awards.tsx` | `tests/sprint4.test.ts` "awards" |
| 14, 15 Measurements, tests, older saves | `src/sim`, `scripts`, `tests`, `e2e`, `persistence/migrations.ts` | [TESTING.md](TESTING.md) |

## Decisions

- **There is no roll on the final gross.** Potential, execution and response are separate, and response happens week by week with a cause each time. A film's weekly results add up to its total, and saving halfway through a run and loading gives the same ending.
- **Good work buys a floor, not a ceiling.** Sound films lose less to bad draws. They keep everything a good draw gives. So skill shows up most clearly in the share of films that lose money.
- **Big hits need somewhere to play.** Talk raises awareness, which fills seats, which wins screens. The count of screens, seats and people is the same as before.
- **An audience left waiting has to be a real gap.** It is judged on the film's main genre and theme against everything that opened in the last year or so. Adding a second genre does not create one, and one crowd is counted once.
- **Moments belong to films.** The roll uses the film and how many weeks it has been out, so no amount of rescheduling, spending or reloading gets another.
- **A distributor's choice stays a choice.** Late bids cover only what is unsold, come at most twice, and need proof in ticket sales.
- **A digital window is not extra money.** It replaces part of what the library would have paid, and it is sold once.
- **Research became smaller.** One list, one word. Trends, crowding and opportunity ratings are gone from the overview. What is playing and announced is public, and is listed as fact.
- **Franchises were not weakened.** Rest, returning faces and a good film are worth more. Rushing and recasting cost more.
- **A direction is a trade.** Each one gives and takes, and what it gives depends on the people and money really on the film. Balanced is the safe choice.
- **The tutorial uses the real game.** It has no scripted film and gives no bonus. A lesson is over when the thing has happened, by whichever route.
- **Old careers are not renamed.** New names and titles apply only to people and films made from now on.

## Titles and names

8,000 generated concepts gave no repeated title. Under 1% carry a number. Titles run from 3.0 to 3.8 words on average, by genre. Each genre has its own shapes: action titles are short and hard, romances and comedies talk, horror names a place or a thing, documentaries say what they are about. Heavier genres avoid the soft nouns that made everything sound like a novel. Names come from where a person is from, and a list keeps out well-known real people.

Reading samples by hand is a judgement. Premises are one to three plain sentences and the old habit of a quirky last line is gone, but over a long career you will notice the patterns.

## Problems found and fixed along the way

| Found by | Problem | Fix |
| --- | --- | --- |
| Awards test | People whose film was finished before Week 1 never had it on their page, so their award was missing too | The starting world keeps those credits, and older saves get them back |
| Paired films | An audience left waiting was worth only about 7% more to a film | Those people are now keener as well as more numerous |
| Industry runs | Small films had lost some of their upside while big ones gained it | The same change, which helps small films most |
| Reading runs week by week | In a crowded summer or holiday week, circuits renewed runs in no useful order, so a film rated 8.5 and still taking $20M a week could lose every screen at once. It happened to one to five films a year | The fullest rooms are renewed first, a renewal promises only a minimum, and openings leave a little more room for films already playing |
| Event counts | One film in seven had a cultural moment, which is not rare | Fewer, and a little stronger |
| Reading the news | A film could be called a phenomenon and a collapse within weeks | Each verdict is given once, weighted by where the money is |
| Browser play | The tutorial pointed at a hidden control on phones | It looks for the copy that is on screen |
| Browser play | A film that ended its run with digital bids waiting did not stop time | It does now, with a link to the offers |
| Name audit | Some generated names matched famous people | Removed, with a list that keeps them out |
| Reading the news | A dozen series films announced as separate items in one week | One item for each studio |
| Playing on a phone | Arrows in the list of films wrapped onto their own line | Hidden there. The whole row is the link |

## Closest alternatives

| Asked | Built instead | Why |
| --- | --- | --- |
| Manual, assisted and delegated modes for every step | I decide, or My team, inside limits you set | A third state repeated what the limits already do |
| Tests in Firefox and WebKit | Chromium only, at phone and desktop sizes | Neither browser was available where this was built |
| Exact odds of the rarest outcomes | Percentiles to P99, and the largest film seen | Films beyond that are too few to give a rate |
