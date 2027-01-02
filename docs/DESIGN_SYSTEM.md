# Design system

The look is called Long Shadow. Names stand on a line and the work is below it, the way the names on a call sheet stand above the line. The scene is a midnight sky, a blue floor, and one warm lamp that throws the shadows. It is also a desk that is used for hours, so a table stays a table and the next press is always in the same place. Everything is in `src/ui/styles.css`, with tokens at the top. Nothing is loaded from the network.

## The mark

The wordmark is ABOVE THE LINE in Jost, with the O of ABOVE filled as the lamp. It stands on a line wherever there is one: on the blue desk bar in the game, and on the floor of the title page, where each letter throws a shadow away from the lamp. The letters are outlines in `components/Wordmark.tsx`, so the mark never depends on a font. The app icon is the lamp, a figure and its shadow.

Shadows belong to the title page, the share picture, the icon and the floor of an opening. They never fall across something that has to be read or pressed.

## Rules

1. **A headline on a line, not a box.** A section headline stands on a 2px blue line, and its panel hangs directly below. Panels are a surface with a hairline at the foot, no side borders and no drop shadow. Drop shadows belong to things that really float: sheets, menus and messages.
2. **One lamp.** Warm yellow fills the main action, and marks the current section on the floor. By night it is also the color of links and the current place. By day those are blue, because yellow text cannot be read on a pale page. It is never decoration.
3. **Color repeats, words carry.** Every good, bad or doubtful state says so in words, and the color agrees with it. Nothing can only be told by its color.
4. **Numbers line up.** Figures that can be compared use tabular numerals and sit on the right.
5. **No labels about labels.** No small capitals above a headline, no numbered sections, no sentence explaining what a page is for.
6. **A film is its title and its facts.** Films have no pictures. Portraits and studio marks are drawn in code from the record. No stock pictures, no generated posters, and no empty frame where one would go.
7. **Facts only.** A picture, a headline or a flourish never says more than the record does.

## Type

| Role | Face | Where |
| --- | --- | --- |
| Display and figures | Jost, 600 | Page and section headlines, lead stories, names at the top of a profile, large amounts and scores |
| Everything else | Instrument Sans | Text, tables, forms, buttons |
| The trade paper and studio marks | Gloock | The paper's name and headlines in Industry, and the lettering of some company logos |
| Studio marks | Sofia Sans Extra Condensed | The lettering of other company logos, and nowhere else |

Text is 15px, a fact that decides something 18 to 20px (`.big-fact`), secondary text 13px, and nothing that has to be read is smaller than 11.5px. All the faces ship with the game under open licenses.

## Color

Three colors make the scene and never change with the theme: `--ground` `#0a1d2e`, `--floor` `#1f6296` and `--lamp` `#ffc36b`.

| Token | Light | Dark | For |
| --- | --- | --- | --- |
| `--bg` | `#e9f0f5` | `#0a1d2e` | The page |
| `--surface` | `#f8fbfd` | `#10283c` | Panels, sheets, fields |
| `--sunken` | `#d6e2eb` | `#1b3a54` | Tracks and hover |
| `--ink`, `--ink-2`, `--ink-3` | `#0a1d2e`, `#334b5e`, `#4b6274` | `#e6f2f8`, `#b9d2e1`, `#9ab8cc` | Text, from first to last |
| `--rule`, `--line-strong`, `--line` | `#1f6296`, `#64798a`, `#c3d3de` | `#4c8fbf`, `#6e96b1`, `#25465f` | Section lines, borders of controls, hairlines |
| `--accent` | `#1b5887` | `#ffc36b` | Links, current place, focus |
| `--fill` with `--fill-ink` | `#ffc36b`, `#0a1d2e` | The same | The one filled button |
| `--good`, `--warn`, `--bad` | `#1b5e43`, `#704a00`, `#a5301c` | `#8ed6b4`, `#ffc36b`, `#ffa491` | States, each with a soft version behind it |
| `--c0` to `--c4` | See the stylesheet | Their own steps | Charts, in a fixed order that never changes with rank |

The masthead, the title page and an opening are set at night in both themes. The desk bar and the phone's dock are the floor in both themes, with tokens of their own.

Dark is chosen, not inverted. The three rating services keep looks of their own inside the same grid, because they are other companies.

## Parts

| Part | In | Notes |
| --- | --- | --- |
| Masthead and desk bar | `App.tsx` | Cash with what is committed, wordmark and studio against the sky. Five sections, the date and Next week on the floor below. Each is said once. On a phone, one dock at the thumb |
| `Section`, `.panel`, `.rows` | `components/ui.tsx` | The headline on its line, a panel, a list on it |
| `Table` | `components/ui.tsx` | Sorts from its headings, hides what a phone has no room for, scrolls inside itself |
| `.ledger` | `styles.css` | A label, a line, a figure. For accounts and terms |
| `.contract` | `film/Offers.tsx` | A contract on the desk: a line, terms, the answer at the foot |
| Desk | `DeskBoard.tsx`, `Studio.tsx` | The studio's home. Needs you now lists only what cannot wait (`insight/required.ts`), and a question opens under its own row. Films in work come next, then the last weeks with an opening as a card, offers that can be left alone, what is committed and what is coming up. Alike messages share a row. The cash is in the masthead. No stories |
| `.opened` | `components/Opening.tsx` | An opening among the week's results. One figure with its place and its days beside it, one line on how it went, chart place and scores. The sheet behind it has the rest |
| `.hirelist` | `film/Cast.tsx`, `TalentBrowser.tsx` | People for one job, whoever made the list. A row reads left to right: who, the reason, the word for the part, the fee. On a phone the reason goes under the name |
| `.part` | `film/Parts.tsx` | One stage of a film's page. Folded, it is a name and one line on what came of it, with a check once it is done. The part the film is at stands open. The address `film/<id>/<part>` opens one |
| `.rail`, `.pager` | `components/Rail.tsx` | The other films in work. A column beside the page from 1120px, one line under the title below that |
| `.casting` | `film/Cast.tsx` | Parts, people and money side by side from 1000px. Below that a list of parts and a sheet |
| `.slates` | `components/Slate.tsx` | Films in work, in one set of columns. Rows keep their places while weeks go by, and new films go at the end |
| Inbox | `components/Inbox.tsx`, `Attention.tsx` | One list, newest first. An exclamation mark with the words Action required or Important. Nothing else carries that mark |
| Week control | `components/Advance.tsx` | Next week, and a menu beside it for 2, 4 and 8 weeks and the jumps to a date or a decision |
| Result strip | `components/Recap.tsx` | What the weeks just played settled, in lines above the page. It goes when the player moves on |
| `.front`, `.paper` | `industry/FrontPage.tsx` | The Friday Ledger, in Industry only: a name between two rules, one lead story, a ruled side column, stories close to the studio with the reason beside each, a piece for the season or the awards when one is due, then the wire |
| `.films` | `library/Mine.tsx` | The studio's films as a table that sorts from its headings. On a phone the order is a list and the less used columns go. What is unknown is a dash and sorts last |
| `ModePick` | `studio/Delegation.tsx` | Manual, Recommend, Delegate. The same three words in the same order wherever somebody decides who decides |
| `ModeLine` | `components/Handoff.tsx` | Who decides, in one line with Change who decides beside it. It opens when pressed. Money that a team may spend is never folded away |
| `Shares` | `film/Ads.tsx` | Five priorities in percent that always add up to 100, as sliders with the money each one means |
| `.newswire`, `.story` | `components/NewsList.tsx` | One headline for a story, with what belongs to it under it |
| Rankings, tracked tables | `industry/Rankings.tsx`, `studio/Identity.tsx` | One table with a measure, a genre, a period and a size of company. Track this table puts your place in it on the Identity page |
| `.setup-logo` | `Start.tsx` | The mark a new studio has, and Customize. Nothing else until it is opened |
| `.said` | `film/Ratings.tsx` | What was particular about a film's reception, each line with who said it |
| `Sheet`, `Confirm` | `components/ui.tsx` | Anything that has to be answered. Escape closes it, focus stays in it and goes back where it was |
| `Tour` | `components/Tour.tsx` | The guide. A strip with room of its own under the desk bar, never over the page. Inside a sheet it takes a row above the buttons |
| `.ways` | `film/Ways.tsx` | Three cards: streaming, a distributor, your own release. The same few terms in the same order, one action each, or the reason there is none. No forecast and no favorite |
| `.wall` | `projects/Wall.tsx` | Eight weeks, a quarter or a year on one axis. Solid is committed, outlined is a plan. Under 900px it is a list by month |
| `Scene`, `Wordmark` | `components/Wordmark.tsx` | The title page with its floor and shadows, and the flat mark for the masthead |
| `OpeningSheet` | `components/Opening.tsx` | The week's figure stands on the floor under the title. The lamp is lit for a record |
| `.records`, `.feat` | `styles.css` | A first or a record, said once |

## Motion

Things that move are settling into place: a sheet rises in 240ms, a message in less. Nothing takes over the screen. A draft, reviews, a greenlight and an opening are told where the player already is: in the result strip, in the inbox and on the film's page. Sound is off until it is turned on. With `prefers-reduced-motion` everything is there from the start.

## Checks

Contrast is at least 4.5 to 1 for text in both themes. Every control can be reached from the keyboard and shows a 2px focus line. Targets are at least 24px, and 40px for the main ones. Nothing scrolls sideways at 390px. [TESTING.md](TESTING.md) says how that was checked.
