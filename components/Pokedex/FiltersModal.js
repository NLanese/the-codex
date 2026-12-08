import React, { useMemo, useState } from "react";
import ReactModal from "react-modal";
import useScrollLock from "./useScrollLock";
import {
    OstrichTabBar, OstrichButton, FormMultipleChoice, FormText,
} from "@ostrich_development/ostrich-components";

import SearchPicker from "./SearchPicker";
import { buttonProps, tabBarProps, ink, lime, muted, text, line, wash, card, font } from "./pokedexTheme";
import {
    TYPES, DEFAULT_FILTERS, capitalize,
} from "../../constants/projects/pokedex/dexData";
import { STAT_LABELS } from "../../constants/projects/pokedex/statMath";

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]

const EVO_OPTIONS = [
    { tag: "Any", value: "any" },
    { tag: "Has a pre-evolution", value: "hasPre" },
    { tag: "Can still evolve", value: "hasEvo" },
    { tag: "Fully evolved", value: "final" },
    { tag: "Not fully evolved", value: "notFinal" },
    { tag: "Doesn't evolve at all", value: "single" },
    { tag: "Stage 1 (start of a line)", value: "stage1" },
    { tag: "Stage 2", value: "stage2" },
    { tag: "Stage 3", value: "stage3" },
    { tag: "Can Mega Evolve", value: "canMega" },
]

const num = (v) => (v === "" || v === null || v === undefined ? null : v)

// Which filters each section owns (used for the counts on the section tabs)
const SECTIONS = [
    { id: "basics", title: "Basics", count: (f) => [f.types.length, f.gens.length, num(f.dexMin) ?? num(f.dexMax), f.forms !== DEFAULT_FILTERS.forms, f.special !== "all"].filter(Boolean).length },
    { id: "stats", title: "Stats", count: (f) => [...f.statMin, ...f.statMax, f.totalMin, f.totalMax].filter((v) => num(v) !== null).length },
    { id: "evolution", title: "Evolution", count: (f) => (f.evo !== "any") + !!f.line.trim() },
    { id: "abilities", title: "Abilities", count: (f) => f.abilities.length },
    { id: "moves", title: "Moves", count: (f) => f.moves.length + (num(f.minMoves) !== null) },
    { id: "games", title: "Games", count: (f) => f.games.length + (num(f.minGames) !== null) },
]

/////////////////////
// Field shortcuts //
/////////////////////

const fieldBox = { boxShadow: "none", border: "none", padding: 0, margin: "0 0 18px", width: "100%", backgroundColor: "transparent" }
const fieldTitle = { fontFamily: font, fontSize: 13, fontWeight: 700, color: muted, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 8 }

// Multiple choice as tabs (or bubbles). multi = pick several, otherwise exactly one.
function Choice({ id, title, options, value, onChange, multi = false, perRow = 3, tabs = true }) {
    return (
        <FormMultipleChoice
            inForm={false}
            min={0}
            singleOption={!multi}
            allowDeselect={multi}
            itemsPerRow={perRow}
            value={value}
            fieldObj={{ id, type: "MC", template: tabs ? "tabs" : undefined, title, options }}
            onChange={(u) => onChange(u.value)}
            style={fieldBox}
            titleStyle={fieldTitle}
            titleRowStyle={{ paddingRight: 0, boxSizing: "border-box" }}
            tabStyle={{ backgroundColor: card, borderColor: line, minHeight: 36 }}
            hoverTabStyle={{ backgroundColor: "#e3e7f3" }}
            activeTabStyle={{ backgroundColor: ink, borderColor: ink }}
            tabLabelStyle={{ fontFamily: font, fontSize: 13, color: text, fontWeight: 500 }}
            activeTabLabelStyle={{ color: lime, fontWeight: 700 }}
            optionLabelStyle={{ fontFamily: font, fontSize: 14, color: text }}
        />
    )
}

// Number box (empty = no limit)
function NumberField({ id, title, value, onChange, placeholder }) {
    return (
        <FormText
            fieldObj={{ id, type: "number", title, placeholder, required: false, inputProps: { min: 0 } }}
            currentValue={value ?? ""}
            onChange={(u) => onChange(u.value === "" ? null : u.value)}
            style={{ ...fieldBox, margin: 0 }}
            titleStyle={{ ...fieldTitle, marginBottom: 4 }}
            titleRowStyle={{ paddingRight: 0, boxSizing: "border-box" }}
            inputStyle={{ fontFamily: font, fontSize: 14, border: `1px solid ${line}`, borderRadius: 8, padding: "7px 10px", width: "100%", boxSizing: "border-box", backgroundColor: card }}
        />
    )
}

function TextField({ id, title, value, onChange, placeholder }) {
    return (
        <FormText
            fieldObj={{ id, type: "text", title, placeholder, required: false }}
            currentValue={value ?? ""}
            onChange={(u) => onChange(u.value)}
            style={fieldBox}
            titleStyle={fieldTitle}
            titleRowStyle={{ paddingRight: 0, boxSizing: "border-box" }}
            inputStyle={{ fontFamily: font, fontSize: 14, border: `1px solid ${line}`, borderRadius: 8, padding: "7px 10px", width: "100%", boxSizing: "border-box", backgroundColor: card }}
        />
    )
}

function Note({ children }) {
    return <p style={{ fontSize: 13, color: muted, margin: "0 0 14px", lineHeight: 1.45 }}>{children}</p>
}

/////////////////
// Filters modal //
/////////////////

export default function FiltersModal({ isOpen, onClose, dex, filters, setFilters, display, shown, isMobile }) {
    const [section, setSection] = useState("basics")
    // Bumped by "Clear all" so every field remounts empty
    const [resetKey, setResetKey] = useState(0)
    const set = (patch) => setFilters({ ...filters, ...patch })

    const abilityOptions = useMemo(() => dex.abilities.map((a, i) => ({ value: i, label: a.name })), [dex])
    const moveOptions = useMemo(() => dex.moves.map((m, i) => ({ value: i, label: m.name })), [dex])
    const gamesByGen = useMemo(() => {
        const groups = new Map()
        dex.versions.forEach((v) => {
            if (v.index === dex.championsIndex) return   // Champions has its own toggle on the toolbar
            const g = v.gen || 0
            if (!groups.has(g)) groups.set(g, [])
            groups.get(g).push(v)
        })
        return [...groups.entries()].sort((a, b) => a[0] - b[0])
    }, [dex])

    const tabTitle = (s) => {
        const n = s.count(filters)
        return n ? `${s.title} (${n})` : s.title
    }
    const tabs = SECTIONS.map((s) => ({ title: tabTitle(s), onClick: () => setSection(s.id) }))
    const current = SECTIONS.find((s) => s.id === section)

    function clearAll() {
        setFilters({ ...DEFAULT_FILTERS, text: filters.text, megas: filters.megas, onlyMegas: filters.onlyMegas, championsOnly: filters.championsOnly })
        setResetKey((k) => k + 1)
    }

    function setStat(which, i, value) {
        const next = filters[which].slice()
        next[i] = value
        set({ [which]: next })
    }

    ////////////////
    // Renderings //
    ////////////////

    function renderBasics() {
        return (
            <>
                <Choice
                    id="typeMode" title="Match types" perRow={3}
                    options={[{ tag: "Any of these", value: "any" }, { tag: "All of these", value: "all" }, { tag: "Exactly these", value: "only" }]}
                    value={[filters.typeMode]}
                    onChange={([typeMode]) => typeMode && set({ typeMode })}
                />
                <Choice
                    id="types" title="Type" multi perRow={isMobile ? 3 : 6}
                    options={TYPES.map((t) => ({ tag: capitalize(t), value: t }))}
                    value={filters.types}
                    onChange={(types) => set({ types })}
                />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 18 }}>
                    <NumberField id="dexMin" title="Dex number from" placeholder="1" value={filters.dexMin} onChange={(dexMin) => set({ dexMin })} />
                    <NumberField id="dexMax" title="to" placeholder={String(dex.maxDex)} value={filters.dexMax} onChange={(dexMax) => set({ dexMax })} />
                </div>
                <Choice
                    id="gens" title="Introduced in" multi perRow={isMobile ? 3 : 5}
                    options={Array.from({ length: dex.maxGen }, (_, i) => ({ tag: `Gen ${ROMAN[i + 1] || i + 1}`, value: i + 1 }))}
                    value={filters.gens}
                    onChange={(gens) => set({ gens })}
                />
                <Choice
                    id="forms" title="Forms" perRow={3}
                    options={[{ tag: "Main forms", value: "main" }, { tag: "Include alternate forms", value: "all" }, { tag: "Only alternate forms", value: "alt" }]}
                    value={[filters.forms]}
                    onChange={([forms]) => forms && set({ forms })}
                />

                <Choice
                    id="special" title="Legendary and mythical" perRow={3}
                    options={[{ tag: "Show all", value: "all" }, { tag: "Hide them", value: "hide" }, { tag: "Only them", value: "only" }]}
                    value={[filters.special]}
                    onChange={([special]) => special && set({ special })}
                />
            </>
        )
    }

    function renderStats() {
        const rows = [...STAT_LABELS, "Total"]
        return (
            <>
                <Note>These are base stats. Leave a box empty for no limit.</Note>
                <div style={{ display: "grid", gridTemplateColumns: "110px 1fr 1fr", gap: "8px 12px", alignItems: "center" }}>
                    <span />
                    <span style={fieldTitle}>At least</span>
                    <span style={fieldTitle}>At most</span>
                    {rows.map((label, i) => {
                        const isTotal = i === 6
                        return (
                            <React.Fragment key={label}>
                                <span style={{ fontWeight: 700, fontSize: 14 }}>{label}</span>
                                <NumberField
                                    id={`min-${i}`} placeholder="min"
                                    value={isTotal ? filters.totalMin : filters.statMin[i]}
                                    onChange={(v) => (isTotal ? set({ totalMin: v }) : setStat("statMin", i, v))}
                                />
                                <NumberField
                                    id={`max-${i}`} placeholder="max"
                                    value={isTotal ? filters.totalMax : filters.statMax[i]}
                                    onChange={(v) => (isTotal ? set({ totalMax: v }) : setStat("statMax", i, v))}
                                />
                            </React.Fragment>
                        )
                    })}
                </div>
            </>
        )
    }

    function renderEvolution() {
        return (
            <>
                <Choice
                    id="evo" title="Evolution" perRow={isMobile ? 1 : 3} tabs={false}
                    options={EVO_OPTIONS}
                    value={[filters.evo]}
                    onChange={([evo]) => evo && set({ evo })}
                />
                <TextField
                    id="line" title="Evolution line includes" placeholder="e.g. Eevee"
                    value={filters.line}
                    onChange={(line) => set({ line })}
                />
            </>
        )
    }

    function renderAbilities() {
        return (
            <>
                <div style={fieldTitle}>Has any of these abilities</div>
                <SearchPicker
                    options={abilityOptions}
                    selected={filters.abilities}
                    onChange={(abilities) => set({ abilities })}
                    placeholder="Type an ability, e.g. Intimidate"
                    style={{ marginBottom: 18 }}
                />
                <Choice
                    id="hiddenOnly" title="Hidden ability" multi perRow={1}
                    options={[{ tag: "Only count it as their hidden ability", value: "hidden" }]}
                    value={filters.hiddenOnly ? ["hidden"] : []}
                    onChange={(v) => set({ hiddenOnly: v.includes("hidden") })}
                />
            </>
        )
    }

    function renderMoves() {
        return (
            <>
                <div style={fieldTitle}>Learns all of these moves</div>
                <SearchPicker
                    options={moveOptions}
                    selected={filters.moves}
                    onChange={(moves) => set({ moves })}
                    placeholder="Type a move, e.g. Earthquake"
                    style={{ marginBottom: 18 }}
                />
                <Choice
                    id="moveMethod" title="Learned by" perRow={isMobile ? 2 : 5}
                    options={[
                        { tag: "Any way", value: "any" },
                        { tag: "Level up", value: "level-up" },
                        { tag: "TM / TR / HM", value: "machine" },
                        { tag: "Egg move", value: "egg" },
                        { tag: "Move tutor", value: "tutor" },
                    ]}
                    value={[filters.moveMethod]}
                    onChange={([moveMethod]) => moveMethod && set({ moveMethod })}
                />
                <div style={{ maxWidth: 260 }}>
                    <NumberField id="minMoves" title="Learns at least this many moves" placeholder="e.g. 80" value={filters.minMoves} onChange={(minMoves) => set({ minMoves })} />
                </div>
            </>
        )
    }

    function renderGames() {
        return (
            <>
                <Choice
                    id="gameMode" title="Show Pokémon that are in" perRow={2}
                    options={[{ tag: "Any of the picked games", value: "any" }, { tag: "All of the picked games", value: "all" }]}
                    value={[filters.gameMode]}
                    onChange={([gameMode]) => gameMode && set({ gameMode })}
                />
                {gamesByGen.map(([gen, games]) => (
                    <Choice
                        key={gen}
                        id={`games-${gen}`} title={gen ? `Gen ${ROMAN[gen] || gen}` : "Other"} multi perRow={isMobile ? 2 : 4}
                        options={games.map((v) => ({ tag: v.label, value: v.index }))}
                        value={filters.games.filter((g) => dex.versions[g]?.gen === gen || (!gen && !dex.versions[g]?.gen))}
                        onChange={(picked) => {
                            const others = filters.games.filter((g) => !games.some((v) => v.index === g))
                            set({ games: [...others, ...picked] })
                        }}
                    />
                ))}
                <div style={{ maxWidth: 260 }}>
                    <NumberField id="minGames" title="In at least this many games" placeholder="e.g. 20" value={filters.minGames} onChange={(minGames) => set({ minGames })} />
                </div>
            </>
        )
    }

    const body = {
        basics: renderBasics, stats: renderStats, evolution: renderEvolution,
        abilities: renderAbilities, moves: renderMoves, games: renderGames,
    }[section]

    /////////////////
    // Main Return //
    /////////////////

    // Keep the page behind still while this is open
    useScrollLock(isOpen)

    return (
        <ReactModal
            isOpen={isOpen}
            onRequestClose={onClose}
            shouldCloseOnOverlayClick={true}
            style={{
                overlay: { zIndex: 9999, backgroundColor: "rgba(17, 1, 59, 0.75)", overscrollBehavior: "contain" },
                content: {
                    inset: isMobile ? "4% 3%" : "6% 16%", padding: isMobile ? 12 : 22,
                    backgroundColor: wash, border: `1px solid ${line}`, borderRadius: 16,
                    display: "flex", flexDirection: "column", fontFamily: font, color: text,
                    overscrollBehavior: "contain",
                },
            }}
        >
            <div style={{ flexShrink: 0 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 12 }}>
                    <h2 style={{ margin: 0, color: ink, fontSize: isMobile ? 20 : 24, fontWeight: 800 }}>Filters</h2>
                    <OstrichButton {...buttonProps("light")} label="Close" onClick={onClose} />
                </div>
                <OstrichTabBar
                    {...tabBarProps}
                    tabs={tabs}
                    value={tabTitle(current)}
                    startingTabByTitle={tabTitle(current)}
                    style={{ ...tabBarProps.style, marginBottom: 14 }}
                    tabListStyle={isMobile ? { overflowX: "auto", flexWrap: "nowrap" } : undefined}
                    aria-label="Filter sections"
                />
            </div>

            <div key={`${section}-${resetKey}`} style={{ overflowY: "auto", overflowX: "hidden", flex: 1, minHeight: 0, paddingRight: 4, overscrollBehavior: "contain", WebkitOverflowScrolling: "touch" }}>
                {body()}
            </div>

            <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 10, paddingTop: 12, marginTop: 8, borderTop: `1px solid ${line}` }}>
                <OstrichButton {...buttonProps("ghost")} label="Clear all filters" onClick={clearAll} />
                <OstrichButton
                    {...buttonProps("lime", { marginLeft: "auto" })}
                    label={`Show ${shown.toLocaleString()} Pokémon`}
                    onClick={onClose}
                />
            </div>
        </ReactModal>
    )
}
