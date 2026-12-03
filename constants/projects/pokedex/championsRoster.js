// The Pokémon Champions roster, kept by hand because PokéAPI's "Champions" game lags behind
// the regulation updates. The Pokédex uses this list (not PokéAPI) for the Champions game.
//
// To update after a new regulation set: add the new PokéAPI names (e.g. "rillaboom",
// "heatran-mega", "raichu-alola") and change `regulation` and `updated`.
//
// Extra forms PokéAPI already lists for Champions (Rotom's appliances, Lycanroc's forms...)
// are kept as long as their species is on this list, unless they're named in `excluded`.
// Names are PokéAPI's: see the `slug` of each Pokémon in public/data/pokedex/pokedex.json.

export const CHAMPIONS_ROSTER = {
    regulation: "M-D",
    updated: "2026-12-03",
    source: "https://www.serebii.net/pokemonchampions/pokemon.shtml",
    slugs: [
        "venusaur", "venusaur-mega", "charizard", "charizard-mega-x", "charizard-mega-y", "blastoise", "blastoise-mega", "beedrill",
        "beedrill-mega", "pidgeot", "pidgeot-mega", "arbok", "pikachu", "raichu", "raichu-mega-x", "raichu-mega-y",
        "raichu-alola", "clefable", "clefable-mega", "ninetales", "ninetales-alola", "wigglytuff", "vileplume", "persian",
        "persian-alola", "arcanine", "arcanine-hisui", "alakazam", "alakazam-mega", "machamp", "victreebel", "victreebel-mega",
        "slowbro", "slowbro-mega", "slowbro-galar", "farfetchd", "gengar", "gengar-mega", "kangaskhan", "kangaskhan-mega",
        "starmie", "starmie-mega", "mr-mime", "pinsir", "pinsir-mega", "tauros", "tauros-paldea-combat-breed", "gyarados",
        "gyarados-mega", "ditto", "vaporeon", "jolteon", "flareon", "aerodactyl", "aerodactyl-mega", "snorlax",
        "dragonite", "dragonite-mega", "meganium", "meganium-mega", "typhlosion", "typhlosion-hisui", "feraligatr", "feraligatr-mega",
        "ariados", "ampharos", "ampharos-mega", "azumarill", "politoed", "espeon", "umbreon", "slowking",
        "slowking-galar", "forretress", "steelix", "steelix-mega", "qwilfish", "scizor", "scizor-mega", "heracross",
        "heracross-mega", "skarmory", "skarmory-mega", "houndoom", "houndoom-mega", "tyranitar", "tyranitar-mega", "sceptile",
        "sceptile-mega", "blaziken", "blaziken-mega", "swampert", "swampert-mega", "pelipper", "gardevoir", "gardevoir-mega",
        "sableye", "sableye-mega", "mawile", "mawile-mega", "aggron", "aggron-mega", "medicham", "medicham-mega",
        "manectric", "manectric-mega", "swalot", "sharpedo", "sharpedo-mega", "camerupt", "camerupt-mega", "torkoal",
        "grumpig", "flygon", "altaria", "altaria-mega", "zangoose", "seviper", "milotic", "castform",
        "kecleon", "banette", "banette-mega", "chimecho", "chimecho-mega", "absol", "absol-mega", "absol-mega-z",
        "glalie", "glalie-mega", "salamence", "salamence-mega", "metagross", "metagross-mega", "regirock", "regice",
        "registeel", "latias", "latias-mega", "latios", "latios-mega", "torterra", "infernape", "empoleon",
        "staraptor", "staraptor-mega", "luxray", "roserade", "rampardos", "bastiodon", "lopunny", "lopunny-mega",
        "spiritomb", "garchomp", "garchomp-mega", "garchomp-mega-z", "lucario", "lucario-mega", "lucario-mega-z", "hippowdon",
        "toxicroak", "abomasnow", "abomasnow-mega", "weavile", "rhyperior", "leafeon", "glaceon", "gliscor",
        "mamoswine", "porygon-z", "gallade", "gallade-mega", "froslass", "froslass-mega", "rotom", "heatran",
        "heatran-mega", "regigigas", "serperior", "emboar", "emboar-mega", "samurott", "samurott-hisui", "watchog",
        "liepard", "simisage", "simisear", "simipour", "musharna", "excadrill", "excadrill-mega", "audino",
        "audino-mega", "conkeldurr", "scolipede", "scolipede-mega", "whimsicott", "krookodile", "scrafty", "scrafty-mega",
        "cofagrigus", "garbodor", "zoroark", "zoroark-hisui", "reuniclus", "vanilluxe", "emolga", "eelektross",
        "eelektross-mega", "chandelure", "chandelure-mega", "beartic", "cryogonal", "stunfisk", "stunfisk-galar", "golurk",
        "golurk-mega", "hydreigon", "volcarona", "cobalion", "terrakion", "virizion", "chesnaught", "chesnaught-mega",
        "delphox", "delphox-mega", "greninja", "greninja-mega", "diggersby", "talonflame", "vivillon", "pyroar-male",
        "pyroar-mega", "floette", "floette-mega", "florges", "gogoat", "pangoro", "furfrou", "meowstic-male",
        "meowstic-female", "meowstic-male-mega", "meowstic-female-mega", "aegislash-shield", "aromatisse", "slurpuff", "malamar", "malamar-mega",
        "barbaracle", "barbaracle-mega", "dragalge", "dragalge-mega", "clawitzer", "heliolisk", "tyrantrum", "aurorus",
        "sylveon", "hawlucha", "hawlucha-mega", "dedenne", "goodra", "goodra-hisui", "klefki", "trevenant",
        "gourgeist-average", "avalugg", "avalugg-hisui", "noivern", "decidueye", "decidueye-hisui", "incineroar", "primarina",
        "toucannon", "crabominable", "crabominable-mega", "lycanroc-midday", "toxapex", "mudsdale", "araquanid", "salazzle",
        "tsareena", "oranguru", "passimian", "golisopod", "golisopod-mega", "mimikyu-disguised", "drampa", "drampa-mega",
        "kommo-o", "rillaboom", "cinderace", "inteleon", "corviknight", "thievul", "flapple", "appletun",
        "sandaconda", "toxtricity-amped", "grapploct", "polteageist", "hatterene", "grimmsnarl", "perrserker", "sirfetchd",
        "mr-rime", "runerigus", "alcremie", "falinks", "falinks-mega", "pincurchin", "indeedee-male", "morpeko-full-belly",
        "dragapult", "regieleki", "regidrago", "wyrdeer", "kleavor", "basculegion-male", "sneasler", "overqwil",
        "meowscarada", "skeledirge", "quaquaval", "pawmot", "maushold-family-of-four", "arboliva", "squawkabilly-green-plumage", "garganacl",
        "armarouge", "ceruledge", "bellibolt", "mabosstiff", "grafaiai", "scovillain", "scovillain-mega", "espathra",
        "tinkaton", "palafin-zero", "orthworm", "glimmora", "glimmora-mega", "houndstone", "flamigo", "dondozo",
        "tatsugiri-curly", "tatsugiri-droopy", "tatsugiri-stretchy", "tatsugiri-curly-mega", "tatsugiri-droopy-mega", "tatsugiri-stretchy-mega", "annihilape", "farigiraf",
        "kingambit", "baxcalibur", "baxcalibur-mega", "gholdengo", "sinistcha", "archaludon", "hydrapple",
    ],
    // Forms PokéAPI lists for Champions that aren't in the game (Serebii lists Tauros as Kantonian + Combat Breed only)
    excluded: ["tauros-paldea-blaze-breed", "tauros-paldea-aqua-breed"],
}

export const CHAMPIONS_SLUGS = new Set(CHAMPIONS_ROSTER.slugs)
export const CHAMPIONS_EXCLUDED = new Set(CHAMPIONS_ROSTER.excluded)
