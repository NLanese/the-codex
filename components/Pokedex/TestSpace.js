import React, { useMemo, useState } from "react";
import { OstrichButton, OstrichSelectionBox, OstrichTabBar } from "@ostrich_development/ostrich-components";
import { buttonProps, tabBarProps, cardStyle, SectionHeading, SectionLabel, Types, ink, muted, text, card, font } from "./pokedexTheme";
import SearchPicker from "./SearchPicker";
import StatPlanner from "./StatPlanner";
import ItemPicker from "./ItemPicker";
import { MenuDropDown } from "./FormSwitcher";
import {
    DEFAULT_BUILD, MOVESET_SIZE, TERRAINS, FieldPicker, Moveset, StatStages, CountBox, TestResult,
} from "./PokemonModal";
import { spriteUrl, displayName, chosenAbility, chosenItem } from "../../constants/projects/pokedex/dexData";
import { championsStats } from "../../constants/projects/pokedex/statMath";
import { WEATHERS, COUNTED_MOVES } from "../../constants/projects/pokedex/damageCalc";

// The Test Space tab: two Pokémon side by side with the battle conditions between them,
// and the damage each one's selected move does to the other.
//
// A side: { slug, build, boosts, moveIdx (the selected move's index in dex.moves), count }
const emptySide = () => ({ slug: null, build: DEFAULT_BUILD, boosts: {}, moveIdx: null, count: null })
// Each side's conditions: its screens, then when it moved and whether it's burned
const SIDE_CONDITIONS = [
    ["reflect", "Reflect"], ["lightScreen", "Light Screen"], ["auroraVeil", "Aurora Veil"],
    ["movedFirst", "Moved first"], ["movedLast", "Moved last"], ["burned", "Is burned"],
]
const ORDER_OPPOSITE = { movedFirst: "movedLast", movedLast: "movedFirst" }
const SIDE_NAMES = ["Pokémon 1", "Pokémon 2"]

export default function TestSpace({ dex, isMobile }) {
    const [sides, setSides] = useState([emptySide(), emptySide()])
    const [field, setField] = useState({ weather: null, terrain: null, doubles: false })
    const [screens, setScreens] = useState([{}, {}])   // screens[i]: side i's conditions (SIDE_CONDITIONS keys)
    const [attacking, setAttacking] = useState(null)    // the side whose attack is being shown
    const [mobileSide, setMobileSide] = useState(0)     // phones: the side being shown
    const setSide = (i, change) => setSides((all) => all.map((s, j) => (j === i ? { ...s, ...change } : s)))
    // Megas are left out of the search; each side switches to its Mega with the Form dropdown
    const pokemonOptions = useMemo(() => dex.pokemon.filter((p) => !p.isMega).map((p) => ({ value: p.slug, label: p.label })), [dex])

    // Each side as the damage calculator sees it
    const battlers = sides.map((s, i) => {
        const p = s.slug && dex.bySlug.get(s.slug)
        if (!p) return null
        return {
            p,
            slug: p.slug,
            types: p.types,
            base: p.base,
            boosts: s.boosts,
            stats: championsStats(p.base, s.build.sp, s.build.nature),
            ability: dex.abilities[chosenAbility(p, dex, s.build)]?.slug,
            item: chosenItem(p, dex, s.build)?.id,
            burned: !!screens[i].burned,
            order: screens[i].movedFirst ? "first" : screens[i].movedLast ? "last" : null,
        }
    })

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
        />
    )

    const conditions = (
        <div style={{ ...cardStyle, padding: 16, display: "flex", flexDirection: "column", gap: 4 }}>
            <SectionHeading>Conditions</SectionHeading>
            <SectionLabel>Field</SectionLabel>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <FieldPicker options={WEATHERS} none="No weather" value={field.weather} onChange={(weather) => setField((f) => ({ ...f, weather }))} />
                <FieldPicker options={TERRAINS} none="No terrain" value={field.terrain} onChange={(terrain) => setField((f) => ({ ...f, terrain }))} />
                <Check label="Doubles" on={field.doubles} onToggle={() => setField((f) => ({ ...f, doubles: !f.doubles }))} />
            </div>
            {[0, 1].map((i) => (
                <div key={i}>
                    <SectionLabel>{sides[i].slug ? `${displayName(dex.bySlug.get(sides[i].slug))}'s side` : `${SIDE_NAMES[i]}'s side`}</SectionLabel>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {SIDE_CONDITIONS.map(([key, label]) => (
                            <Check
                                key={key}
                                label={label}
                                on={!!screens[i][key]}
                                // Moved first and Moved last can't both be on
                                onToggle={() => setScreens((all) => all.map((s, j) => (j === i ? { ...s, [key]: !s[key], ...(ORDER_OPPOSITE[key] && !s[key] ? { [ORDER_OPPOSITE[key]]: false } : {}) } : s)))}
                            />
                        ))}
                    </div>
                </div>
            ))}
        </div>
    )

    // Above the conditions: "Attack <other> using <move>" for each side; picking one shows its damage
    const moveOf = (i) => (sides[i].moveIdx != null ? dex.moves[sides[i].moveIdx] : null)
    const canAttack = (i) => !!(battlers[i] && battlers[1 - i] && moveOf(i))
    const showing = attacking != null && canAttack(attacking) ? attacking : null
    const attackPanel = (
        <div style={{ ...cardStyle, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            {showing != null ? (
                <>
                    <TestResult
                        move={moveOf(showing)}
                        attacker={battlers[showing]}
                        target={battlers[1 - showing].p}
                        defender={battlers[1 - showing]}
                        doubles={field.doubles}
                        weather={field.weather}
                        terrain={field.terrain}
                        screens={screens[1 - showing]}
                        count={sides[showing].count ?? undefined}
                    />
                    <OstrichButton {...buttonProps("light")} label="Go back to testing" onClick={() => setAttacking(null)} />
                </>
            ) : (
                [0, 1].map((i) => {
                    if (canAttack(i)) {
                        return (
                            <OstrichButton
                                key={i}
                                {...wrapping(buttonProps("dark", { height: "auto" }))}
                                label={`Attack ${displayName(battlers[1 - i].p)} using ${moveOf(i).name}`}
                                onClick={() => setAttacking(i)}
                            />
                        )
                    }
                    const hint = !battlers[i] ? `Pick ${SIDE_NAMES[i]}.` : !moveOf(i) ? `Select a move for ${displayName(battlers[i].p)}.` : `Pick ${SIDE_NAMES[1 - i]} to attack.`
                    return <div key={i} style={{ fontSize: 13, color: muted, textAlign: "center" }}>{hint}</div>
                })
            )}
        </div>
    )

    // Phones: the attack panel on top, then one Pokémon at a time with a tab bar to switch, then the conditions
    if (isMobile) {
        const names = [0, 1].map((i) => (battlers[i] ? displayName(battlers[i].p) : SIDE_NAMES[i]))
        // The same Pokémon on both sides: number the tabs so they stay apart
        const sideTitle = (i) => (names[0] === names[1] ? `${names[i]} (${i + 1})` : names[i])
        return (
            <div style={{ display: "flex", flexDirection: "column", gap: 16, fontFamily: font, color: text }}>
                {attackPanel}
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <OstrichTabBar
                        {...tabBarProps}
                        tabs={[0, 1].map((i) => ({ title: sideTitle(i), onClick: () => setMobileSide(i) }))}
                        value={sideTitle(mobileSide)}
                    />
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
            <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
                {attackPanel}
                {conditions}
            </div>
            {sideColumn(1)}
        </div>
    )
}

// Long button labels ("Attack Garchomp using Stone Edge") wrap instead of running out of the column
const wrapping = (props) => ({ ...props, labelStyle: { ...props.labelStyle, whiteSpace: "normal", textAlign: "center", lineHeight: 1.3 } })

const fieldStyle = { width: "100%", maxWidth: 260, minHeight: 34 }

// A small label beside its control
function Labeled({ label, children }) {
    return (
        <div style={{ display: "grid", gridTemplateColumns: "52px minmax(0, 1fr)", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: muted }}>{label}</span>
            <div style={{ minWidth: 0 }}>{children}</div>
        </div>
    )
}

// A checkbox row
function Check({ label, on, onToggle }) {
    return (
        <OstrichSelectionBox
            option={label}
            selected={on}
            singleOption={false}
            markerType="box"
            onSelect={onToggle}
            style={{ alignItems: "center" }}
            markerAreaStyle={{ height: "auto" }}
            markerStyle={{ width: 18, height: 18, minWidth: 18, minHeight: 18, margin: 0, padding: 0, borderRadius: 5, borderWidth: 1.5, borderColor: "#b9bfd3", backgroundColor: card }}
            selectedMarkerStyle={{ backgroundColor: ink, borderColor: ink }}
            labelStyle={{ fontFamily: font, fontSize: 13, fontWeight: 600, color: text, margin: 0, paddingLeft: 8 }}
        />
    )
}

// One side: search for a Pokémon, then its picture, name, stat points, ability, item, stat stages and moves
function Combatant({ title, dex, side, options, onPick, onClear, onChange }) {
    const p = side.slug ? dex.bySlug.get(side.slug) : null
    const build = side.build
    const setBuild = (b) => onChange({ build: b })

    const moveset = (build.moves || []).map((slug) => dex.moves.findIndex((m) => m.slug === slug)).filter((i) => i >= 0)
    // When only one move is learned it's selected for testing
    const setMoveset = (indexes) => {
        const change = { build: { ...build, moves: indexes.map((i) => dex.moves[i].slug) } }
        if (indexes.length === 1 && side.moveIdx !== indexes[0]) Object.assign(change, { moveIdx: indexes[0], count: null })
        onChange(change)
    }

    // Every move this Pokémon learns, for the Add move search
    const moveOptions = useMemo(
        () => (p ? [...new Set(p.moves.map(([idx]) => idx))].map((idx) => ({ value: idx, label: dex.moves[idx]?.name })).filter((o) => o.label).sort((x, y) => x.label.localeCompare(y.label)) : []),
        [p, dex]
    )
    const ability = p ? chosenAbility(p, dex, build) : null
    // Form: the base Pokémon and its Megas (regional and other forms are picked in the search)
    const baseSlug = p ? p.slug.replace(/-mega(-.*)?$/, "") : null
    const forms = p ? dex.pokemon.filter((f) => f.slug === baseSlug || (f.isMega && f.slug.startsWith(`${baseSlug}-mega`))) : []
    const move = side.moveIdx != null ? dex.moves[side.moveIdx] : null

    return (
        <div style={{ ...cardStyle, padding: 16, display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
            <SectionHeading>{title}</SectionHeading>
            <SearchPicker options={options} onPick={onPick} placeholder="Search Pokémon..." prefixOnly style={{ marginTop: 6 }} />

            {p && (
                <>
                    <div style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: "10px 14px", alignItems: "flex-start", marginTop: 10 }}>
                        <img src={spriteUrl(p, true)} alt="" width={96} height={96} style={{ objectFit: "contain", flexShrink: 0 }} />
                        <div style={{ flex: "1 1 200px", minWidth: 0, display: "flex", flexDirection: "column", gap: 8, paddingRight: 30 }}>
                            <span style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.15 }}>{displayName(p)}</span>
                            <Types types={p.types} small />
                            <Labeled label="Form">
                                {forms.length > 1 ? (
                                    <MenuDropDown
                                        label={displayName(p)}
                                        options={forms.map((f) => displayName(f))}
                                        onPick={(i) => forms[i].slug !== p.slug && onChange({ slug: forms[i].slug, build: { ...build, ability: null } })}
                                        style={fieldStyle}
                                    />
                                ) : (
                                    <span style={{ fontSize: 13, color: muted }}>No Mega Evolution</span>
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
                            <Labeled label="Item">
                                {p.isMega ? (
                                    <span style={{ fontSize: 13, color: muted }}>Mega Evolutions can't hold an item.</span>
                                ) : (
                                    <div style={{ maxWidth: fieldStyle.maxWidth }}>
                                        <ItemPicker dex={dex} item={chosenItem(p, dex, build)} onChange={(item) => setBuild({ ...build, item })} />
                                    </div>
                                )}
                            </Labeled>
                        </div>
                        <OstrichButton
                            {...buttonProps("ghost", { position: "absolute", top: 0, right: 0, padding: "2px 8px", fontSize: 16 })}
                            label="✕"
                            aria-label={`Clear ${title}`}
                            onClick={onClear}
                        />
                    </div>

                    <StatPlanner base={p.base} build={build} onChange={setBuild} />

                    <SectionLabel>Stat stages</SectionLabel>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "12px 20px" }}>
                        <StatStages stages={side.boosts} onChange={(boosts) => onChange({ boosts })} />
                        <div style={{ flex: "1 1 180px", minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: muted }}>Add move</span>
                            {moveset.length < MOVESET_SIZE ? (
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
                    </div>

                    <Moveset
                        moves={moveset.map((i) => dex.moves[i])}
                        indexes={moveset}
                        selected={side.moveIdx}
                        onSelect={(idx) => onChange({ moveIdx: idx, count: null })}
                        onRemove={(idx) => {
                            const left = moveset.filter((i) => i !== idx)
                            if (side.moveIdx === idx && left.length !== 1) onChange({ moveIdx: null, count: null })
                            setMoveset(left)
                        }}
                    />
                    {move && COUNTED_MOVES[move.slug] && (
                        <div style={{ marginTop: 10 }}>
                            <CountBox slug={move.slug} value={side.count ?? COUNTED_MOVES[move.slug].min} onChange={(count) => onChange({ count })} />
                        </div>
                    )}
                </>
            )}
        </div>
    )
}
