// One list of everything shown on the Portfolio and Ongoing Projects pages.
//
// route:  a page on this site.   href: an outside site (opens in a new tab).
// Leave both out and the card shows as "not yet available".
// fit:    "cover" for artwork/screenshots, "logo" for logos (shown whole).
// tileBg: background behind a logo, when the logo has its own background color.
// status: live | beta | offline | soon | pro

const ICONS = "/assets/icons/big"

/////////////////////////
// Professional Works //
/////////////////////////

export const PRO_WORKS = [
    {
        id: "knm-app",
        title: "Kidz-N-Motion App",
        image: `${ICONS}/KNM.png`, fit: "logo",
        blurb: "The flagship app for Therapy In Motion PA, connecting children facing disabilities with their own Physical Therapist. I build and maintain the app, website and database.",
        tags: ["React Native", "Expo", "PostgreSQL", "AWS"],
        status: "pro",
        route: "/showcases/works/kidz-n-motion",
    },
    {
        id: "knm-site",
        title: "Kidz-N-Motion Website",
        image: `${ICONS}/knmSite.png`, fit: "cover",
        blurb: "The public website for the Kidz-N-Motion physical therapy app.",
        tags: ["ReactJS", "Vercel", "PostgreSQL", "AWS"],
        status: "pro",
        href: "https://kidz-n-motion.app/",
    },
    {
        id: "ieee",
        title: "IEEE (Flagship App)",
        image: `${ICONS}/ieee.png`, fit: "logo",
        blurb: "IEEE's flagship app, used by millions of people worldwide. I maintain and modernize its client-facing features; downloads grew by 650k million in 2026, against a goal of 250,000.",
        tags: ["Mobile", "Cordova", "Capacitor", "AWS"],
        status: "pro",
        route: "/showcases/works/ieee",
    },
    {
        id: "eventhub",
        title: "EventHub (IEEE Events App)",
        image: `${ICONS}/eventhub.png`, fit: "logo", tileBg: "#1c2a51",
        blurb: "One app for all of IEEE's events and conferences: attendee and speaker profiles, maps of the event grounds, and your own event schedule.",
        tags: ["Mobile", "Cordova", "AWS", "Wordpress"],
        status: "pro",
        route: "/showcases/works/eventhub",
    },
]


///////////////////////
// Personal Projects //
///////////////////////

export const PROJECTS = [

    // Live Tools and Games
    {
        id: "nightreign",
        group: "live",
        title: "Nightreign Build Calculator",
        image: `${ICONS}/Nightreign.png`, fit: "cover",
        blurb: "An Elden Ring Nightreign build planner: pick a Nightfarer, slot your relics and see how your stats and damage change. Also has boss stats and saved relic lineups.",
        tags: ["React"],
        status: "live",
        route: "/showcases/projects/nightreign",
    },
    {
        id: "warhammer",
        group: "live",
        title: "Warhammer Army Codex",
        image: `${ICONS}/Warhammer.png`, fit: "logo",
        blurb: "A Warhammer 40k army builder: choose a battle size, fill out your ranks, and see each unit's weapons, abilities and wargear.",
        tags: ["React"],
        status: "beta",
        route: "/showcases/projects/warhammer",
    },
    {
        id: "pokedex",
        group: "live",
        title: "Pokédex Explorer",
        image: `${ICONS}/Pokedex.svg`, fit: "cover",
        blurb: "Every Pokémon's stats, natures, moves, abilities, evolutions and games, with Pokémon Champions stat planning. Filter and sort by anything, and compare three side by side.",
        tags: ["React", "PokéAPI"],
        status: "beta",
        route: "/showcases/projects/pokedex",
    },
    {
        id: "arapahoe-yr",
        group: "live",
        title: "Arapahoe Young Republicans Hub",
        image: `${ICONS}/ArapahoeYR.svg`, fit: "cover",
        blurb: "A home base for the Arapahoe Young Republicans: upcoming events on a monthly calendar and links to the group's socials.",
        tags: ["React"],
        status: "beta",
        route: "/showcases/projects/arapahoe_young_republicans",
    },
    {
        id: "candybox",
        group: "live",
        title: "Candy Box 3",
        image: `${ICONS}/CandyBox3.png`, fit: "logo",
        blurb: "A browser game in the spirit of the classic Candy Box games. Collect candy, then decide what to do with it.",
        tags: ["React"],
        status: "beta",
        route: "/showcases/projects/candybox_3",
    },
    {
        id: "ostrich",
        group: "live",
        title: "Ostrich Component Library",
        image: `${ICONS}/OstrichComponentsLogo.png`, fit: "logo", tileBg: "#f0f1f5",
        blurb: "My own React component library, published on npm. Nearly every part of this website is built with it.",
        tags: ["React", "npm"],
        status: "live",
        route: "/showcases/ostrich-components/menu",
    },
    {
        id: "food",
        group: "live",
        title: "Food Business Group",
        image: `${ICONS}/foodbusiness.png`, fit: "logo",
        blurb: "A website built for the Food Business Group.",
        status: "live",
        href: "https://foodbusinessgroup.vercel.app/",
    },

    // AI Experiments
    {
        id: "boardgame",
        group: "ai",
        title: "Board Game Wizard AI",
        image: `${ICONS}/BoardGameWizardIcon.jpeg`, fit: "cover",
        blurb: "A chatbot that answers rules questions about eight board games using only their official rulebooks. Rebuilt with its own search (RAG) and Google Gemini, so the live demo now runs for free.",
        tags: ["RAG", "BM25 Search", "Gemini"],
        status: "live",
        route: "/showcases/projects/boardgame_master_ai",
    },
    {
        id: "betbot",
        group: "ai",
        title: "NBA BetBot AI",
        image: `${ICONS}/BetBot.jpeg`, fit: "cover",
        blurb: "Today's NBA lines from FanDuel, plus an AI that weighs 15 seasons of matchup data to estimate each pick's real chance and spot mispriced bets.",
        tags: ["The Odds API", "NBA Stats", "Gemini"],
        status: "live",
        route: "/showcases/projects/betbot",
    },
    {
        id: "marketwatchr",
        group: "ai",
        title: "MarketWatchr",
        image: `${ICONS}/MarketWatchr.svg`, fit: "cover",
        blurb: "Rates stock indexes, sectors (GPUs, banks, oil...), gold, bonds and Bitcoin as Safe, Smart, Unsafe or Perilous for today, this week and this month, from decades of price history and twice-daily financial news.",
        tags: ["Yahoo Finance", "SQLite", "Google News", "Gemini"],
        status: "live",
        route: "/showcases/projects/marketwatchr",
    },
    {
        id: "dnd",
        group: "ai",
        title: "Dungeons, Dragons, and AI",
        image: `${ICONS}/DDAImg.jpeg`, fit: "cover",
        status: "soon",
    },

    // In the Workshop
    {
        id: "dungeondash",
        group: "workshop",
        title: "Dungeon Dash",
        image: `${ICONS}/DDScreen.png`, fit: "cover",
        blurb: "A 2D action platformer built in Unity. The first three levels are playable in your browser.",
        tags: ["Unity", "C#", "WebGL"],
        status: "beta",
        route: "/showcases/projects/dungeondash",
    },
    // {
    //     id: "glyphlings",
    //     group: "workshop",
    //     title: "Glyphlings",
    //     image: `${ICONS}/GlyphlingsImg.png`, fit: "cover",
    //     blurb: "A 2v2 creature-battling game built in Unity. Build a team of Glyph Tablets and battle a CPU or a friend in your browser.",
    //     tags: ["Unity", "C#", "WebGL"],
    //     status: "beta",
    //     route: "/showcases/projects/glyphlings",
    // },
    {
        id: "wanderer",
        group: "workshop",
        title: "Wanderer",
        image: `${ICONS}/WandererImg.jpeg`, fit: "cover",
        status: "soon",
    },
]

export const PROJECT_GROUPS = [
    { id: "live", eyebrow: "Live", title: "Tools, Games and Libraries", subtitle: "Things you can use right now." },
    { id: "ai", eyebrow: "AI", title: "AI Experiments", subtitle: "Projects that put large language models to work on everyday questions." },
    { id: "workshop", eyebrow: "In the Workshop", title: "Coming Soon", subtitle: "Still being built. Check back soon." },
]

// Shown on the Portfolio page under "Personal Projects"
export const FEATURED_PROJECT_IDS = ["nightreign", "ostrich", "boardgame", "dungeondash"]
