# Simulation

The model is in `src/engine`. Every constant named here is in `src/engine/config`. Figures for screens, prices and populations are design assumptions, not claims about the real industry.

## Structure

`GameState` is one JSON object. Two things change it: a command from `commands.ts`, and `advanceWeek` in `tick.ts`. Nine named random streams (`world`, `talent`, `negotiation`, `production`, `reception`, `market`, `ai`, `offers`, `names`) are stored in the state. The same seed and the same actions give the same game, including across a save and reload.

A new game simulates eight years of rival activity before you arrive, so filmographies, relationships, series and market fatigue at the start are results, not decoration.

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
ceiling  = people x taste x genre and theme demand x travel x appeal to the segment
pool     = ceiling x awareness x interest
demand   = pool x weekly pull x season x access to screens x noise
served   = demand / (1 + competing demand for the same segment / occasions available)
tickets  = served, by day, up to 250 per screen
```

- **Competition** happens in one place, the shared occasions. Films wanted by the same segments, or sharing a genre or theme, count more against each other. Nothing is penalised twice.
- **Word of mouth** refills the pool from people who saw it. It is strongest for well-liked films few had heard of, which is where sleepers come from.
- **Awareness** follows a diminishing curve. **Interest** mostly comes from the film, its cast, its reviews and whether the pitch fits.
- **Fatigue** builds when a genre, theme or pairing is oversupplied, and fades with rest.

## Screens

Seventeen circuits share 50,000 domestic and 100,000 international screens. Contracted minimums come first. What is left goes to films by last week's sales per screen, taste and relationship, with a 42% cap on one film's share of a circuit. Growth and shrinkage are limited week to week.

## Money

```
gross         -> circuit share (about 50% domestic, 60% international)
receipts      -> distributor fee, then marketing repaid, then you (never less than the guarantee)
your receipts -> investors' share, then your ledger
```

Payments are cumulative against what the contract entitles you to, so a dollar cannot be paid twice. Home income is a function of gross, reception and scope, paid over five years.

## Rivals

Rivals pick projects from their taste, budget and reading of the market, hire through the same calendar, book the same screens and pay from their own cash. They date films to avoid clashes, drop unpopular series, borrow, close and are replaced. Difficulty changes how accurately they judge, not the quality of their films.

## Balancing decisions

| Problem seen | Decision |
| --- | --- |
| Expensive films were always right | More rivals and stronger clashes at the top; marketing has diminishing returns |
| Quality rose for decades until every film was acclaimed | Critics and audiences grade against the recent average, and skills drift toward the middle |
| Circuits were content with near-empty rooms | They now aim for about 105 tickets per screen per day before giving a film more room |
| Staff sent decent films straight to digital | They now count expected home income when comparing a theatrical release |
| Small films could not recover their cost, so careful new studios failed | Home income for contained films raised (size factor 1.35 to 2.3), moderate slightly (2.6 to 2.9) |
| Raising digital licences as well made digital the best choice for strong films | Reverted; digital remains a floor |

The home income change was compared on the same six seeds, five strategies and six years. Runs ending with positive cash rose from 12 of 30 to 20 of 30. Thirty runs is a small sample, so treat the direction as sound and the exact figures as rough.
