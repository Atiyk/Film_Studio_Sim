# Simulation

The model is in `src/engine`. Every constant named here is in `src/engine/config`. Figures for screens, prices and populations are design assumptions, not claims about the real industry.

## Structure

`GameState` is one JSON object. Two things change it: a command from `commands.ts`, and `advanceWeek` in `tick.ts`. Nine named random streams (`world`, `talent`, `negotiation`, `production`, `reception`, `market`, `ai`, `offers`, `names`) are stored in the state. The same seed and the same actions give the same game, including across a save and reload.

A new game loads one authored starting world from `src/engine/data/world.json`: the same 21 studios, 686 people and 230 films in progress for everyone, in Year 1, Week 1, with no earlier releases. The game's seed decides what happens from there. `npm run world` rebuilds the file from `gen/canon.ts`.

Screens read the world through `src/engine/insight`. Those functions never change the state or draw a random number.

## One week

1. Expired questions take their stated default.
2. Market demand moves. Rivals act in random order, then your delegated staff.
3. World events, then every production advances. Finished films are screened for critics, and distributors bid.
4. Campaigns spend. Films whose date has come open.
5. Circuits allocate screens, tickets are sold day by day, money is settled, and runs are reviewed.
6. Library income, series, properties, overheads, awards and year end.

## Quality

Five craft components: script, direction, cast, production and post, weighted 30/25/25/12/8 with adjustments by genre. Each comes from the people involved, how well they fit, money against need, and noise. Fame does not enter craft at all. Complexity helps when the team can handle it and hurts when it cannot.

Craft and crowd appeal are separate results. Critics respond to craft, originality and tone. Audiences respond to crowd appeal, how honest the campaign was, series fatigue and recasting. Both grade against a slowly moving average of recent films, so an improving industry does not end with every film acclaimed.

## Demand

For each region and each of eight audience segments:

```
heat     = genre x theme x pairing x trend x recent oversupply
ceiling  = people x taste x heat x travel x appeal to the segment
pool     = ceiling x awareness x interest
demand   = pool x weekly pull x season x access to screens x noise
served   = demand / (1 + competing demand for the same segment / occasions available)
tickets  = served, by day, up to 250 per screen
```

### Where the starting numbers come from

`config/demand.ts` sets how large the audience for each genre, theme and pairing is on day one. It was calibrated against the share of domestic gross that [The Numbers](https://www.the-numbers.com/market/2025/genres) publishes by genre for [2024](https://www.the-numbers.com/market/2024/genres) and 2025.

| Published genre | 2024 share, films | 2025 share, films | Counted here as |
| --- | --- | --- | --- |
| Action | 29.4%, 84 | 31.2%, 69 | Action, some science fiction |
| Adventure | 19.9%, 75 | 22.0%, 59 | Split over action, science fiction, comedy and musical by theme |
| Horror | 9.8%, 53 | 15.5%, 64 | Horror |
| Musical | 13.4%, 20 | 9.2%, 20 | Musical |
| Drama | 9.0%, 194 | 7.3%, 183 | Drama |
| Comedy, with black and romantic | 11.6%, 109 | 7.9%, 117 | Comedy |
| Thriller | 5.9%, 68 | 5.8%, 73 | Thriller |
| Documentary | 0.4%, 80 | 0.7%, 82 | Documentary |

Mapped, that gives a reference mix of action 35, science fiction 15, horror 13, comedy 12, drama 9, musical 8, thriller 7 and documentary 1%. The mix is only used to check simulations. The multipliers are audience sizes, close to 1, and were adjusted until the free-running industry landed near the reference. How Adventure is split, the theme and pairing multipliers, and every regional lean are judgement, not data.

### How it moves

- **Long drift.** Each genre and theme has a target that wanders over years and is pulled gently home, inside fixed limits.
- **Fatigue.** Demand sinks under more wide releases than a genre normally has, and recovers with rest.
- **Pairings.** A recent run of the same genre and theme thins the audience for the next one. A hit warms it for a few months.
- **Seasons.** Eight windows, such as horror in October, are worth 6 to 15% to matching genres and themes, on top of how many people go out that week.

### Rules that follow

- **Competition** happens in one place, the shared occasions. Films wanted by the same segments, or sharing a genre or theme, count more against each other. Nothing is penalised twice.
- **Word of mouth** refills the pool from people who saw it. It is strongest for well-liked films few had heard of, which is where sleepers come from.
- **Awareness** follows a diminishing curve. **Interest** mostly comes from the film, its cast, its reviews and whether the pitch fits.

## Screens

Seventeen circuits share 50,000 domestic and 100,000 international screens. The number in an accepted offer is reserved exactly and is what the film opens on. After opening week, contracted minimums come first. What is left goes to films by last week's sales per screen, taste and relationship, with a 42% cap on one film's share of a circuit. Growth and shrinkage are limited week to week.

## Money

```
gross         -> circuit share (about 50% domestic, 60% international)
receipts      -> distributor fee, then marketing repaid, then you (never less than the guarantee)
your receipts -> investors' share, then your ledger
```

Payments are cumulative against what the contract entitles you to, so a dollar cannot be paid twice. Home income is a function of gross, reception and scope, paid over five years.

**Budgets.** A film's approved total is split to the dollar. Commitments that do not fit are refused. Trouble on set is paid from the reserve, then by cutting the film, which lowers its quality. Only the player can raise the total.

**Advances.** A distributor's guarantee is capped at 1.6 times the production cost plus $1.5M, so a guarantee can never be a profit machine.

**Series.** On a sequel, people ask for part of what the last film grossed, and somebody new asks for far less.

## Rivals

Rivals pick projects from their taste, budget and reading of the market, develop and shoot them, hire through the same calendar, book the same screens and pay from their own cash. Companies without distribution sell finished films to those that have it, within each distributor's yearly capacity. A film counts once toward domestic share, for the company that released it.

`config/studios.ts` gives each company a plan, a budget range, a yearly slate and an expected share. The share is shown before anybody has opened a film. Nothing reads it to steer a result. Difficulty changes how accurately rivals judge, not the quality of their films.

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
| Raising digital licences as well made digital the best choice for strong films | Reverted; digital remains a floor |

Measured results are in [TESTING.md](TESTING.md).
