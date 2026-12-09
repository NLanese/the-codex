// Reads one page of a Pokémon Zone ranked-season usage list (pokemon-zone.com/champions/ranked-seasons/…)
// into plain data. Plain string matching, no DOM, so the same code runs in Node and in a browser.
//
// parseSeasonPage(html) -> {
//     meta: { title, format, season, regulation, start, updated, total, perPage },
//     pokemon: [{
//         rank, name, sprite,                    // sprite: Pokémon Zone's icon code "0812_00" (national dex no. + form)
//         types: ["Grass"],
//         moves: [["Grassy Glide", 98.6, "grassy-glide"]],   // [name, % of this Pokémon's sets, Pokémon Zone's slug]
//         abilities: [["Grassy Surge", 100, "grassy-surge"]],
//         items: [["Assault Vest", 80.4, "assault-vest"]],
//         natures: [["Adamant", 90]],
//         teammates: [["Heatran", "0485_00"]],   // most picked alongside it, best first
//         spreads: [[7.0, [32, 15, 0, 0, 6, 13]]],   // [%, stat points HP/Atk/Def/SpA/SpD/Spe]
//     }],
// }

const strip = (s) => decode(s.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim())

function decode(s) {
    return s
        .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
        .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
        .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
        .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
}

const pct = (s) => {
    const m = s.match(/usage-bar__label">\s*([\d.]+)%/)
    return m ? Number(m[1]) : null
}
const spriteCode = (s) => s.match(/ui_PokeIcon_02_(\d+_\d+)/)?.[1] || null

// The rows of one stat tile: each has a name (a link, or plain text for natures) and a %
function rows(tile) {
    // Split on the row divs themselves ("ranked-row", "ranked-row ranked-row--extra"), not their inner ranked-row__ parts
    return tile.split(/<div class="ranked-row(?: [^"]*)?">/).slice(1).map((row) => {
        const link = row.match(/<a href="\/champions\/[a-z-]+\/([^/"]+)\/"[^>]*>([\s\S]*?)<\/a>/)
        const value = pct(row)
        if (link) return [strip(link[2]), value, link[1]]
        const name = row.match(/ranked-row__name">([\s\S]*?)(?:<span class="ranked-row__sub"|<\/span>)/)
        return [name ? strip(name[1]) : "", value]
    }).filter(([name, value]) => name && value !== null)
}

function parsePokemon(block) {
    const rank = Number(block.match(/id="poke-(\d+)"/)?.[1])
    const head = block.split('class="ranked-poke__body"')[0]
    const out = {
        rank,
        name: strip(head.match(/ranked-poke__name">([\s\S]*?)<\/span>/)?.[1] || ""),
        sprite: spriteCode(head),
        types: [...head.matchAll(/type-badge--[a-z]+">([^<]+)</g)].map((m) => strip(m[1])),
        moves: [], abilities: [], items: [], natures: [], teammates: [], spreads: [],
    }
    for (const tile of block.split('class="champ-stat-grid__tile').slice(1)) {
        const heading = strip(tile.match(/<h4[^>]*>([\s\S]*?)<\/h4>/)?.[1] || "").replace(/\s*(All \(\d+\)|Show less)/g, "").trim()
        if (heading === "Moves") out.moves = rows(tile)
        else if (heading === "Abilities") out.abilities = rows(tile)
        else if (heading === "Held Items") out.items = rows(tile)
        else if (heading === "Stat Alignment") out.natures = rows(tile)
        else if (heading.startsWith("Top Teammates")) {
            out.teammates = [...tile.matchAll(/<a [^>]*class="ranked-chip"[\s\S]*?<\/a>/g)].map((m) => [
                strip(m[0].match(/title="([^"]+)"/)?.[1] || m[0]),
                spriteCode(m[0]),
            ])
        } else if (heading === "Stat Points") {
            out.spreads = [...tile.matchAll(/<tr>\s*<td class="ranked-sp__pct">([\d.]+)%<\/td>([\s\S]*?)<\/tr>/g)].map((m) => [
                Number(m[1]),
                [...m[2].matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map((c) => Number(c[1].trim()) || 0),
            ]).filter(([, sp]) => sp.length === 6)
        }
    }
    return out
}

export function parseSeasonPage(html) {
    const title = strip(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "").split(" Usage Stats")[0]
    const intro = strip(html.match(/All the data on Pokémon used in ranked season[\s\S]{0,400}?Updated:[\s\S]*?<\/p>/)?.[0] || "")
    const range = html.match(/(\d+)–(\d+) of (\d+)/)
    const date = (label) => {
        const d = intro.match(new RegExp(`${label}:\\s*([A-Z][a-z]+ \\d{1,2}, \\d{4})`))?.[1]
        return d ? new Date(`${d} UTC`).toISOString().slice(0, 10) : null
    }
    const meta = {
        title,
        format: /Doubles/i.test(title) ? "doubles" : /Singles/i.test(title) ? "singles" : null,
        season: Number(title.match(/Season (\d+)/)?.[1]) || null,
        regulation: intro.match(/Regulation Set ([A-Z]-[A-Z0-9]+)/)?.[1] || null,
        start: date("Starts"),
        updated: date("Updated"),
        total: range ? Number(range[3]) : null,
        perPage: range ? Number(range[2]) - Number(range[1]) + 1 : null,
    }
    const pokemon = html.split('<details class="ranked-poke').slice(1).map(parsePokemon)
    return { meta, pokemon }
}
