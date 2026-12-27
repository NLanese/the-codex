const onGoing = (router) => [
    "Boardgame Master AI", 
    "BetBot",
    {title: "MarketWatchr", onClick: () => router.push("/showcases/projects/marketwatchr"), manualOnClick: true},
    "CandyBox 3",
    {title: "Nightreign Build Calculator", onClick: () => router.push("/showcases/projects/nightreign"), manualOnClick: true},
    {title: "Pokédex Explorer", onClick: () => router.push("/showcases/projects/pokedex"), manualOnClick: true},
    {title: "Warhammer 40k Army Tester", onClick: () => router.push("/showcases/projects/warhammer"), manualOnClick: true},
    {title: "Arapahoe Young Republicans Hub", onClick: () => router.push("/showcases/projects/arapahoe_young_republicans"), manualOnClick: true},
    {title: "Dungeon Dash", onClick: () => router.push("/showcases/projects/dungeondash"), manualOnClick: true},
    // {title: "Glyphlings", onClick: () => router.push("/showcases/projects/glyphlings"), manualOnClick: true},
    {title: "Food Business Group", onClick: () => router.push("https://foodbusinessgroup.vercel.app/"), manualOnClick: true}

]

const proWorks = (router) => [
    "Kidz-n-Motion",
    {title: "Kidz-n-Motion Website", onClick: () => router.push("https://kidz-n-motion.app/"), manualOnClick: true},
    "IEEE",
    "EventHub",
]


export {
    proWorks,
    onGoing
}