# Pokédex data sync

The Pokédex page (`/showcases/projects/pokedex`) reads one static file,
`public/data/pokedex/pokedex.json`. This script builds it from [PokéAPI](https://pokeapi.co).
The site never calls PokéAPI while people browse.

```bash
node scripts/pokedex/syncPokedex.mjs              # full sync (Node 18+)
node scripts/pokedex/syncPokedex.mjs --limit 30   # quick test run
node scripts/pokedex/syncPokedex.mjs --refresh    # ignore the cache and download everything again
node scripts/pokedex/syncPokedex.mjs --offline    # rebuild the JSON from the cache only
```

The first run makes roughly 4,500 requests and takes a few minutes. Every response is cached in
`scripts/pokedex/.cache/` (git-ignored), so later runs take seconds and an interrupted run resumes.
Commit the generated `public/data/pokedex/pokedex.json` so Vercel serves it.

## What's in the file

| Field | Where it comes from |
|---|---|
| Name, form, Dex number | `/pokemon` + `/pokemon-species` (English names) |
| Types, base stats | `/pokemon` |
| Abilities (+ hidden) | `/pokemon`, descriptions from `/ability` |
| Evolutions | `/evolution-chain`, with how each step happens (level, item, trade...) |
| Moves | `/pokemon` learnsets, details from `/move`. Stored as `[moveIndex, methodBits, level]` |
| Champions movepools | [Pokémon Showdown's Champions mod](https://github.com/smogon/pokemon-showdown/tree/master/data/mods/champions) `learnsets.ts`, re-downloaded once a day. Megas use their base form's list |
| Games present in | games it learns moves in, its game index entries, and its Pokédex entries |

Natured stats, Pokémon Champions max stats and the Stat Point builds are worked out in the
browser (`constants/projects/pokedex/statMath.js`), so they never need syncing.

## Known gaps

- Games come from PokéAPI, which lags behind new releases and has no Pokémon Champions roster.
- Champions movepools come from Showdown because PokéAPI's are months behind. If Showdown can't be reached,
  the script uses its cached copy, or PokéAPI's lists as a last resort. A Showdown move PokéAPI doesn't know yet is
  skipped and named in the output.
- Alternate forms that PokéAPI gives no moves (some Megas and Gigantamax forms) show their main form's moves.
