# Saves and upgrades

A save is the whole game as JSON, compressed, with a checksum. The current format is 4. Upgrades live in `src/persistence/migrations.ts`, one step per format, run in order. A shipped step is never edited.

The first time an older game is opened, the original file is copied to its own slot before anything is written, so it can always be reached again.

## What format 4 changed

This is the step for games begun in version 0.2 (format 3). Games from version 0.1 go through the earlier steps first.

| Part of the game | After the upgrade |
| --- | --- |
| Cash | Exactly as it was. The new starting amounts are only for new games |
| Films, people, projects, contracts, relationships, dates and history | Kept |
| Difficulty | Relaxed becomes Easy, Standard becomes Normal, Tough and Brutal become Hard |
| Reputation | The scores already earned stay. Nothing goes back to unknown |
| Franchises | Awareness is worked out from popularity and loyalty. Hype starts at zero and builds from the next announcement |
| Multi-picture deals | Keep their price, taken from what the person was last paid, with no raise and no profit share |
| Films under way or out | Counted as wide releases. Announcement and trailer count as done for films already dated |
| Distribution offers and deals | Counted as wide |
| Home rights | A film whose income stopped early is marked as sold, so it is not paid for again |
| Accounts | Quarters are rebuilt from the ledger entries the save still holds and always end on today's cash |
| Staff, loans and yearbooks | Start empty. The first yearbook covers the first full year played |
| Studio mark | Kept. Initials come from the studio's name and can be changed |

## Differences a returning player will notice

- **No weekly overhead.** Version 0.2 charged every studio. An old career simply stops paying it.
- **Rivals on all settings judge equally well.** Old settings also changed rival skill and how willing people were to work with you. Those effects end.
- **Fees on franchise films change.** People used to ask for a share of the last film's gross. They now ask for a share of what your studio made from it, within a limit.
- **Films still to open follow the new economy.** Advertising, home income and guarantees use the new numbers. A film that is already out keeps what it has earned, and its weeks left to play use the new rules.
- **Home income already promised is honored.** The total worked out for a finished film does not change.
- **The industry is the save's own.** Older careers keep their own rivals, people and calendar instead of the new shared start.

A rights sale made more than about five years before the save was written cannot be told apart from a film that simply finished paying. Such a film may earn a small yearly licence again.

## Tested

`tests/saves.test.ts` opens real files from both earlier formats, kept in `tests/fixtures`, checks cash, films, franchises and accounts, runs the full consistency check, plays on for two years, saves and reads the result back. Other tests cover damaged files, files from a newer version, a full disk, several careers side by side and falling back to the previous copy.
