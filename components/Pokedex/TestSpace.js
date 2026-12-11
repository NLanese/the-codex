import React, { useEffect, useMemo, useState } from "react";
import { OstrichButton, OstrichTabBar } from "@ostrich_development/ostrich-components";
import { buttonProps, cardStyle, SectionHeading, SectionLabel, Types, TypeBadge, ink, inkSoft, violet, lime, muted, text, line, card, wash, font } from "./pokedexTheme";
import SearchPicker from "./SearchPicker";
import StatPlanner from "./StatPlanner";
import ItemPicker from "./ItemPicker";
import { MenuDropDown, battleForms, SWITCHED_TO } from "./FormSwitcher";
import {
    DEFAULT_BUILD, MOVESET_SIZE, MOVE_TYPE_ORDER, TERRAINS, FieldPicker, StatStages, CountBox, CategoryBadge,
} from "./PokemonModal";
import { spriteUrl, displayName, chosenAbility, chosenItem, capitalize, CHAMPIONS_MOVE_BIT } from "../../constants/projects/pokedex/dexData";
import { championsStats, NATURES } from "../../constants/projects/pokedex/statMath";
import { WEATHERS, METRONOME_STEPS, countRange, damageSummary, healAmount, moveTypeWith, moveForUser, recoilDamage, isGrounded, isResistBerry } from "../../constants/projects/pokedex/damageCalc";
import { turnsToKO } from "../../constants/projects/pokedex/turnsToKO";

// The Test Space tab: two Pokémon side by side with the battle conditions between them.
// Each learned move shows the damage it does to the other Pokémon.
//
// A side: { slug, build, boosts, counts ({ moveSlug: number } for moves like Beat Up) }
// Terrain Seeds: used up as soon as their terrain is on, raising one stat a stage
const SEEDS = {
    electricseed: { terrain: "electric", stat: "def" },
    grassyseed: { terrain: "grassy", stat: "def" },
    mistyseed: { terrain: "misty", stat: "spd" },
    psychicseed: { terrain: "psychic", stat: "spd" },
}
// The seed this Pokémon used, or null
const usedSeed = (item, terrain) => (item && SEEDS[item.id]?.terrain === terrain ? { item, ...SEEDS[item.id] } : null)
// Stat stages with a used seed's boost added (stages run from -6 to +6)
const withSeed = (boosts, seed) => (seed ? { ...boosts, [seed.stat]: Math.min(6, (boosts[seed.stat] || 0) + 1) } : boosts)

const emptySide = () => ({ slug: null, build: DEFAULT_BUILD, boosts: {}, counts: {}, shiftedType: null })

// The Pokémon's type right now: Soaked (Water) or Neutralized (Normal) first, then a Protean/Libero
// Pokémon's picked type, otherwise its own
function currentTypes(p, ability, side, conditions) {
    if (conditions.soaked) return ["water"]
    if (conditions.neutralized) return ["normal"]
    if (side.shiftedType && TYPE_SHIFTERS.has(String(ability).replace(/-/g, ""))) return [side.shiftedType]
    return p.types
}
// Each side's conditions: its screens, when it moved, burn, paralysis or poison, an ally's Friend Guard or
// Helping Hand, and
// whether it's hidden mid-Dive, Dig or Fly
const SIDE_CONDITIONS = [
    ["crit", "Critical hit"],   // this side's moves land critical hits
    ["reflect", "Reflect"], ["lightScreen", "Light Screen"], ["auroraVeil", "Aurora Veil"],
    ["movedFirst", "Moved first"], ["movedLast", "Moved last"], ["burned", "Burned"], ["paralyzed", "Is paralyzed"], ["poisoned", "Poisoned"],
    ["friendGuard", "Friendguarded"],   // an ally with Friend Guard (Maushold): ¾ damage taken
    ["helpingHand", "Helping Handed"],   // an ally's Helping Hand: this side's moves have 1.5× power
    ["underwater", "Underwater"], ["underground", "Underground"], ["airborne", "Airborne"],   // mid-Dive, Dig, Fly
    ["soaked", "Soaked"], ["neutralized", "Neutralized"],   // its type is now pure Water / pure Normal
]
// Conditions that can't be on together: ticking one unticks the others in its group
const EXCLUSIVE = [["movedFirst", "movedLast"], ["burned", "paralyzed", "poisoned"], ["underwater", "underground", "airborne"], ["soaked", "neutralized"]]
// Protean and Libero change the Pokémon's type: they get a Type picker, and STAB follows the type picked
const TYPE_SHIFTERS = new Set(["protean", "libero"])
const othersOff = (key) => Object.fromEntries((EXCLUSIVE.find((g) => g.includes(key)) || []).filter((k) => k !== key).map((k) => [k, false]))
const SIDE_NAMES = ["Pokémon 1", "Pokémon 2"]

// Everything set up here is remembered in this browser, so it's still there after switching tabs or reloading
const SAVE_KEY = "codex-pokedex-testspace-v1"
function loadSaved(dex) {
    try {
        return cleanSaved(JSON.parse(window.localStorage.getItem(SAVE_KEY)) || {}, dex)
    } catch {
        return cleanSaved({}, dex)
    }
}

// Keeps only what still makes sense (Pokémon, moves and options that exist), filling in the rest
function cleanSaved(saved, dex) {
    const obj = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {})
    const has = (options, key) => typeof key === "string" && Object.prototype.hasOwnProperty.call(options, key)
    const side = (raw) => {
        const r = obj(raw)
        if (!dex.bySlug.has(r.slug)) return emptySide()
        const b = obj(r.build)
        const sp = Array.isArray(b.sp) && b.sp.length === 6 && b.sp.every((n) => Number.isFinite(n) && n >= 0) ? b.sp : DEFAULT_BUILD.sp
        const moveSlugs = new Set(dex.moves.map((m) => m.slug))
        const moves = (Array.isArray(b.moves) ? b.moves : []).filter((m) => moveSlugs.has(m)).slice(0, MOVESET_SIZE)
        const boosts = Object.fromEntries(Object.entries(obj(r.boosts)).filter(([, n]) => Number.isInteger(n) && n >= -6 && n <= 6))
        const counts = Object.fromEntries(Object.entries(obj(r.counts)).filter(([, n]) => Number.isFinite(n)))
        return {
            slug: r.slug,
            build: {
                nature: NATURES.some((n) => n.name === b.nature) ? b.nature : DEFAULT_BUILD.nature,
                sp,
                ability: typeof b.ability === "string" ? b.ability : null,
                item: typeof b.item === "string" ? b.item : null,
                moves,
            },
            boosts,
            counts,
            shiftedType: MOVE_TYPE_ORDER.includes(r.shiftedType) ? r.shiftedType : null,
        }
    }
    const f = obj(saved.field)
    const conditions = (raw) => Object.fromEntries(SIDE_CONDITIONS.map(([key]) => [key, obj(raw)[key] === true]))
    const sides = Array.isArray(saved.sides) ? saved.sides : []
    const screens = Array.isArray(saved.screens) ? saved.screens : []
    return {
        sides: [side(sides[0]), side(sides[1])],
        field: {
            weather: has(WEATHERS, f.weather) ? f.weather : null,
            terrain: has(TERRAINS, f.terrain) ? f.terrain : null,
            doubles: f.doubles === true, gravity: f.gravity === true, wonderRoom: f.wonderRoom === true, magicRoom: f.magicRoom === true,
        },
        screens: [conditions(screens[0]), conditions(screens[1])],
        mobileSide: saved.mobileSide === 1 ? 1 : 0,
        conditionsSide: saved.conditionsSide === 1 ? 1 : 0,
    }
}

// Puts a Pokémon with its build (nature, stat points, ability, item, moves) into the Test Space, for the
// Team Collector's "Bring to Test Space". It goes into the first empty side, or Pokémon 1 if both are taken.
export function bringToTestSpace(dex, slug, build) {
    const saved = loadSaved(dex)
    const side = !saved.sides[0].slug ? 0 : !saved.sides[1].slug ? 1 : 0
    saved.sides[side] = cleanSaved({ sides: [{ slug, build }] }, dex).sides[0]
    saved.mobileSide = side
    try {
        window.localStorage.setItem(SAVE_KEY, JSON.stringify(saved))
    } catch {}
    return side
}

export default function TestSpace({ dex, isMobile }) {
    const [saved] = useState(() => loadSaved(dex))
    const [sides, setSides] = useState(saved.sides)
    const [field, setField] = useState(saved.field)
    const [screens, setScreens] = useState(saved.screens)   // screens[i]: side i's conditions (SIDE_CONDITIONS keys)
    const [mobileSide, setMobileSide] = useState(saved.mobileSide)   // phones: the side being shown
    const [conditionsSide, setConditionsSide] = useState(saved.conditionsSide)   // the side whose conditions are showing
    useEffect(() => {
        try {
            window.localStorage.setItem(SAVE_KEY, JSON.stringify({ sides, field, screens, mobileSide, conditionsSide }))
        } catch {}
    }, [sides, field, screens, mobileSide, conditionsSide])
    const setSide = (i, change) => setSides((all) => all.map((s, j) => (j === i ? { ...s, ...change } : s)))
    // Megas and battle forms (Blade Aegislash, Hangry Morpeko...) are left out of the search; each
    // side switches to them with the Form dropdown
    const pokemonOptions = useMemo(() => dex.pokemon.filter((p) => !p.isMega && !SWITCHED_TO.has(p.slug)).map((p) => ({ value: p.slug, label: p.label })), [dex])

    // Each side as the damage calculator sees it
    const battlers = sides.map((s, i) => {
        const p = s.slug && dex.bySlug.get(s.slug)
        if (!p) return null
        const ability = dex.abilities[chosenAbility(p, dex, s.build)]?.slug
        // Magic Room: held items do nothing (seeds don't trigger either)
        const item = field.magicRoom ? null : chosenItem(p, dex, s.build)
        const seed = usedSeed(item, field.terrain)
        return {
            p,
            slug: p.slug,
            types: currentTypes(p, ability, s, screens[i]),
            base: p.base,
            boosts: withSeed(s.boosts, seed),
            stats: championsStats(p.base, s.build.sp, s.build.nature),
            ability,
            item: seed ? null : item?.id,   // a used seed is gone
            megaStone: !!p.isMega,   // a Mega holds its Mega Stone, which Knock Off can't remove
            disguised: p.slug === "mimikyu-disguised" && ability === "disguise",   // its Disguise takes the first hit
            seed,
            burned: !!screens[i].burned,
            paralyzed: !!screens[i].paralyzed,
            poisoned: !!screens[i].poisoned,
            helpingHand: !!screens[i].helpingHand,
            crit: !!screens[i].crit,
            order: screens[i].movedFirst ? "first" : screens[i].movedLast ? "last" : null,
        }
    })

    // Side i's move: whether it gets STAB, the damage it does to the other side, its recoil and the
    // turns to KO (summary is null without another Pokémon). STAB uses the move's type after the ability
    // (Pixilate, Liquid Voice...) and the weather (Weather Ball).
    const damageOf = (i, move) => {
        const attacker = battlers[i]
        if (!attacker) return null
        const defender = battlers[1 - i]
        const options = {
            doubles: field.doubles, weather: field.weather, terrain: field.terrain, gravity: field.gravity, wonderRoom: field.wonderRoom,
            screens: screens[1 - i], count: sides[i].counts[move.slug],
        }
        const summary = defender ? damageSummary(attacker, defender, move, options) : null
        const type = summary?.type || moveTypeWith(attacker.ability, moveForUser(attacker, move))
        const recoil = summary ? recoilDamage(attacker, move, summary) : null
        const heal = healAmount(attacker, defender, move, summary, field.weather)
        return {
            summary, recoil, heal, type, hasTarget: !!defender,
            range: countRange(move.slug, attacker),   // hits of a multi-hit move (Skill Link narrows it), or Beat Up's count...
            stab: move.cat !== "status" && attacker.types.includes(type),
            ttk: summary ? estimateTurns(attacker, defender, move, options, summary) : null,
        }
    }

    // Turns to KO with the lowest and highest rolls. A resist berry or Multiscale only softens the first
    // hit, and Knock Off only gets its item boost once, so the hits after it are worked out without them.
    const estimateTurns = (attacker, defender, move, options, summary) => {
        if (summary.missed || summary.effectiveness === 0 || !summary.max) return null
        const shield = ["multiscale", "shadow-shield"].includes(defender.ability)
        const berry = isResistBerry(defender.item)
        // Knock Off: the item (and Knock Off's boost for it) is gone after the first hit, unless Sticky Hold
        const knocksOff = move.slug === "knock-off" && !!defender.item && !defender.megaStone && defender.ability !== "sticky-hold"
        // Disguise: only the first hit is soaked up; it's busted for the rest
        const disguise = !!summary.disguise
        const laterTarget = shield || berry || knocksOff || disguise
            ? { ...defender, item: berry || knocksOff ? null : defender.item, ability: shield ? null : defender.ability, disguised: false }
            : defender
        // Metronome: each use in a row does 20% more (up to 2×), so every later turn hits harder
        const metronome = attacker.item === "metronome"
        const later = metronome
            ? Array.from({ length: METRONOME_STEPS - 1 }, (_, k) => damageSummary({ ...attacker, metronomeUses: k + 1 }, laterTarget, move, options))
            : laterTarget === defender ? summary : damageSummary(attacker, laterTarget, move, options)
        const sideOf = screens[battlers.indexOf(defender)]
        const target = {
            hp: defender.stats[0], types: defender.types, item: defender.item, ability: defender.ability,
            burned: !!sideOf.burned, poisoned: !!sideOf.poisoned, paralyzed: !!sideOf.paralyzed, grounded: isGrounded(defender, field.gravity),
        }
        const run = (roll) => turnsToKO({
            target, first: summary[roll], later: Array.isArray(later) ? later.map((l) => l[roll]) : later[roll], hits: summary.hits || 1,
            field: { weather: field.weather, terrain: field.terrain }, superEffective: summary.effectiveness > 1, knocksOff,
        })
        return { fast: run("max"), slow: run("min") }
    }

    const sideColumn = (i) => (
        <Combatant
            key={i}
            title={SIDE_NAMES[i]}
            dex={dex}
            side={sides[i]}
            options={pokemonOptions}
            onPick={(slug) => setSides((all) => all.map((s, j) => (j === i ? { ...emptySide(), slug } : s)))}
            onClear={() => setSides((all) => all.map((s, j) => (j === i ? emptySide() : s)))}
            onChange={(change) => setSide(i, change)}
            damageOf={(move) => damageOf(i, move)}
            types={battlers[i]?.types}
            seed={battlers[i]?.seed}
            itemsOff={field.magicRoom}
        />
    )

    // Tab names for the two sides; the same Pokémon on both sides gets numbered so the tabs stay apart
    // A Mega goes by its name without "Mega" here: "Garchomp", "Charizard", "Tatsugiri (Droopy)"
    const tabName = (p) => {
        if (!p.isMega) return displayName(p)
        const form = (p.form || "").replace(/\bMega( [XYZ])?\b/, "").trim()
        return form ? `${p.name} (${form})` : p.name
    }
    const names = [0, 1].map((i) => (battlers[i] ? tabName(battlers[i].p) : SIDE_NAMES[i]))
    const sideTitle = (i) => (names[0] === names[1] ? `${names[i]} (${i + 1})` : names[i])

    const conditions = (
        <div style={{ ...cardStyle, padding: 16, display: "flex", flexDirection: "column", gap: 4 }}>
            <SectionHeading>Conditions</SectionHeading>
            <SectionLabel>Field</SectionLabel>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <FieldPicker options={WEATHERS} none="No weather" value={field.weather} onChange={(weather) => setField((f) => ({ ...f, weather }))} />
                <FieldPicker options={TERRAINS} none="No terrain" value={field.terrain} onChange={(terrain) => setField((f) => ({ ...f, terrain }))} />
                <div style={chipGrid}>
                    <Check label="Doubles" on={field.doubles} onToggle={() => setField((f) => ({ ...f, doubles: !f.doubles }))} />
                    <Check label="Gravity" on={field.gravity} onToggle={() => setField((f) => ({ ...f, gravity: !f.gravity }))} />
                    <Check label="Wonder Room" on={field.wonderRoom} onToggle={() => setField((f) => ({ ...f, wonderRoom: !f.wonderRoom }))} />
                    <Check label="Magic Room" on={field.magicRoom} onToggle={() => setField((f) => ({ ...f, magicRoom: !f.magicRoom }))} />
                </div>
            </div>
            <SectionLabel>Each side</SectionLabel>
            <SideTabs titles={[sideTitle(0), sideTitle(1)]} active={conditionsSide} onPick={setConditionsSide} />
            <div style={{ ...chipGrid, marginTop: 10 }}>
                {SIDE_CONDITIONS.map(([key, label]) => (
                    <Check
                        key={key}
                        label={label}
                        on={!!screens[conditionsSide][key]}
                        onToggle={() => setScreens((all) => all.map((s, j) => (j === conditionsSide ? { ...s, ...(s[key] ? {} : othersOff(key)), [key]: !s[key] } : s)))}
                    />
                ))}
            </div>
        </div>
    )

    // Phones: one Pokémon at a time with a tab bar to switch, then the conditions
    if (isMobile) {
        return (
            <div style={{ display: "flex", flexDirection: "column", gap: 16, fontFamily: font, color: text }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <SideTabs titles={[sideTitle(0), sideTitle(1)]} active={mobileSide} onPick={setMobileSide} />
                    {sideColumn(mobileSide)}
                </div>
                {conditions}
            </div>
        )
    }

    return (
        <div style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) minmax(240px, 280px) minmax(0, 1fr)",
            gap: 16,
            alignItems: "start",
            fontFamily: font,
            color: text,
        }}>
            {sideColumn(0)}
            {conditions}
            {sideColumn(1)}
        </div>
    )
}

const fieldStyle = { width: "100%", minWidth: 0, minHeight: 34 }

// A small label beside its control
function Labeled({ label, children }) {
    return (
        <div style={{ display: "grid", gridTemplateColumns: "52px minmax(0, 1fr)", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: muted }}>{label}</span>
            <div style={{ minWidth: 0 }}>{children}</div>
        </div>
    )
}

// Picking a side, styled like the section titles: the chosen side in colour with the accent bar, the
// other greyed out. Pokémon 1 sits on the left with its bar on the left; Pokémon 2 on the right with its
// bar on the right. Ostrich's tab bar styles every tab alike, so each side is its own one-tab bar.
function SideTabs({ titles, active, onPick }) {
    return (
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, minWidth: 0 }}>
            {[0, 1].map((i) => {
                const bar = i === 0 ? "borderLeft" : "borderRight"
                return (
                    <OstrichTabBar
                        key={i}
                        noShadow
                        isManuallyActive
                        manualActiveTabTitle={active === i ? titles[i] : ""}
                        tabs={[{ title: titles[i], onClick: () => onPick(i) }]}
                        style={{ flex: "0 1 auto", width: "auto", minWidth: 0, backgroundColor: "transparent", border: "none", boxShadow: "none", padding: 0, margin: 0 }}
                        tabStyle={{
                            flex: "0 1 auto", minWidth: 0, height: 20, padding: i === 0 ? "0 0 0 8px" : "0 8px 0 0", margin: 0,
                            // Each side set on its own (a "border" shorthand here can override the accent line)
                            backgroundColor: "transparent", borderTop: "none", borderBottom: "none",
                            [i === 0 ? "borderRight" : "borderLeft"]: "none", [bar]: `4px solid ${line}`, borderRadius: 2,
                            display: "flex", alignItems: "center", justifyContent: i === 0 ? "flex-start" : "flex-end", boxSizing: "border-box",
                        }}
                        hoverTabStyle={{ backgroundColor: "transparent" }}
                        activeTabStyle={{ backgroundColor: "transparent", [bar]: `4px solid ${violet}` }}
                        labelStyle={{
                            fontFamily: font, fontSize: 12, fontWeight: 800, letterSpacing: 1.3, textTransform: "uppercase", color: "#a9adc0",
                            margin: 0, padding: 0, lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                        }}
                        hoverLabelStyle={{ color: muted }}
                        activeLabelStyle={{ color: inkSoft }}
                    />
                )
            })}
        </div>
    )
}

// Conditions sit two to a row
const chipGrid = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 6 }

// A condition as a rounded box you click to turn on (filled) or off (outlined)
function Check({ label, on, onToggle }) {
    const look = buttonProps(on ? "dark" : "light", { width: "100%", height: "100%", minHeight: 36, padding: "6px 8px", fontSize: 12, borderRadius: 10, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center" })
    return (
        <OstrichButton
            {...look}
            labelStyle={{ ...look.labelStyle, color: on ? lime : text, whiteSpace: "normal", textAlign: "center", lineHeight: 1.2 }}
            label={label}
            aria-pressed={on}
            onClick={onToggle}
        />
    )
}

// One side: search for a Pokémon, then its picture, name, form, ability and item, its moves, stat stages, and stat points
function Combatant({ title, dex, side, options, onPick, onClear, onChange, damageOf, types, seed, itemsOff }) {
    const p = side.slug ? dex.bySlug.get(side.slug) : null
    const build = side.build
    const setBuild = (b) => onChange({ build: b })

    const moveset = (build.moves || []).map((slug) => dex.moves.findIndex((m) => m.slug === slug)).filter((i) => i >= 0)
    const setMoveset = (indexes) => setBuild({ ...build, moves: indexes.map((i) => dex.moves[i].slug) })

    // The Pokémon Champions-legal moves this Pokémon learns, for the Add move search
    const moveOptions = useMemo(() => {
        if (!p) return []
        const legal = new Set(p.moves.filter(([, bits]) => bits & CHAMPIONS_MOVE_BIT).map(([idx]) => idx))
        return [...legal].map((idx) => ({ value: idx, label: dex.moves[idx]?.name })).filter((o) => o.label).sort((x, y) => x.label.localeCompare(y.label))
    }, [p, dex])
    const ability = p ? chosenAbility(p, dex, build) : null
    // Form: the base Pokémon and its Megas, weather forms, or battle forms (regional and other forms
    // are picked in the search)
    const forms = p ? battleForms(dex, p, { swaps: true }) : []

    return (
        <div style={{ ...cardStyle, padding: 16, display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
            <SectionHeading>{title}</SectionHeading>
            <SearchPicker options={options} onPick={onPick} placeholder="Search Pokémon..." prefixOnly style={{ marginTop: 6 }} />

            {p && (
                <>
                    {/* Left: picture, name and types. Right: the × to clear, then form, ability and item */}
                    <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginTop: 10 }}>
                        <div style={{ flex: "0 0 128px", minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                            <img src={spriteUrl(p, true)} alt="" width={112} height={112} style={{ objectFit: "contain" }} />
                            <span style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.15, overflowWrap: "anywhere" }}>{displayName(p)}</span>
                            <Types types={types || p.types} small />
                        </div>
                        <div style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                            <OstrichButton
                                {...buttonProps("ghost", { alignSelf: "flex-end", padding: "2px 8px", fontSize: 16 })}
                                label="✕"
                                aria-label={`Clear ${title}`}
                                onClick={onClear}
                            />
                            <Labeled label="Form">
                                {forms.length > 1 ? (
                                    <MenuDropDown
                                        label={displayName(p)}
                                        options={forms.map((f) => displayName(f))}
                                        onPick={(i) => forms[i].slug !== p.slug && onChange({ slug: forms[i].slug, build: { ...build, ability: null } })}
                                        style={fieldStyle}
                                    />
                                ) : (
                                    <span style={{ fontSize: 13, color: muted }}>No other forms</span>
                                )}
                            </Labeled>
                            <Labeled label="Ability">
                                <MenuDropDown
                                    label={dex.abilities[ability]?.name || "Ability"}
                                    options={p.abilities.map(([a]) => dex.abilities[a]?.name || "?")}
                                    onPick={(i) => setBuild({ ...build, ability: dex.abilities[p.abilities[i][0]]?.slug })}
                                    style={fieldStyle}
                                />
                            </Labeled>
                            {TYPE_SHIFTERS.has(String(dex.abilities[ability]?.slug).replace(/-/g, "")) && (
                                <Labeled label="Type">
                                    <MenuDropDown
                                        label={side.shiftedType ? capitalize(side.shiftedType) : `Original (${p.types.map(capitalize).join("/")})`}
                                        options={[`Original (${p.types.map(capitalize).join("/")})`, ...MOVE_TYPE_ORDER.map(capitalize)]}
                                        onPick={(i) => onChange({ shiftedType: i === 0 ? null : MOVE_TYPE_ORDER[i - 1] })}
                                        style={fieldStyle}
                                    />
                                </Labeled>
                            )}
                            <Labeled label="Item">
                                {p.isMega ? (
                                    <span style={{ fontSize: 13, color: muted }}>Holds its Mega Stone</span>
                                ) : (
                                    <>
                                        <ItemPicker dex={dex} item={chosenItem(p, dex, build)} onChange={(item) => setBuild({ ...build, item })} />
                                        {seed && <div style={{ marginTop: 6, fontSize: 13, fontWeight: 700, color: SEED_COLOR }}>{seed.item.name} used!</div>}
                                        {itemsOff && chosenItem(p, dex, build) && (
                                            <div style={{ marginTop: 6, fontSize: 13, fontWeight: 700, color: muted }}>No effect in Magic Room</div>
                                        )}
                                    </>
                                )}
                            </Labeled>
                        </div>
                    </div>

                    <SectionLabel>Moveset ({moveset.length}/{MOVESET_SIZE})</SectionLabel>
                    {moveset.length === 0 && <div style={{ fontSize: 13, color: muted }}>No moves yet.</div>}
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {moveset.map((idx) => {
                            const move = dex.moves[idx]
                            return (
                                <MoveRow
                                    key={idx}
                                    move={move}
                                    damage={damageOf(move)}
                                    count={side.counts[move.slug]}
                                    onCount={(n) => onChange({ counts: { ...side.counts, [move.slug]: n } })}
                                    onRemove={() => setMoveset(moveset.filter((i) => i !== idx))}
                                />
                            )
                        })}
                    </div>

                    <SectionLabel>Stat stages</SectionLabel>
                    {/* The move search on the left, stat stages on the right; the stages drop below on narrow screens */}
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "12px 16px" }}>
                        <div style={{ flex: "1 1 140px", minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: muted }}>Add move</span>
                            {moveOptions.length === 0 ? (
                                <span style={{ fontSize: 13, color: muted }}>No Pokémon Champions moves</span>
                            ) : moveset.length < MOVESET_SIZE ? (
                                <SearchPicker
                                    options={moveOptions}
                                    selected={moveset}
                                    onPick={(idx) => !moveset.includes(idx) && setMoveset([...moveset, idx])}
                                    placeholder="Search moves..."
                                />
                            ) : (
                                <span style={{ fontSize: 13, color: muted }}>Moveset full ({MOVESET_SIZE}/{MOVESET_SIZE})</span>
                            )}
                        </div>
                        {/* Shows the stages with a used seed's boost; what's saved is the stages without it */}
                        <StatStages
                            stages={withSeed(side.boosts, seed)}
                            onChange={(shown) => onChange({ boosts: seed ? { ...shown, [seed.stat]: Math.max(-6, (shown[seed.stat] || 0) - 1) } : shown })}
                        />
                    </div>

                    <div style={{ marginTop: 8 }}>
                        <StatPlanner base={p.base} build={build} onChange={setBuild} />
                    </div>
                </>
            )}
        </div>
    )
}

// One learned move: name, type and category, then its damage to the other Pokémon on the right
function MoveRow({ move, damage, count, onCount, onRemove }) {
    const r = damage?.summary
    const range = (a, b, unit = "") => (a === b ? `${a}${unit}` : `${a}–${b}${unit}`)
    let result = null
    if (damage?.hasTarget) {
        if (move.cat === "status") result = <span style={{ color: muted }}>—</span>
        else if (!r) result = <span style={{ color: muted }}>Varies</span>
        else if (r.effectiveness === 0) result = <span style={{ color: muted, fontWeight: 700 }}>No effect</span>
        else {
            result = (
                <>
                    <span style={{ fontWeight: 800, fontSize: 14 }}>{range(r.minPct, r.maxPct, "%")}</span>
                    <span style={{ fontSize: 12, color: muted }}>{range(r.min, r.max)}{r.blocked ? " · blocked" : r.missed ? " · misses" : r.disguise ? " · breaks Disguise" : ""}{r.spreadHit ? " · spread" : ""}{r.hits > 1 ? ` · ${r.hits} hits` : ""}</span>
                </>
            )
        }
    }
    return (
        <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 6px 8px 10px", border: `1px solid ${line}`, borderRadius: 8, backgroundColor: card }}>
            {/* The move and its tags on the left; recoil and damage on the right, wrapping under the move when the row is narrow */}
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 10px" }}>
                <div style={{ flex: "1 1 120px", minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{move.name}</span>
                        {damage?.stab && <Token>STAB</Token>}
                    </span>
                    <span style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {move.type && <TypeBadge type={damage?.type || move.type} small />}
                        <CategoryBadge cat={move.cat} />
                        {r && EFFECTIVENESS[r.effectiveness] && <Token {...EFFECTIVENESS[r.effectiveness]} />}
                        {damage?.ttk && (
                            <Hint text="Estimated Time to Knockout">
                                <Token bg={wash} fg={text}>eTTK {turnsLabel(damage.ttk)}</Token>
                            </Hint>
                        )}
                    </span>
                    {damage?.range && <CountBox slug={move.slug} range={damage.range} value={Math.min(damage.range.max, Math.max(damage.range.min, count ?? damage.range.start))} onChange={onCount} />}
                </div>
                <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
                    {damage?.recoil && (
                        <div title="Damage the user takes" style={{ ...numbers, minWidth: 70 }}>
                            <span style={{ fontSize: 14, color: RECOIL_COLOR }}>
                                <span style={{ fontSize: 12, fontWeight: 600 }}>Recoil </span>
                                <span style={{ fontWeight: 800 }}>{range(damage.recoil.minPct, damage.recoil.maxPct, "%")}</span>
                            </span>
                            <span style={{ fontSize: 12, color: muted }}>{range(damage.recoil.min, damage.recoil.max)}</span>
                        </div>
                    )}
                    {damage?.heal && (
                        <div title={damage.heal.ooze ? "Liquid Ooze: the user loses this instead" : "HP the user gets back"} style={{ ...numbers, minWidth: 70 }}>
                            <span style={{ fontSize: 14, color: damage.heal.ooze ? RECOIL_COLOR : HEAL_COLOR }}>
                                <span style={{ fontSize: 12, fontWeight: 600 }}>{damage.heal.ooze ? "Liquid Ooze " : "Heals "}</span>
                                <span style={{ fontWeight: 800 }}>{range(damage.heal.minPct, damage.heal.maxPct, "%")}</span>
                            </span>
                            <span style={{ fontSize: 12, color: muted }}>{range(damage.heal.min, damage.heal.max)}</span>
                        </div>
                    )}
                    {result && <div style={{ ...numbers, minWidth: 88 }}>{result}</div>}
                </div>
            </div>
            <OstrichButton {...buttonProps("ghost", { padding: "2px 8px", fontSize: 14 })} label="×" aria-label={`Unlearn ${move.name}`} onClick={onRemove} />
        </div>
    )
}

const RECOIL_COLOR = "#c2410c"
// "2", "2–3", or "10+" when it can't KO within the turns counted
const turnsLabel = ({ fast, slow }) => {
    const show = (n) => (n == null ? "10+" : String(n))
    return fast === slow ? show(fast) : `${show(fast)}–${show(slow)}`
}
const SEED_COLOR = "#1f7a4a"
const HEAL_COLOR = SEED_COLOR
// A right-aligned % with the HP number underneath
const numbers = { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2, textAlign: "right", whiteSpace: "nowrap" }

// Effectiveness tokens by multiplier (neutral hits get none; immune shows "No effect" instead)
const EFFECTIVENESS = {
    4: { children: "4x", title: "Extremely effective", bg: "#1f7a4a", fg: "white" },
    2: { children: "2x", title: "Super effective", bg: "#d6f5e3", fg: "#1f7a4a" },
    0.5: { children: "0.5x", title: "Resisted", bg: "#fde7d2", fg: "#a5520f" },
    0.25: { children: "0.25x", title: "Mostly ineffective", bg: "#c2410c", fg: "white" },
}

// A small dark label that pops up above its child on hover, keyboard focus, or a tap
function Hint({ text: label, children }) {
    const [open, setOpen] = useState(false)
    const touched = React.useRef(false)   // the last press was a finger (touch also fires mouse events)
    return (
        <span
            tabIndex={0}
            aria-label={label}
            // Mouse: hover. Keyboard: focus. Touch: tap to open and close (a tap also focuses, which mustn't count).
            onPointerDown={(e) => { touched.current = e.pointerType !== "mouse" }}
            onMouseEnter={() => !touched.current && setOpen(true)}
            onMouseLeave={() => !touched.current && setOpen(false)}
            onFocus={(e) => e.currentTarget.matches(":focus-visible") && setOpen(true)}
            onBlur={() => setOpen(false)}
            onClick={() => touched.current && setOpen((o) => !o)}
            style={{ position: "relative", display: "inline-flex", cursor: "help", outline: "none" }}
        >
            {children}
            {open && (
                <span role="tooltip" style={{
                    position: "absolute", bottom: "calc(100% + 7px)", left: "50%", transform: "translateX(-50%)", zIndex: 30,
                    padding: "6px 10px", borderRadius: 8, backgroundColor: ink, color: "white", boxShadow: "0 4px 14px rgba(17, 1, 59, 0.25)",
                    fontFamily: font, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap", pointerEvents: "none",
                }}>
                    {label}
                    <span aria-hidden style={{
                        position: "absolute", top: "100%", left: "50%", transform: "translateX(-50%)",
                        borderLeft: "5px solid transparent", borderRight: "5px solid transparent", borderTop: `5px solid ${ink}`,
                    }} />
                </span>
            )}
        </span>
    )
}

// A tag beside the move's type and category, in the same style (STAB, effectiveness)
function Token({ children, title, bg = ink, fg = lime }) {
    return (
        <span title={title} style={{ display: "inline-block", padding: "2px 7px", borderRadius: 6, fontSize: 11, fontWeight: 700, backgroundColor: bg, color: fg, whiteSpace: "nowrap" }}>
            {children}
        </span>
    )
}
