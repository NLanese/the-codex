import React, { useEffect, useRef, useState } from "react";
import { OstrichDropDown, OstrichButton, FormText } from "@ostrich_development/ostrich-components";
import {
    STAT_SHORT, NATURES, CHAMPIONS, EMPTY_SPREAD, NEUTRAL_NATURE, championsStats,
    setStatPoints, parseStatPoints, typeStatPoints, spRemaining, natureLabel, getNature,
} from "../../constants/projects/pokedex/statMath";
import { buttonProps, muted, text, line, wash, ink, lime, card, boost, cut, STAT_COLORS, font, SectionHeading } from "./pokedexTheme";

// Nature picker shared by the planner and the natured stats (an OstrichDropDown)
export function NaturePicker({ value, onChange, style }) {
    return (
        <OstrichDropDown
            rounded
            noShadow
            labelChanges
            openOnHover={false}
            label={natureLabel(value)}
            drawers={NATURES.map((n) => natureLabel(n.name))}
            onDrawerClick={(d) => {
                const label = typeof d === "string" ? d : d?.title
                const match = NATURES.find((n) => natureLabel(n.name) === label)
                if (match) onChange(match.name)
            }}
            maxMenuHeight={260}
            style={{ minWidth: 170, minHeight: 34, padding: 0, boxSizing: "border-box", border: `1px solid ${line}`, borderRadius: 8, backgroundColor: card, ...style }}
            labelAreaStyle={{ boxSizing: "border-box", padding: "0 10px" }}
            menuContainerStyle={{ left: 0 }}
            labelStyle={{ fontFamily: font, fontSize: 13, fontWeight: 600, color: text }}
            activeStyle={{ backgroundColor: card, borderRadius: 8 }}
            drawerStyle={{ backgroundColor: card, borderColor: line }}
            hoverDrawerStyle={{ backgroundColor: "#e3e7f3" }}
            drawerLabelStyle={{ fontFamily: font, fontSize: 13, color: text, fontWeight: 500 }}
            menuStyle={{ zIndex: 60 }}
        />
    )
}

// Pokémon Champions build: a nature plus up to 66 Stat Points (max 32 in one stat).
// Each stat has a points box and a slider. The slider can't go past either limit;
// a typed value that doesn't fit resets that stat to 0 once you leave the box.
//
// build: { nature, sp: [6] }   onChange(nextBuild)   title: heading shown above the nature picker
export default function StatPlanner({ base, build, onChange, title = "Pokémon Champions build" }) {
    const sp = build?.sp || EMPTY_SPREAD
    const nature = build?.nature || NEUTRAL_NATURE
    const finals = championsStats(base, sp, nature)

    // Below this width (phones, three Pokémon side by side) the title, nature picker and
    // "SP left" stack on their own rows instead of squeezing beside the sliders
    const COMPACT_BELOW = 560
    const boxRef = useRef(null)
    const [compact, setCompact] = useState(false)
    useEffect(() => {
        const el = boxRef.current
        if (!el || typeof ResizeObserver === "undefined") return
        const ro = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < COMPACT_BELOW))
        ro.observe(el)
        return () => ro.disconnect()
    }, [])
    const remaining = spRemaining(sp)
    const n = getNature(nature)

    // What's typed in each box while it's being edited (null = show the real value)
    const [drafts, setDrafts] = useState([null, null, null, null, null, null])
    const setDraft = (i, v) => setDrafts((d) => d.map((x, j) => (j === i ? v : x)))

    const update = (next) => onChange({ nature, sp, ...next })
    const setSP = (i, v) => update({ sp: setStatPoints(sp, i, v) })

    function typed(i, text) {
        setDraft(i, text)
        const value = parseStatPoints(sp, i, text)
        if (value !== null) update({ sp: typeStatPoints(sp, i, text) })
    }

    function finishTyping(i) {
        if (drafts[i] === null) return
        update({ sp: typeStatPoints(sp, i, drafts[i]) })   // invalid -> 0
        setDraft(i, null)
    }

    const boxInput = {
        fontFamily: font, fontSize: 14, fontWeight: 600, textAlign: "center", color: text,
        width: "100%", boxSizing: "border-box", padding: "5px 4px", margin: 0, border: `1px solid ${line}`, borderRadius: 8, backgroundColor: card,
    }

    return (
        <div ref={boxRef} style={{ fontFamily: font, color: text }}>
            <div style={{
                display: "grid", alignItems: "center", columnGap: 10, rowGap: 6,
                gridTemplateColumns: compact ? "38px 50px minmax(60px, 1fr) 40px" : "38px 54px minmax(80px, 1fr) 40px auto",
            }}>
                {/* Columns: stat | points box | slider | final stat (right next to the slider) | room for "SP left" (wide only) */}

                {/* Title: centred over the nature picker, or on its own line when narrow */}
                <span style={{ gridColumn: compact ? "1 / -1" : 3, textAlign: compact ? "left" : "center" }}><SectionHeading>{title}</SectionHeading></span>

                {/* Nature picker lined up with the sliders (full width when narrow); points left + reset beside or below it */}
                <span style={{ gridColumn: compact ? "1 / -1" : 3, minWidth: 0 }}>
                    <NaturePicker value={nature} onChange={(name) => update({ nature: name })} style={{ width: "100%" }} />
                </span>
                <span style={{ gridColumn: compact ? "1 / -1" : "4 / 6", display: "flex", alignItems: "center", gap: 6, justifyContent: "flex-start", marginBottom: compact ? 4 : 0 }}>
                    <span style={{
                        padding: "5px 10px", borderRadius: 999, fontSize: 13, fontWeight: 700, whiteSpace: "nowrap",
                        backgroundColor: remaining === 0 ? ink : wash, color: remaining === 0 ? lime : text, border: `1px solid ${line}`,
                    }}>
                        {remaining} / {CHAMPIONS.totalSP} SP left
                    </span>
                    <OstrichButton {...buttonProps("ghost", { fontSize: 13, padding: "4px 6px" })} label="Reset" onClick={() => { setDrafts([null, null, null, null, null, null]); update({ sp: EMPTY_SPREAD }) }} />
                </span>

                {base.map((b, i) => {
                    const color = i === n.up ? boost : i === n.down ? cut : text
                    return (
                        <React.Fragment key={i}>
                            <span style={{ gridColumn: 1, fontSize: 13, fontWeight: 700, color }}>
                                {STAT_SHORT[i]}{i === n.up ? "+" : i === n.down ? "−" : ""}
                            </span>
                            <FormText
                                fieldObj={{ id: `sp-${i}`, type: "text", required: false, inputProps: { inputMode: "numeric", "aria-label": `${STAT_SHORT[i]} stat points` } }}
                                currentValue={drafts[i] ?? String(sp[i])}
                                onChange={(u) => typed(i, u.value)}
                                onBlur={() => finishTyping(i)}
                                onKeyDown={(e) => e.key === "Enter" && finishTyping(i)}
                                style={{ boxShadow: "none", border: "none", padding: 0, paddingBottom: 0, margin: 0, width: "100%", backgroundColor: "transparent" }}
                                titleRowStyle={{ display: "none" }}
                                bubbleAreaStyle={{ display: "none" }}
                                messagesStyle={{ display: "none" }}
                                contentStyle={{ margin: 0, padding: 0, width: "100%" }}
                                detailsStyle={{ margin: 0, padding: 0 }}
                                inputStyle={boxInput}
                                focusedInputStyle={{ ...boxInput, border: `1px solid ${ink}` }}
                            />
                            <input
                                type="range"
                                min={0}
                                max={CHAMPIONS.maxPerStat}
                                value={sp[i]}
                                onChange={(e) => { setDraft(i, null); setSP(i, e.target.value) }}
                                aria-label={`${STAT_SHORT[i]} stat points slider`}
                                style={{ width: "100%", accentColor: STAT_COLORS[i] }}
                            />
                            <span style={{ fontSize: 15, fontWeight: 800, textAlign: "right", color, fontVariantNumeric: "tabular-nums" }}>{finals[i]}</span>
                        </React.Fragment>
                    )
                })}
            </div>
            <div style={{ fontSize: 12, color: muted, marginTop: 8, lineHeight: 1.4 }}>
                Level 50, perfect IVs. Each point adds 1 to the stat before the nature applies. Max 32 in one stat; a number that doesn't fit resets to 0.
            </div>
        </div>
    )
}
