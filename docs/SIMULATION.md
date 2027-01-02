# Simulation

The model is in `src/engine`. Every constant named here is in `src/engine/config`. Figures for screens, prices and populations are design assumptions, not claims about the real industry.

## Structure

`GameState` is one JSON object. Two things change it: a command from `commands.ts`, and `advanceWeek` in `tick.ts`. Nine named random streams (`world`, `talent`, `negotiation`, `production`, `reception`, `market`, `ai`, `offers`, `names`) are stored in the state. The same seed and the same actions give the same game, including across a save and reload.

A new game loads one authored starting world from `src/engine/data/world.json`: the same 21 studios, their people and the films they have in progress for everyone, in Year 1, Week 1, with no earlier releases. The game's seed decides what happens from there. `npm run world` rebuilds the file from `gen/canon.ts`, and `npm run world -- --compare 6` first shows how close the opening year lands to the described market shares for different starts.

Screens read the world through `src/engine/insight`. Those functions never change the state or draw a random number.

## One week

1. Expired questions take their stated default.
2. Market demand moves. Rivals act in random order, then your delegated staff.
3. World events, then every production advances. Finished films are screened for critics, and distributors bid.
4. Campaigns spend. Films whose date has come open.
5. Circuits allocate screens, tickets are sold day by day, money is settled, and runs are reviewed.
6. Library income, franchises, properties, payroll, loan payments, awards and year end, when the yearbook is written.

## Quality

Five craft components: script, direction, cast, production and post, weighted 30/25/25/12/8 with adjustments by genre. Each comes from the people involved, how well they fit, money against need, and noise. Need is worked out from genre, theme, scope, characters and format, so $100M helps a space adventure and is wasted on a two-hander. Past the need, more money does steadily less. Fame does not enter craft at all. Complexity helps when the team can handle it and hurts when it cannot.

Craft and crowd appeal are separate results. **Creative direction** moves a few points. For a crowd costs critics and gains audiences. Artistic does the reverse, and only pays with a good director. Built on characters depends on the cast, spectacle on the money being there, and the filmmaker's own on their skill, with a wider spread. Balanced changes nothing and risks nothing. No direction is best for every film.

**Test screenings** happen in the edit, once, for a small fee. A few hundred people say what works, with some error. A recut can mend pace, a reshoot can mend story or performances, and changing what already worked is a coin toss. **Disagreements** between people on a film come up on about one in ten, at most once each. Whoever knows the work better is more often right.

**What a part asks** (`systems/demands.ts`). Each part weighs acting, charisma, versatility and experience of the genre differently, by archetype, tone, genre and its strongest tie. `suited()` reads somebody's four strengths against it. A story also gains or loses a little in the script by whether its people carry what it is about (`carried()`): a romance without two people it is between, or a chase with nobody on the other side, costs up to four points, less with a fine writer. No mixture of genre and theme is judged.

**What poor work costs.** Below about 50, a badly cast part and a director out of their depth cost more than in proportion. `BAL.consequence` scales these, and the other harm a film can do itself, by difficulty. It multiplies shortfalls only, and the same way for rivals.

Critics respond to craft, originality and tone. Audiences respond to crowd appeal, how honest the campaign was, series fatigue and recasting. Both grade against a slowly moving average of recent films, so an improving industry does not end with every film acclaimed.

## Demand

For each region and each of eight audience segments:

```
heat     = genre x theme x pairing x trend x recent oversupply
ceiling  = people x taste x going out x heat x travel x appeal to the segment
room     = 1 + the smaller of (a share of the ceiling, seats still wanted / ceiling)
pool     = ceiling x room x awareness x interest
demand   = pool x weekly pull x season x access to screens x noise
served   = demand / (1 + competing demand for the same segment / occasions available)
tickets  = served, by day, up to 250 per screen
```

### A film from idea to receipts

Each step happens in one place, so nothing is multiplied in twice.

1. **Who might come.** Genre, theme, region and the kinds of moviegoer a story suits: `audienceCeiling()`. A draft written broader or closer to its core changes this and nothing else.
2. **Whether they are waiting.** `roomFor()` counts tickets sold to films like it lately against what such an audience usually wants. This is the only place a shortage counts.
3. **Who has heard.** Awareness: campaign, series, stars.
4. **Who of those wants to go.** Interest: `knownPull()`, with everything that can be known in advance.
5. **Who gets in.** Days, seats and every other film in the same week.
6. **What they make of it, and whom they tell.** `systems/response.ts`, week by week.
7. **Whether circuits keep it.** Extensions, new screens, territories that open later.
8. **Who is paid.** `settle()`, once per ticket.

### Where the starting numbers come from

The audience a game starts with is worked out in `config/calibration.ts` from published yearly totals, retrieved in December 2026. It is a start and nothing more. No code that runs during a career reads those figures, and a test checks that. Two seeds are visibly different after two years.

**What was read.** Years 2023, 2024, 2025 and 2026 up to week 51, weighted 20, 25, 27 and 28%.

- The Numbers, domestic gross, tickets and films by genre: [market](https://www.the-numbers.com/market/), [2023](https://www.the-numbers.com/market/2023/summary), [2024](https://www.the-numbers.com/market/2024/summary), [2025](https://www.the-numbers.com/market/2025/genres), [2026](https://www.the-numbers.com/market/2026/summary), [genres of 2023](https://www.the-numbers.com/market/2023/genres), documentaries of [2023](https://www.the-numbers.com/market/2023/genre/Documentary) and [2024](https://www.the-numbers.com/market/2024/genre/Documentary).
- Worldwide films past $100M to $2B: The Numbers, films released in [2024](https://www.the-numbers.com/movie/records/worldwide/2024), [2025](https://www.the-numbers.com/box-office-records/worldwide/all-movies/cumulative/released-in-2025) and [2026](https://www.the-numbers.com/box-office-records/worldwide/all-movies/cumulative/released-in-2026), and Box Office Mojo for [2023](https://www.boxofficemojo.com/year/world/2023/).
- Wikipedia, for checking the largest films: [2020s in film](https://en.wikipedia.org/wiki/2020s_in_film), [2026 in film](https://en.wikipedia.org/wiki/2026_in_film), [highest-grossing documentaries](https://en.wikipedia.org/wiki/List_of_highest-grossing_documentary_films).

| | 2023 | 2024 | 2025 | 2026 |
| --- | --- | --- | --- | --- |
| Tickets, North America | 819M | 761M | 729M | 868M |
| Gross | $8.96B | $8.61B | $8.72B | $10.38B |
| Documentaries: films, share of gross | 86, 0.3% | 80, 0.4% | 82, 0.7% | 87, 1.5% |

**What was assumed.** Published lists have genres this game does not, such as Adventure, Concert and Western. How each is divided is written out in `CROSSWALK` and is a judgment. So is splitting a genre's audience into how many people like it (`interest`) and how ready they are to leave home for it (`goes`). Documentaries are liked by many and seen in theatres by few: that is `goes` at 0.66, and the reason they are a home genre and not a gold mine. Every regional lean, theme and pairing is judgment too.

**What was missing.** The 2024 to 2026 tables printed no figure for some small genres, and those are left empty. Budgets, net results and what services pay are not published in a usable form. They are design choices.

### How it moves

- **Long drift.** Each genre and theme has a target that wanders over years, inside fixed limits. What counts as normal follows it slowly, by about a tenth of the gap a year, so a kind of film that has grown for ten years is not pulled back to where it began.
- **Fatigue.** Demand sinks when more tickets are sold to a genre than it normally sells, and recovers with rest. It is counted in tickets, not in films.
- **Pairings.** A recent run of the same genre and theme thins the audience for the next one. A hit warms it for a few months.
- **Seasons.** Eight windows, such as horror in October, are worth 6 to 15% to matching genres and themes, on top of how many people go out that week.

### Rules that follow

- **Competition** happens in one place, the shared occasions. Films wanted by the same segments, or sharing a genre or theme, count more against each other. Nothing is penalised twice.
- **Room.** A kind of film people have not been given lately has more people wanting it. The gap is a number of tickets. Twenty small films nobody saw leave as many people waiting as none at all. A film can add only a share of its own audience this way, and never more people than are waiting, so a rare kind of film with a small following stays small however rare it is.
- **Word of mouth** refills the pool from people who saw it. It is strongest for well-liked films few had heard of, which is where sleepers come from.
- **Sameness.** People who have just had a film like this want the next one less. It counts how alike the films are (genre, theme, tone, size), who made them, how good they were and how long ago, so a specialist who varies the work keeps its followers and a studio that copies itself does not. One more is easily forgiven, a third and fourth are not. It levels off, because some people always want another.
- **Awareness** follows a diminishing curve. **Interest** mostly comes from the film, its cast, its reviews, what it looks like against what the story needs, and whether the pitch fits. Genres sold on spectacle gain from money on screen. Others do not.
- **A big film that is good becomes an event.** From about $30M on screen, craft counts for more: interest, word of mouth and how long a run holds all rise with it, and most of a bad roll of luck is forgiven. A big film with weak craft gets the same effect in reverse. Money sets the scale and only quality decides the direction. The rule is the same for rivals.
- **A sale is an event only when a crowd is.** A film that draws a large part of everybody who goes out that week, and holds most of that week's attention, brings out people who were staying at home. Merely large films run into their own size. Two giants in one week share the effect, and a big budget with an ordinary crowd has none of it.
- **Two things to compete for.** Screens are handed out in `systems/exhibition.ts`, and a giant takes them from everyone. People are shared in `systems/boxoffice.ts`, where films with nothing in common hardly touch each other and films for the same crowd do. Neither is charged twice.
- **Being known costs less for an ordinary story.** Telling everybody a mid-size film is for takes 0.72 of the usual price, a small one 0.8 and an epic 1.06, because fewer people need to hear.
- **Money past what the story needs** always shows a little more, and each dollar less than the one before. There is no line where it stops (`onScreen()`).

## What the public makes of it

Three things decide a gross, and the code keeps them apart.

| | What it is | Where |
| --- | --- | --- |
| Potential | What could be known on paper: concept, people, money on screen, audience left waiting, franchise, studio, campaign, date, distribution | `knownPull()`, `audienceCeiling()` |
| Execution | How good the finished film is | `assembleCraft()` |
| Response | What audiences do, which nobody controls | `systems/response.ts` |

**One place turns a score into behavior.** `satisfaction()` maps the audience score to a number from -1 to 1. It is steepest between a fair film and a good one and flattens at both ends, so a tenth of a point never crosses a cliff and a 9.4 is not worth many times an 8.5. How long people stay interested, how much they talk, how circuits expect a film to hold and what late buyers will pay all read that one number, so a score is not counted twice.

**Who came decides the score.** Eight kinds of moviegoer see each film, and each likes it as much as it suits them. The audience score is the average of the people who bought tickets, so a film loved by its own crowd and sold to everybody ends lower than one that found the right people. `systems/audience.ts` counts each ticket once, in one group. The same kind of person is never counted a second time for liking two things about a film. Liking a film, wanting to see it and paying for it are three separate numbers: a film can be adored and small, or huge and quickly forgotten. How far the love for a film can travel depends on how many people it has something for.

There is no roll on the final gross. Response has four parts, each with a cause:

1. **Whether the idea caught on** while the film was being sold. Sound work takes most of the damage off a bad draw and nothing off a good one.
2. **Who turned up on the night.** Tracking is surest about series and films everyone has heard of.
3. **How much people carry out with them.** A performance to imitate, an idea they have not seen, a film they had been waiting for. It counts only if they liked it.
4. **What happens week by week.** Full rooms and good holds make talk grow, faster the more there is, until everyone it could reach has been reached. Disappointment does the reverse, and is quickest when a great many people saw the film at once. Success in one region is heard about in the others once most people there know the film. A small film loved by a few is not news abroad.

Talk changes how many people know, how long they stay interested, and how soon circuits add or take screens. Everything still passes through the same awareness, seats and tickets, so a phenomenon needs somewhere to play. `openness()` gives an original film more room to go either way than the fifth chapter of something, and a small film more than an epic, because hardly anybody has heard of it when it opens. People are also keener to pass on something small that they found for themselves.

**Campaign momentum.** Fresh news builds talk before opening, an honest message carries further than a false one, the same pitch wears out after two months or so, and silence loses most of it in weeks.

**Cultural moments.** Fewer than one film in ten gets one: a performance everyone quotes, a craze, a country that takes it to heart, a sleeper, or a subject in the air. The film has to be playing and has to have earned it. The roll belongs to the film and its week of release, so moving the date, spending again or loading a save cannot buy another. It tells people who had not heard, so it can only fill the room that is left.

**Awards.** A nomination or win brings people to a film that is still playing, by the prestige of the show.

## Screens

Seventeen circuits share 50,000 domestic and 100,000 international screens. The number in an accepted offer is reserved exactly and is what the film opens on. Circuits never promise their last 10% to films that have yet to open, so a film people like can stay when a crowded week arrives. When a run comes up for renewal the fullest rooms go first, and only a minimum is promised, so one film cannot shut out another. Bookings are a little generous, because a queue sent home does not come back. After opening week, contracted minimums come first. What is left goes to films by last week's sales per screen, taste and relationship, with a 42% cap on one film's share of a circuit. Growth and shrinkage are limited week to week. A film whose seats are full can grow much faster, and faster still if audiences rate it highly. Screens nobody asked for go to films that are playing, up to 2.2 times what each strictly needs, which is a convenience for audiences and not extra demand.

**New screens.** Every four years each region compares tickets sold per screen with what circuits are content with. If it was fuller, it builds a quarter of the difference, at most 4.5% at a time and 30% in all. News says so.

**Forecasts learn.** Rivals, distributors, circuits and the player's team all use one forecast. Each opening moves it slightly toward what really happened, inside fixed limits. It allows for the competition an ordinary week brings.

**Offers from distributors.** A company bids on what it expects to earn, on its taste, and on what it has really done with films of that kind (`systems/houses.ts`). Only finished runs count, for ten years, and each one once. Companies after the same territories know about each other and open closer to their own limit (`compete()`). Nobody goes past it, so what competition wins is no longer there to be bargained for. A company knows its own trade better (`systems/specialty.ts`). `clout()` is what its word is worth to theatres for this film: a major is strongest for a wide opening and loses some of that on a small or slow one, a specialist gains on its own genre, on films critics love and with a record in the genre, and a company abroad gains in its own part of the world. It moves screens, the share of a ticket and how long a film is kept, through the bargaining that was there already. `partnerEdge()` is what it gets out of a marketing dollar. A specialist also looks at smaller films of its own kind than it would of any other.

### Four ways to open

| | Theatres | Advertising | Then |
| --- | --- | --- | --- |
| Wide | As many as will take it | Bought everywhere | Falls each week, slower when people like it |
| Limited | Up to 1.2% of a region's screens for a small film, 2.7% for a middle-sized one, 4.5% for an epic | Bought only where it plays. A small film pays a tenth of the usual price, a middle-sized one a fifth, an epic a third | Holds longer, with a low ceiling |
| Platform | A handful | As limited, with 60% held back | After two weeks of real tickets, circuits say how many more theatres they would book. Going wider costs what the offer says, on top of the money kept back. If rooms are not full it stays small, and what was not spent is saved |
| Event | Up to 3.5% for a small film, 7% and 10% for larger ones | As limited | Two weeks and no more, unless the rooms are still full. People who would have put it off come now. That is worth a lot for a concert, a dance or a big match and nearly nothing for a film that is not an occasion |

A studio releasing a film itself can hold any territory back by up to twelve weeks. What people there already knew fades a little, and they have heard how the film did elsewhere. A success arrives as one, and so does a film everybody has been warned about.

### Campaigns

Six moments shape a campaign: announcement, first trailer, main campaign, final push, spending after opening, and an awards campaign. Each happens once, at a price shown before you choose. Rivals and distributors use the same moments at the same prices. A distributor that holds every territory pays for them out of the marketing it promised.

**How the money is divided** decides who is met and what they are told. Each channel reaches some kinds of moviegoer more than others, and `metBy()` turns that into who is likely to be in the seats, without changing how many could come. `says()` is how much a channel can say for this film: reviews settle it for people who read them, television makes something feel big if it is for a great many people. Money kept until people have seen the film is worth what they thought of it. The audience score is that of the people who came, so a film sold to the wrong crowd is judged by the wrong crowd. A promise the film does not keep costs points of reaction and word of mouth.

A brief gives the team a budget and an objective. They set channels, regions, message and how much to hold back with the same tools the player has, and answer campaign events themselves.

## Money

```
gross         -> circuit share (about 50% domestic, 60% international)
receipts      -> distributor fee, then marketing repaid, then you (never less than the guarantee)
your receipts -> investors' share, then your ledger
```

Payments are cumulative against what the contract entitles you to, so a dollar cannot be paid twice. Home income follows the box office, less than one for one, plus an amount that depends on how many people have heard of the title and on its reviews. A film nobody saw earns close to nothing. Marketing a distributor could not recover from theatres comes out first. It is paid over five years. After that, only films people still like are licensed again each year. Awards and a new franchise film lift it.

**Budgets.** A film's approved total is split to the dollar. Commitments that do not fit are refused. Trouble on set is paid from the reserve, then by cutting the film, which lowers its quality. Only the player can raise the total.

**Advances.** A distributor's guarantee is capped at 1.1 times the production cost plus $300,000, so a guarantee can never be a profit machine.

**Part of the campaign.** Some distributors would rather carry up to half of a campaign themselves than pay an advance. They ask a larger fee for it. If the film fails, that part is their loss and nobody owes it to them.

**A record that pays.** `standingOf()` reads a studio's last films for one thing: did they pay? A proven record opens more doors, lowers the fee and raises the advance. Prizes and fame do not count toward it, and it changes nothing about how many tickets the next film sells.

**Loans.** A bank lends against reputation and part of the income the library still has to deliver, less what is already owed. A loan is repaid weekly over three years. Money borrowed or put in by investors is never counted as income.

**Profit shares.** People take a lower fee for up to 10% of the studio's profit on the film, 30% in all. It is paid only once the film has covered its costs.

**Departments.** There is no overhead. Six optional departments cost money each week from the day they open.

| Yearly cost, $M | Basic | Established | Advanced | Elite | World-class |
| --- | --- | --- | --- | --- | --- |
| Production | 0.5 | 1.5 | 4.5 | 13.5 | 40.5 |
| Marketing | 0.5 | 1.5 | 4.5 | 13.5 | 40.5 |
| Development | 0.3 | 0.9 | 2.7 | 8.1 | 24.3 |
| Distribution | 1 | 3 | 9 | 27 | 81 |
| International | 0.4 | 1.2 | 3.6 | 10.8 | 32.4 |
| Casting | 0.15 | 0.45 | 1.35 | 4 | 12 |
| Weeks to set up | 4 | 8 | 16 | 26 | 40 |

Setting up a level costs half of what it adds to the yearly cost. Shrinking takes effect at once and costs eight weeks of the pay saved. Canceling a change that has not opened returns part of the fee. Distribution at Advanced and above runs the studio's own releasing team. What each level does is in `config/departments.ts`.

**Late territories.** A film that fills its rooms, or takes far more than anyone expected, draws bids for regions it has not opened in. The chance grows with how well it is doing and how much people like it. There are at most three rounds, between the second and fourteenth week, and the company that knows the region bids first. A sold right is never on the table twice.

**Distributors remember.** Before bidding, a company reads its own contracts with the studio: how many films, of what kind, and what was left after it paid for the campaign. A good record makes it easier to get through the door, better at judging the next film and a little better on terms. Old results fade. Specialists also reach the audience of a small film more cheaply than a large company does. None of this multiplies a gross. Companies that live on reviews count admired films by this studio as they count profitable ones (`systems/access.ts`).

**Digital services.** Four companies want different films and judge them differently. Each has a number of places and an amount of money for the calendar year (`Services`), shared by everybody who sells to it. One that has spent its year buys nothing until January, and one ahead of its plan pays less. Services that value a good film nearly alike bid each other up by 14% for each serious rival, two at most. An ordinary film starts no contest, and a film nobody would watch has no buyer at all. Rivals keep apart the films they plan for a service, those they sell to save something, and those nobody wants, which stay unreleased. Before theatres, one can buy the film outright. After a run, one can buy a first window of two or three years. That price replaces part of what the library would have paid, so nothing is sold twice.

**Franchises.** Returning people ask for their market price, a premium for how much the franchise needs them, and part of what the studio itself made last time, never more than 2.5 times their market price. A multi-picture deal fixes the price before the first hit, and no later success reopens it. It can name a series and the part, run for one to four films over three to six years, and is called in from the Cast page when the next chapter needs them.

**Series.** A direct chapter inherits all of the name, a side story what its own lead has earned, a new start part of the memory. Each release spends appetite, which comes back by about half in a year and a half. Bringing loved characters back with the same faces helps, and recasting or leaving them out costs more than that. Attachment comes from how a part was played, not from how famous the actor is. Recasting is judged by how much of the series that part carried, so a supporting role costs little and a loved lead a lot. A run of films people liked builds loyalty that makes the next opening surer. A series people had given up on is forgiven when a chapter is clearly better than the last. Repetition wears one out as well: from the fourth chapter with the same people at the center inside ten years, each adds to the fatigue even if it was liked, less when it is really a different film, and time or a new generation undoes it. The other way, a run of loved chapters with an audience that is waiting makes a chapter of full size an event for people who seldom go out (`eventful()`).

**Between approval and opening.** Interest in a series moves every quarter with what people think of that kind of story, with other series they are offered, and with moods nobody can plan for. A studio commits its money on one day and meets the audience on another. The film page says so when a series has cooled since approval. Another chapter also has to be wanted again: being well made spares a first sequel most of a cold reception, a second less, and a fourth nothing (`familiar()`). A new start and, in part, a side story are ways out. People who loved a long run expect the next one to look up to 22% bigger. Nobody has to pay for that. A cheaper chapter looks cheaper than they hoped.

## Characters and series

A character is known apart from the actor (`systems/series.ts`). How well a part was played, how much people liked the film and how many saw it decide how popular the character becomes. The actor's fame has no part in it, so a small role can become a favorite.

Every actor who has played a part is remembered with how people took to them. Recasting costs what the audience had invested in the last one, and a better performance can win it back. A new generation hands the story to new leads with some familiar faces. It is fresh because the people are, not because of what it is called: the same cast under that name gains nothing.

A crossover needs two series the studio owns and a real part for someone from each. People who follow both are counted once. Two that belong together gain, two that clash lose, and the film appears in both histories as one film.

## Records and the year

`systems/records.ts` keeps who held each record and when it passed on. Scores count only once a run is over and enough people have judged it. `systems/yearbook.ts` writes one page about the studio on the last night of each year, from the films, awards and box office of that year. What the ten biggest films had taken by then is written down with it, so later tickets never change an old book. `keepView()` stores what research said that night, word for word, and nothing changes it later.

## Scripts

**Revisions** (`config/revisions.ts`) ask for one thing: a polish, a tighter story, another tone, something smaller or bigger, broader or closer to its core. Each gives something and takes something, costs weeks and money, and is worth less each time. The result is drawn once, when the draft is handed in. Putting a project on hold and taking it up again changes nothing in it.

**Other studios** read the same scripts (`systems/bidding.ts`). One that wants the genre, has room in its year and can pay makes a real offer. The player has three weeks to beat it by 5%. If not, that studio pays and makes the film.

**Attached people** (`systems/attached.ts`) are interested, conditional or signed. Interest and conditions make a person easier to hire and promise nothing. Only a signed contract comes with the script, at its own price, and only if the person is free.

## Rivals

**A year is planned.** In January each company sets how many films to begin and how much to commit (`season()` in `systems/slate.ts`). For each opening it sketches several ideas and judges them by what such a film usually returns in the market as it stands, with error, less a charge for how much of its money would ride on it. It knows nothing of plans that have not been announced, and nothing of how a film will turn out.

Rivals pick projects from their taste, budget and reading of the market, develop and shoot them, hire through the same calendar, book the same screens and pay from their own cash. Companies without distribution sell finished films to those that have it, within each distributor's yearly capacity. A film counts once toward domestic share, for the company that released it. The same chart can count films by who made them instead.

**Identity.** After three releases a company is known for what it actually makes, in one or two of ten or so descriptions. It is settled at year end, helps a little with that audience, and fades after a year without a film. Trust carries to films near the ones people enjoyed: the same genre with a new subject, or the same subject told another way (`trustIn()`). Only the nearest counts, so being known for five things is worth no more on one film than being known for that one. Trying something new costs nothing.

`config/studios.ts` gives each company a plan, a budget range, a yearly slate and an expected share. The share is shown before anybody has opened a film. Nothing reads it to steer a result.

A company judges itself by its films and not by all its income, because income from an old library would hide a bad slate. Rivals also go back to their own hits: a popular franchise with rested fans is usually their next big film. They let a tired one wait. They try kinds of film nobody is making when it suits their taste, lean toward what has worked for them, and spend more or less on campaigns as results come in. When one of the player's people breaks out, rivals notice and offer them work. A company that runs out of money is refinanced, on terms that hurt.

**What it keeps.** Each quarter a company sets aside half a year of staff, half of what it still owes on films it has begun and on selling them, about half a year of new films, what it has promised people, and room to grow. Three quarters of anything beyond that goes to its owners (`distribute()`). The player's money is never touched.

**Following a hit.** A film that takes many times what such films cost is noticed by everybody (`systems/follow.ts`). From two months to two years afterward other companies want one like it, each in its own way: some chase, some avoid the crowd. They see gross and an outside guess at the cost, never what the owner kept. They still need most of a year to have a film ready, so a gap closes slowly.

**Growing and shrinking.** At each year end a company compares the return on three years of films with an ordinary one, and blends the answer with what it thought last year. Long success brings more and bigger films, up to 25% more and 35% bigger than its usual size. Long failure brings fewer and cheaper ones, down to 60% of the slate and half the budget. Its usual size moves too: 7% of the distance each year on the way up and 9% on the way down. A producer whose films keep paying can become a large company, and a major can become a smaller one. Nothing pulls either of them back to where it was founded, and nothing pushes them. Refinancing costs standing with audiences and talent, and each time buys less. The public sees the direction in words, never the money.

**Confidence.** A company whose own films have paid for several years is surer of itself (`confidence()`). It sketches one more idea before it picks, puts a little more of its own money behind one film, and reaches further for the right person. A company with no record, or a poor one, has none. Nobody gains any because the player is doing well.

**What rivals know about the player.** What anybody can read in the charts. `visible()` is the share of ticket sales the player's films took over the last year and a half. A studio everybody can see finds that a rival turns up in its talks with people more often. Nothing reads the player's cash, and a test checks that.

**What kind of company** a rival is (`systems/playbook.ts`) is read from its own figures, and nothing about it is stored: series and event films, something for everybody, prestige, a genre house, a climber, or a company that works for its own part of the world. It leans on choices that were weighed anyway, such as gaps in the market, casting, series, season and how readily it reaches for a larger film after good results. It gives no money and no skill. The studio's page says it in one line.

**Difficulty** changes the player's starting money, how rivals compete (`BAL.rivalry`) and what poor work costs (`BAL.consequence`). Rivals come for somebody the player is talking to more or less often, are emboldened more or less by success, hold a date more or less firmly, read the calendar better or worse, compare more ideas, rewrite longer and judge people better. It never touches audiences, prices, chances, people, sound work or the world a game starts from.

| | Easy | Normal | Hard |
| --- | --- | --- | --- |
| Come for somebody the player is talking to | 0.30 | 0.42 | 0.54 |
| How far their own success emboldens them | 0.5 | 1 | 1.4 |
| Stand their ground on a date, with the stronger film | 0.3 | 0.55 | 0.75 |
| Error when they read the market | 1.15 | 1 | 0.8 |
| Notice a studio that is all over the charts | 0.08 | 0.20 | 0.30 |

A rival still needs a real film with an open part, the money and the dates. If it has none of those, nobody comes, on any setting.

**Resting a series.** Once a year a company looks at each of its series the way an outsider could: what the last chapters took and cost, how scores moved, how tired people are of it. One that is losing people is put away for a year and a half to three years, and the trades say so. The judgment has error in it, and a bold company talks itself into one more. A chapter nobody has been hired for can be stopped, and what it cost is gone. One with people under contract is made.

**Rivalries** (`systems/rivalries.ts`) are a record and not a force. Two studios meet when they open films for the same people on the same weekend, when one wins the main prize over the other, when somebody chooses one of them over the other, or when two series share a date. Three meetings of more than one kind in five years make a story, or six of one kind. Two and a half years without one ends it. Nothing in the business reads it.

## Festivals

A finished film can be shown at one of four invented festivals before it is sold (`systems/festivals.ts`). It pays a fee to be sent and travel if it is chosen, and above all it waits. The programmers read reviews, how new the idea is and what kind of film it is. Their answer is fixed when the film is finished, so asking again changes nothing. A film goes to each festival once, to three at most, and has one first showing.

The room is the first public to see the film. A warm one leaves a little awareness and makes buyers who had not answered yet surer. A cool one brings nobody. There are no prizes and no promises, and a rival chooses to go by the same rules.

## Selling a film in parts

A distributor that works at home and abroad will often also bid for home alone. When a contract is signed, every other offer loses the places it covers, with the part of its money that was meant for them (`narrow()`), and an offer with nothing left is withdrawn. No place is sold twice, in whatever order the contracts are signed.

Some guarantees can grow. The offer names the gross that brings the larger figure, starts a little lower in return, and pays the difference once. It counts against what the film earns, like any guarantee, so it moves money forward and does not make any.

## Who signs

A new studio's team asks before it signs. When a release or campaign is handed over, it lays out the contracts, places and money and waits up to three weeks. Approving carries out exactly that plan. If a contract in it has lapsed nothing is signed and the team looks again. Saying nothing signs nothing. A studio can tell its team to go ahead without asking, which is how careers from before 0.10 carry on.

## Balancing decisions

| Problem seen | Decision |
| --- | --- |
| Expensive films were always right | More rivals and stronger clashes at the top; marketing has diminishing returns |
| Quality rose for decades until every film was acclaimed | Critics and audiences grade against the recent average. Skills lose 8% a year of whatever is above 54, genre know-how 7% of whatever is above 58, and a film teaches a little less. The median film now levels off near craft 67 instead of passing 75 |
| Series films were a money machine | People ask for a share of the last film's gross |
| Small films were a sure thing once a guarantee was signed | Guarantees are capped against cost, a cheap production draws less attention per marketing dollar, and small films open to a smaller home market |
| Circuits were content with near-empty rooms | They now aim for about 105 tickets per screen per day before giving a film more room |
| Staff sent decent films straight to digital | They now count expected home income when comparing a theatrical release |
| Small films could not recover their cost, so careful new studios failed | Home income for contained films raised (size factor 1.35 to 2.3), moderate slightly (2.6 to 2.9) |
| Two similar numbers decided too much: an even rate for every small film at home, and generous guarantees | Home income now follows how many people know the title. Guarantees are capped just above cost |
| Spending more on screen barely helped, so large films only carried risk | Interest falls when a film looks cheaper than its story needs. Spectacle genres gain from money above that |
| Returning casts took all of a hit franchise's gain | Pay follows the studio's profit and has a ceiling |
| Unrelated films took each other's audiences | General competition lowered, competition between similar films raised |
| Later decades lost money as small companies died | Small companies refinance or close. Since 0.4 they refinance and shrink, and none closes |
| Studios with full bank accounts kept growing until every screen was taken and most films lost money | They judge themselves by recent films, not by all income |
| A strong film above $120M lost money about a third of the time in later decades | Good big films become events. Franchises carry more of the top of the market |
| Circuits held empty screens while films people liked could not get a room | Idle screens go to films that are playing. Openings stay exactly as contracted |
| Forecasts expected too much of crowded weeks, for everyone | Every opening teaches the forecast a little |
| A strong mid-sized film had no way to grow once people found it | Growth follows full seats and audience scores, and word of mouth keeps a loved film's interest longer |
| Raising digital licences as well made digital the best choice for strong films | Reverted; digital remains a floor |

Measured results are in [BALANCE.md](BALANCE.md) and [TESTING.md](TESTING.md).
