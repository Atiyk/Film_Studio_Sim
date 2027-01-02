# The layout: from 0.14 to 0.15

This change starts from 0.14, commit `e3c6c6d`. It moves screens around and changes nothing that the game works out, apart from when one reminder appears. No save changes.

## What a player notices

- **The desk is the home page.** What waits is a list on the left. The one picked is read and answered on the right, and the next one takes its place. On a phone the list is the page and a question opens over it, as before.
- **Messages that are alike take one row.** Four films up for awards are one row with four sets of answers. Scripts on offer and agreements that are ending work the same way. A question that time waits for always has its own row.
- **A film is one page.** The tabs are gone. Script, Cast, Budget, Release, Ratings, Box office and Profit and loss stand in the order they happen. What is done folds to one line that says what came of it, and the part the film is at is open.
- **The other films are beside it.** From 1,120 pixels up they stand in a column on the left, and each opens on the part being read now when it has one. On a narrower window there is a line with the film before and the one after, and on a touch screen a swipe across the title does the same.
- **Casting is one table.** Parts on the left, people for the part picked in the middle, money on the right. Talks still open on their own, and signing somebody moves on to the next open part. A phone keeps the list and the sheet.
- **Fewer pages that said the same thing.** See below.

## Pages that were joined

| Gone | Now |
| --- | --- |
| Talent, Relationships | Studio, Relationships, which now lists people, regular teams and companies |
| Library, Awards and Industry, Awards race | Industry, Awards, with The race and Ceremonies |
| Projects, Releases | Projects, Active, which already listed the same films. By stage groups them the same way |
| Options you hold, listed twice | Projects, Incoming |
| People on the Overview of a film still being made | Its Cast part |

Old addresses still lead to the page that took over. They are listed in `MOVED` in `src/ui/router.ts`.

## Corrections

| Report | Now |
| --- | --- |
| The desk left the year off dates, so a date 17 months away read as next June | Every date that is not in the current year says its year |
| An agreement with more than a year to run was marked Important | It is marked in its last year |
| "Committed" was $1.4M at the top and $27.5M on the Cash page | The top says committed to films. The Cash page says Going out over the next twelve months, and shows the committed figure as a line inside it |

## Where each part is

| Part | Code |
| --- | --- |
| The desk and its rows | `components/DeskBoard.tsx`, `deskRows.ts`, `Studio.tsx` |
| A film's parts, what is open and the one line each | `film/Parts.tsx`, `Film.tsx` |
| The other films | `components/Rail.tsx` |
| Casting table | `film/Cast.tsx` |
| Widths that change the layout | `wide.ts` |
