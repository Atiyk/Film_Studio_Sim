# Design system

The game looks like the trade paper its own industry would read: warm newsprint, charcoal ink, ruled columns, one wine-red spot color. It is also a desk that is used for hours, so a table stays a table and the next press is always in the same place. Everything is in `src/ui/styles.css`, with tokens at the top. Nothing is loaded from the network.

## Rules

1. **A rule and a headline, not a box.** A section opens with a 2px rule and a serif headline. Panels are pages: a surface with a line above and below, no side borders, no rounded corners, no shadow. Shadows belong to things that really float: sheets, menus and messages.
2. **One spot color.** Wine red marks the main action, the current place and links. It is never decoration.
3. **Color repeats, words carry.** Every good, bad or doubtful state says so in words, and the color agrees with it. Nothing can only be told by its color.
4. **Numbers line up.** Figures that can be compared use tabular numerals and sit on the right.
5. **No labels about labels.** No small capitals above a headline, no numbered sections, no sentence explaining what a page is for.
6. **Pictures belong to films and people.** Posters, portraits and studio marks are drawn in code from the record. No stock pictures, and no poster where a line of text does the job.
7. **Facts only.** A picture, a headline or a flourish never says more than the record does.

## Type

| Role | Face | Where |
| --- | --- | --- |
| Display | Gloock | The masthead, page and section headlines, lead stories, the name at the top of a profile |
| Figures | Sofia Sans Extra Condensed | Large amounts, scores, chart places, tags |
| Everything else | Sofia Sans | Text, tables, forms, buttons |

Text is 15px, a fact that decides something 18 to 20px (`.big-fact`), secondary text 13px, and nothing that has to be read is smaller than 11.5px. All three faces ship with the game under open licenses.

## Color

| Token | Light | Dark | For |
| --- | --- | --- | --- |
| `--bg` | `#eee9de` | `#171614` | The page |
| `--surface` | `#f8f5ee` | `#1f1d1b` | Panels, sheets, fields |
| `--sunken` | `#e2dccf` | `#2b2825` | Tracks and hover |
| `--ink`, `--ink-2`, `--ink-3` | `#1f1c1a`, `#4e4841`, `#655d53` | `#f2ece1`, `#c3bbb0`, `#a39b90` | Text, from first to last |
| `--rule`, `--line-strong`, `--line` | `#1f1c1a`, `#7f776a`, `#d2cab9` | `#d9d1c5`, `#8a8279`, `#3a3632` | Section rules, borders of controls, hairlines |
| `--accent` | `#74223a` | `#eaa0ae` | Links, current place, focus |
| `--fill` | `#74223a` | `#8e2f49` | The one filled button |
| `--good`, `--warn`, `--bad` | `#23593f`, `#75490a`, `#a33016` | `#8cc9a5`, `#e3b567`, `#ff8f73` | States, each with a soft version behind it |
| `--c0` to `--c7` | See the stylesheet | Their own steps | Charts, in a fixed order that never changes with rank |

Dark is chosen, not inverted. The three rating services keep looks of their own inside the same grid, because they are other companies.

## Parts

| Part | In | Notes |
| --- | --- | --- |
| Masthead and desk bar | `App.tsx` | Date, title and studio above, five sections and Next week below. On a phone, one dock at the thumb |
| `Section`, `.panel`, `.rows` | `components/ui.tsx` | The ruled section, a page, a list on it |
| `Table` | `components/ui.tsx` | Sorts from its headings, hides what a phone has no room for, scrolls inside itself |
| `.ledger` | `styles.css` | A label, a line, a figure. For accounts and terms |
| `.contract` | `film/Offers.tsx` | A contract on the desk: two rules, terms, the answer at the foot |
| Desk | `Studio.tsx` | The studio's home: what needs an answer, every film in work with its stage and next step, this week's results, the cash and what is committed. No stories |
| Inbox | `components/Inbox.tsx`, `Attention.tsx` | One list, newest first. An exclamation mark with the words Action required or Important. Nothing else carries that mark |
| Week control | `components/Advance.tsx` | Next week, and a menu beside it for 2, 4 and 8 weeks and the jumps to a date or a decision |
| Result strip | `components/Recap.tsx` | What the weeks just played settled, in lines above the page. It goes when the player moves on |
| `.front` | `industry/FrontPage.tsx` | A front page, in Industry only: one lead story, a ruled side column, three more stories, then the wire |
| `Sheet`, `Confirm` | `components/ui.tsx` | Anything that has to be answered. Escape closes it, focus stays in it and goes back where it was |
| `Tour` | `components/Tour.tsx` | The guide. A strip with room of its own under the desk bar, never over the page. Inside a sheet it takes a row above the buttons |
| `.ways` | `film/Ways.tsx` | Three cards: streaming, a distributor, your own release. The same few terms in the same order, one action each, or the reason there is none. No forecast and no favorite |
| `.wall` | `projects/Wall.tsx` | A year on one axis. Solid is committed, outlined is a plan. Under 900px it is a list by month |
| `Halftone` | `components/Halftone.tsx` | Dots behind an opening's figure on the film's page. The only texture in the game |
| `.records`, `.feat` | `styles.css` | A first or a record, said once |

## Motion

Things that move are settling into place: a sheet rises in 240ms, a message in less. Nothing takes over the screen. A draft, reviews, a greenlight and an opening are told where the player already is: in the result strip, in the inbox and on the film's page. Sound is off until it is turned on. With `prefers-reduced-motion` everything is there from the start.

## Checks

Contrast is at least 4.5 to 1 for text in both themes. Every control can be reached from the keyboard and shows a 2px focus line. Targets are at least 24px, and 40px for the main ones. Nothing scrolls sideways at 390px. [TESTING.md](TESTING.md) says how that was checked.
