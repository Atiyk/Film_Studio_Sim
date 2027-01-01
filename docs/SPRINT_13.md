# Thirteenth sprint: from 0.13 to 0.14

This sprint starts from 0.13, commit `ae7ff94`. Results are in [BALANCE.md](BALANCE.md), what was tested in [TESTING.md](TESTING.md), save changes in [SAVES.md](SAVES.md).

## What a player notices

- **Advertising is a figure you approve.** Nothing is spent before that, zero means no paid advertising, and nobody on staff can add to it. The figure is split between five priorities in percent, and the unspent part can be moved while the film plays.
- **One stop when a film has nowhere to open.** The film comes off the calendar, time stops once, and the question holds only what could be done that day: a smaller opening, another date, a distributor, a sale to a service, or waiting. Waiting means waiting. The question comes back only when somebody new turns up.
- **Services buy in different ways.** They have their own tastes, offer different rights and terms, and remember what your films did for them. Films at home have a chart of their own, by viewers' votes, with no invented viewing figures.
- **Scripts have a size.** A script for sale shows what it asks and, apart from that, roughly what a film of it costs to make. Small studios are sent small scripts more often, and never only those. A draft can adapt a large script to a smaller film.
- **Ideas in pieces.** The title, the names and the premise can each be drawn again without touching the rest.
- **Scrap project.** A project can be given up for good from its page, with what was spent and what can be taken back on the same page. It leaves the active lists, and its costs stay in the accounts.
- **Filmmakers with a name for something.** What somebody is known for is read from their films. It makes a small difference on films of that kind, rivals see it too, and people who liked working with you bring you their next project.
- **Rankings answer more than one question.** Gross, audience score, critics, awards, steadiness and series, by genre, period and size of company. Any table can be tracked, and your own place in it is on the Identity page.
- **The Friday Ledger tells stories and not events.** What belongs to one film is one story. Sequels and recasts are rounded up. The paper follows films and genres as well as people, studios and series, and a feature on supply, a person or a studio turns up when there is something to say.
- **Less at the top.** Cash and what is committed are at the left, the studio's name is at the right, and the date is in the desk bar only. Who decides is one line that opens. The logo is behind Customize when a studio is set up.

## The five corrections

| Report | What was wrong | Now |
| --- | --- | --- |
| A $2M film showed $94K as its production budget | What had been spent so far stood under the name of the budget | The approved budget, what has been spent and, once it is finished, what it really cost each have their own line |
| A film sold to a service was dated by its first reviews | The screening stood in for the release | The sale has a date of its own. Old films get it from the record of the sale, and have no exact date where there is no record |
| No advertising was chosen and money was spent | Zero meant that the team decides | Zero is none, undecided is not zero, and every path that spends goes through one approval |
| "Create a sequel" was the main button on a film that had failed | The same button for every film | What the film needs comes first. A sequel can always be made and is a quiet second choice |
| The library showed $0 worldwide for films that never opened in theatres | One total for two ways of earning | The total says it is theatrical, is a dash when nothing has opened, and sales to services are their own figure |

## Where each part is

| Part of the brief | Code |
| --- | --- |
| Approval and priorities | `systems/approval.ts`, `systems/brief.ts`, `insight/marketing.ts`, `film/Ads.tsx`, `film/Campaign.tsx` |
| Nowhere to open | `systems/impasse.ts`, `Report.tsx` |
| Services | `systems/digital.ts`, `config/digital.ts`, `insight/athome.ts` |
| Scripts, size, adaptation | `systems/properties.ts`, `insight/scale.ts`, `config/revisions.ts`, `projects/Acquisitions.tsx` |
| Ideas | `gen/concept.ts`, `gen/synopsis.ts`, `Create.tsx`, `film/Script.tsx` |
| Hold and scrap | `scrapProject()` in `commands.ts`, `Projects.tsx` |
| Careers and filmmaker projects | `insight/identity.ts`, `systems/pitches.ts`, `atHome()` in `systems/filmmath.ts` |
| Rankings and tracking | `insight/standing.ts`, `industry/Rankings.tsx`, `studio/Identity.tsx` |
| The paper | `insight/stories.ts`, `insight/paper.ts`, `insight/frontpage.ts`, `industry/FrontPage.tsx` |
| Headers, folded controls, setup | `App.tsx`, `components/Handoff.tsx`, `Start.tsx` |

## Rulings

| Ruling | Why | If wrong |
| --- | --- | --- |
| Leaving theatres out is never the team's to decide, even on Delegate | The brief makes it the one thing that has to come back to the player | One line in `impasse.ts` |
| Advertising in an older save: a campaign already agreed to goes on to its end, and nothing beyond it is approved | Nobody should find money spent that they had not agreed to, or a running campaign cut | None |
| The size of script a studio is sent follows its films and its name, never its cash | Nobody outside can see a bank account, and a test holds that rule | One line in `properties.ts` |
| What somebody is known for is worth a few points and only on that kind of film | Enough for a real choice. Price, time and skill still decide more | One number in `filmmath.ts` |
| Viewers' votes are counted and viewing figures are not | Services do not publish them, and a figure would be made up | Needs a system of its own |
| Studio positions can be tracked and are not goals | The brief leaves an objectives system out | None |
| The starting world did not change | Everybody starts in the same place, and no history was added | `npm run world` |

## What the tests found in the game

- Some newcomers, and a campaign whose good and bad news came out even, were saved with a zero that had a minus sign. A save does not keep it, so a loaded game was not exactly the game that was saved. The random checks look for it now.
- Which scripts were sent to a studio read its cash. That moved which actors were attached to them, and so what rivals could hire.
- A team casting a film that hardly anybody wants asked the same strongest names every week, and then blamed the budget. It now goes further down the list, and says that hardly anybody wants the script when that is the reason.
- A rich studio with no films was told a script was larger than the films it usually makes.

## What stayed as it was

The starting world, difficulty, ticket prices, production costs, fees, box office, the quality curves, series appetite, screens and the three ways of deciding. No facilities, takeovers, rival accounts or staff simulation. Market screens speak in words, and no screen says why a film did what it did. The role-by-role automation, objectives, creative-control contracts, viewing simulator, fixed potential and navigation overhaul that the brief leaves out were not added.

## How the design guide was used

- **One thing to do first.** The film page, the slate and the guide now name the same main button. What can wait is quieter and below it.
- **The cost of a choice is next to it.** The advertising figure is the first thing on the release page, a script shows its price and the size of film it makes, and scrapping a project shows what is lost before it asks.
- **Less repeated.** One place for the date, one for the cash, one line for who decides. The logo is an option and not a step.
- **Words that say what is counted.** Theatrical gross, viewers' votes, approved and spent are named as such, and a dash means that there is nothing to count.
- **No decoration added.** No pictures, badges, gradients or new motion. Color never carries a meaning alone.
- **Small phones.** Every page fits 320 pixels, and controls keep their size.

## Limits

- The studio page and the industry rules were checked with programs playing, and not with people.
- Films of $5M to $15M did a little worse in automated careers than before. It is within chance and matched films do not show it, but the sample is small.
- Advertising is approved once per film. A studio cannot set one yearly figure.
- An old save sold to a service before this version may have no exact date for the sale. It says so and does not guess.
