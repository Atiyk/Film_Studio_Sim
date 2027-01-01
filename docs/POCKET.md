# Pocket, a prototype

One film as a run of two-way choices, for a phone held in one hand. It lives at `pocket.html`, nothing in the game links to it, and it saves nothing.

It has no rules of its own. Every answer is a command of the full game and every week is the full game's week. `src/ui/pocket/run.ts` only decides which question comes next, which two answers are offered, and what the team settles without asking. `tests/pocket.test.ts` plays films to their end under four ways of answering and runs the full game's consistency check on the result.

- **Gauges.** Cash is the studio's money. Public, Critics and Talent are its commercial name, its prestige and how people speak of working there. A new name has almost no standing, so the low end of Public and Critics is drawn larger.
- **Dots** mark what a choice can move, now or later in the film. They never say how much.
- **Left out on purpose:** series, departments, festivals, loans, territories, circuits and everything about rivals.

## Is it worth going on with?

Not as it stands. Worth one more round, on one condition.

**What works.** Over 24 films a film took 15 to 20 choices, and every one reached an ending. One is about 600 words, so by reading speed three to five minutes. Nobody has timed a real player. Nothing had to be simplified to get there, and the game's own people carry it: two of them disagreeing about an ending is a better card than anything about money.

**What does not.**

1. **The gauges are weak.** The full game moves reputation over years. Over three films Talent never moved by more than about five points in a hundred, and Public and Critics did not move at all when the films went to streaming. A dot that promises movement and shows none is worse than no dot.
2. **Nothing can go wrong fast.** Films here cost about a fifth of the cash, so no single answer is frightening. A game like this needs to be lost sometimes.
3. **Half the cards are prices.** Offer or pay, twice or three times a film, is the least interesting choice and the easiest to answer by habit.

**The condition.** It needs a start with far less money, which the full game already allows as a setting, and gauges that read something livelier than long-term reputation: how this film's people feel, and what the last film's audience said. Both can be read from the simulation as it is. If a second round with those two changes is not tense by the third film, stop. What is good here, the people arguing, is already in the full game.
