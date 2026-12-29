# Fifth sprint: from 0.5 to 0.6

What the fifth brief asked for, where it lives, what was decided and what was found on the way. Results are in [BALANCE.md](BALANCE.md), what is tested in [TESTING.md](TESTING.md), save changes in [SAVES.md](SAVES.md).

## Scope

The aim was a game that is easier to start and deeper to stay with: small films that can make a living, slates that reward a plan, people and companies that remember, and a first hour that gets to an opening night. The starting world, weekly time, the three starting amounts, five sections, six departments and their prices are unchanged. Nothing was added that the owner had ruled out.

## Checklist

| Brief | Built in | Checked by |
| --- | --- | --- |
| 1 Box office | `systems/response.ts`, `systems/boxoffice.ts`, `config/balance.ts` | `scripts/outcomes.ts`, tables in [BALANCE.md](BALANCE.md) |
| 2 Strategies | `sameness()` in `systems/filmmath.ts`, `sated()` in `systems/room.ts`, `systems/marketing.ts` | Automated plans, including plans that learn and one that never does |
| 3 Scores and audiences | `satisfaction()` and `devotion()` in `systems/response.ts` | `tests/sprint5.test.ts` "how much a score is worth", `scripts/effects.ts ratings` |
| 4 Franchises | `systems/franchise.ts`, `systems/series.ts`, `systems/agreements.ts`, `ui/components/PactSheet.tsx`, `ui/screens/film/Cast.tsx` | `tests/sprint5.test.ts` "contracts for a series", "a long series", browser test |
| 5 First hour | `ui/screens/Create.tsx`, `ui/components/Skip.tsx`, `ui/tour.ts`, `config/presets.ts`, `advance.ts` | `tests/sprint5.test.ts` "a first film", two browser tests |
| 6 Talent | `gen/canon.ts`, `systems/talent.ts`, `systems/production.ts`, `systems/casting.ts` | `tests/sprint5.test.ts` "the starting world", industry runs |
| 7 Openings and milestones | `systems/feats.ts`, `insight/weekly.ts`, `ui/components/Opening.tsx` | `tests/sprint5.test.ts` "milestones", browser tests |
| 8 Specialty distribution | `dealings()` in `systems/distribution.ts`, `systems/late.ts`, `partnerEdge()` in `systems/marketing.ts` | `tests/sprint5.test.ts` "distributors" |
| 9 Living industry | `systems/rivals.ts`, `systems/courtship.ts`, `systems/ai.ts` | Industry runs, `tests/sprint3.test.ts` "competing offers" |
| 10 Research and dates | `insight/ready.ts`, `insight/market.ts`, `insight/dates.ts`, `ui/screens/industry/Market.tsx`, `ui/screens/film/Release.tsx` | `tests/sprint5.test.ts` "advice about dates", `scripts/research.ts`, browser tests |

## Decisions

- **One curve from score to behavior.** Four places used to read the audience score in their own way, so a tenth of a point could count four times. They now share one.
- **A copy tires people, a specialist does not.** Sameness is judged film against film. There is no penalty for the number of films or for staying in one genre.
- **Starter films are ordinary films.** Five small ideas in five genres, each with a sensible budget, no discount, nobody attached and no promise. Everything can be changed before it goes on the slate. They stop being offered once a first film is out.
- **Nothing left Create.** Essentials come first. The rest sits under Story details, Characters and relationships, and Where the money goes, and each says what is inside while it is shut.
- **Handing work over is asked early.** Who does the hiring is one question on the same page as the budget. A team works at the same prices and inside the same limits.
- **Time stops at your work.** "Go to the next decision" also stops when a film comes to a job only you can do, once. It never answers a question for you.
- **You can overrule the team about theatres.** When it recommends a digital sale, one of the answers is now to open the film anyway. Before, saying no and handing the job back brought the same question every week.
- **A series contract names a part.** It does not override dates, and it is not a promise that the film gets made.
- **Milestones are records.** They pay nothing, come from what happened, are written once, and older careers are not congratulated for the past.
- **A discovery has to be one.** The game writes down how known someone was when their first film for you came out. It says nothing about people it has no note for.
- **Dates start from when the film can be ready.** A season it cannot reach is not recommended. The next one it can make is named instead.
- **Comparables are facts.** Released films, real grosses, real scores, and budgets marked as estimates. Nothing is worked out from them.

## Problems found and fixed along the way

| Found by | Problem | Fix |
| --- | --- | --- |
| Playing the first film in a browser | The tutorial pointed at a job the team already had | It points at time instead, and says who is working |
| The same | A film handed to the team came back every week with the same digital question | A third answer: open it anyway |
| The same | "Until I have to decide" ran past a finished script waiting for a greenlight | It stops there, once |
| Reading screens | Valentine's Day was suggested to a film nobody had written | Advice starts from the earliest week the film could open |
| Browser tests | Filters were shown above an empty list in week one | Hidden until there is something to filter |
| Simulations | A few films made for under $3M passed $1 billion | A small story runs out of new people sooner than a spectacle does |
| The same | Making one film over and over did better than a varied slate | The third and fourth copy cost much more. One is still easily forgiven |
| The same | A studio of small horror films earned five times what comedy or drama did for the same money | Fewer people turn out for horror, and its marks are read less kindly |
| Engine tests | Two tests relied on one film doing well | They play films until one has done what the test needs |
