# Twelfth sprint: from 0.12 to 0.13

This sprint starts from the Long Shadow design and the five fixes merged with it (commit `8545cb6`, merged as `6fbdac6`). Results are in [BALANCE.md](BALANCE.md), what was tested in [TESTING.md](TESTING.md), save changes in [SAVES.md](SAVES.md).

## What a player notices

- **Five words for a fit.** Excellent, good, reasonable, questionable, poor. People with the same word are listed by what they ask, and the choice between them is skill, price and time.
- **Manual, Recommend, Delegate.** One setting for every kind of work, for the studio or for one film. Recommend brings a plan with names, dates and prices. Delegate does not come back for a routine yes.
- **Offers are plans.** Each distributor names its week, its theatres and its way of opening, beside the guarantee, the fee and what stays yours.
- **A home that grows with the slate.** One film has the page to itself, a few are a short list, many get filters. Everything that needs an answer is on it, one line for each film. Cash comes first and the year's profit is on the Cash page.
- **Three ways to start.** Guided, standard, or no guidance, in the same world with the same money.
- **People with their own idea of the film.** Now and then a writer or a director sees it differently. Most do not.
- **What a film rests on** is said on its cast page, and decides how much each part counts.
- **How it was received.** Up to four lines that are about this film and no other, from results that are already settled.
- **What a film became.** Records stay with the film after another takes them, and a few films earn a word years later.
- **A name that moves with a hit.** Commercial standing, prestige and recognition start to rise in a film's fourth week, not when its last theatre closes.
- **The Library is a filmography** that sorts, filters and searches.
- **The schedule** shows eight weeks, a quarter or a year, and any film can have a hoped-for week that books nothing.
- **The Friday Ledger.** The trade paper has a name and a look of its own, a column of stories close to the studio with the reason beside each, and pieces for the season, the awards and the year.
- **No posters.** Pages are laid out without them, with no empty frames.

## Where each part is

| Part of the brief | Code |
| --- | --- |
| Casting | `insight/fit.ts`, `ui/talentTools.ts` |
| Who decides | `systems/authority.ts`, `systems/advice.ts`, `insight/counsel.ts`, `studio/Delegation.tsx`, `components/Handoff.tsx` |
| Distribution | `insight/offers.ts`, `systems/distribution.ts`, `film/Offers.tsx` |
| Home, calendar | `Studio.tsx`, `components/Slate.tsx`, `insight/wall.ts`, `projects/Wall.tsx`, `setAim()` |
| Results and what films became | `insight/received.ts`, `insight/distinctions.ts`, `systems/legacy.ts`, `systems/feats.ts`, `creditRun()` in `systems/results.ts` |
| Creative readings | `systems/vision.ts`, `systems/weights.ts` |
| Library, paper | `insight/library.ts`, `library/Mine.tsx`, `insight/paper.ts`, `industry/FrontPage.tsx` |
| Guidance | `Start.tsx`, `components/About.tsx`, `tour.ts` |

## Rulings

| Ruling | Why | If wrong |
| --- | --- | --- |
| A new studio has nobody on staff, so its work starts at Manual. Work moves to Recommend when its department opens, unless the player chose something | The brief asks for Recommend where there is relevant staff | One press in Departments |
| Recommend sends one plan for a director, then one for the whole cast | Actors care who directs, and a plan for each part would be a queue of questions | Turn down the cast and hire by hand |
| A film handed over entirely may be sold to a service without a question. Films from older saves still ask | That is what Delegate says. Nobody's old film changes its rules | Set Release to Recommend |
| A reading is worth between about -1 and +1.2 points of direction or script, by how strong a mind the person has | Large enough to be a choice and too small to be the best move every time | One line in `vision.ts` |
| Standing counted during a run assumes the film will lose everything it cost | The end of a run then only adds to it, and nothing is given and taken back | None |
| There is no word for a film critics came round to | Critics here do not go back to old films, and a word without an event behind it would be made up | Needs a system of its own |
| An audience favorite is in the top 2% of films released around it | Fewer than one film in a hundred ends up with any such word | One number in `legacy.ts` |
| The name of the paper is The Friday Ledger | Weeks here begin on a Friday. It is invented and copies no real paper | One line |
| The Long Shadow palette and type were left alone | They were approved the same day | None |

## What the tests found in the game

- A film run on approvals could be approved for a start over and over and never begin, when somebody signed was busy in the first possible week. The shoot now moves to the first week everybody is free, and a proposal leaves two weeks to answer it. The same could stop a fully delegated film.
- With Recommend chosen, the next step on a film still told the player to do the team's job. It now says what the team is about to bring.
- The schedule could open on a quarter when the film in question opens later, which hid the control that moves the date. It opens on the year in that case.

## What stayed as it was

The starting world, its people and companies, difficulty, ticket prices, budgets, fees, box office, the quality curves, rights and home income, weeks of 1, 2, 4 and 8, and every contract. No facilities, company takeovers or staff simulation were added. No screen says what a film will take or why one worked.
