// Pulls the newest Pokémon Champions ranked season's battle data (Singles and Doubles) from Pokémon Zone
// into public/data/pokedex/battleData.json for the Pokédex's Battle Data tab.
//
//     node scripts/pokedex/syncBattleData.mjs
//
// Pokémon Zone's /singles/ and /doubles/ pages always show the live season. Each season lists ~290 Pokémon,
// 20 per page. The site is behind Cloudflare, which refuses requests that come too fast, so pages are
// fetched a few seconds apart and a refused page is retried after a longer wait.
// If every request is refused (Cloudflare can block scripts outright), the data has to be gathered from a
// browser instead: the same parser (battleDataParser.mjs) runs unchanged in a page on pokemon-zone.com.

import { writeFile, mkdir } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { parseSeasonPage } from "./battleDataParser.mjs"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const OUT = path.join(ROOT, "public/data/pokedex/battleData.json")
const BASE = "https://www.pokemon-zone.com/champions/ranked-seasons"
const FORMATS = ["singles", "doubles"]
const PAUSE_MS = 3000
const MAX_TRIES = 8

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function getPage(format, page) {
    for (let tries = 1; ; tries++) {
        const res = await fetch(`${BASE}/${format}/?page=${page}`, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
                "Accept": "text/html,application/xhtml+xml",
                "Accept-Language": "en-US,en;q=0.9",
            },
        })
        if (res.ok) return res.text()
        if (tries >= MAX_TRIES) throw new Error(`${format} page ${page}: HTTP ${res.status} after ${tries} tries`)
        console.log(`  ${format} page ${page}: HTTP ${res.status}, waiting ${15 * tries}s`)
        await sleep(15000 * tries)
    }
}

async function getFormat(format) {
    let meta = null
    const pokemon = []
    for (let page = 1, pages = 1; page <= pages; page++) {
        const parsed = parseSeasonPage(await getPage(format, page))
        if (!meta) {
            meta = parsed.meta
            if (!meta.total || !meta.perPage || !parsed.pokemon.length) throw new Error(`${format}: the page layout has changed, nothing was read`)
            pages = Math.ceil(meta.total / meta.perPage)
        }
        pokemon.push(...parsed.pokemon)
        console.log(`  ${format} page ${page}/${pages}: ${parsed.pokemon.length} Pokémon`)
        await sleep(PAUSE_MS)
    }
    const { perPage, ...rest } = meta
    return { ...rest, pokemon }
}

async function main() {
    const data = { source: "Pokémon Zone", url: BASE, fetchedAt: new Date().toISOString() }
    for (const format of FORMATS) {
        console.log(`${format}…`)
        data[format] = await getFormat(format)
        console.log(`  ${data[format].title}: ${data[format].pokemon.length} of ${data[format].total} Pokémon`)
    }
    await mkdir(path.dirname(OUT), { recursive: true })
    await writeFile(OUT, JSON.stringify(data))
    console.log(`Wrote ${path.relative(ROOT, OUT)}`)
}

main().catch((err) => {
    console.error(err.message)
    process.exit(1)
})
