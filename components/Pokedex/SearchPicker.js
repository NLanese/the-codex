import React, { useMemo, useState } from "react";
import { OstrichDropDown, OstrichButton } from "@ostrich_development/ostrich-components";
import { buttonProps, font, line, text, muted, card, lime } from "./pokedexTheme";
import { plainText } from "../../constants/projects/pokedex/dexData";

// Type-ahead search built on OstrichDropDown. Picks show as removable chips underneath.
//
// options:  [{ value, label }]        selected: [value]        onChange(nextSelected)
// onPick:   use instead of onChange to just react to a pick (no chips), e.g. "open this Pokémon"
// onQuery:  called with the text as the person types (the page search uses this to filter the list)
// prefixOnly: suggest only names that start with the text (otherwise starts-with first, then contains)
export default function SearchPicker({
    options, selected = [], onChange, onPick, onQuery, placeholder = "Search...", maxResults = 40, style, prefixOnly = false,
}) {
    const [query, setQuery] = useState("")
    const byLabel = useMemo(() => new Map(options.map((o) => [o.label, o])), [options])
    const byValue = useMemo(() => new Map(options.map((o) => [o.value, o])), [options])

    // Only hand the dropdown a short list of matches (some lists have 900+ moves)
    const drawers = useMemo(() => {
        const q = plainText(query.trim())
        if (!q) return []
        const chosen = new Set(selected)
        const starts = []
        const contains = []
        for (const o of options) {
            if (chosen.has(o.value)) continue
            const l = plainText(o.label)
            if (l.startsWith(q)) starts.push(o.label)
            else if (!prefixOnly && l.includes(q)) contains.push(o.label)
            if (starts.length >= maxResults) break
        }
        return [...starts, ...contains].slice(0, maxResults)
    }, [query, options, selected, maxResults, prefixOnly])

    function typed(t) {
        setQuery(t)
        onQuery?.(t)
    }

    function picked(drawer) {
        const label = typeof drawer === "string" ? drawer : drawer?.title
        const option = byLabel.get(label)
        if (!option) return
        if (onPick) onPick(option.value)
        else onChange?.([...selected, option.value])
        setQuery("")
        onQuery?.("")
    }

    return (
        <div style={{ fontFamily: font, ...style }}>
            <OstrichDropDown
                isInput
                canAddCustomInputs   // keep what was typed when the mouse leaves (Ostrich clears unmatched text otherwise)
                rounded
                noShadow
                label={query}
                placeholder={placeholder}
                drawers={drawers}
                onInputChange={typed}
                onDrawerClick={picked}
                maxMenuHeight={280}
                style={{ width: "100%", minHeight: 40, padding: 0, boxSizing: "border-box", border: `1px solid ${line}`, borderRadius: 8, backgroundColor: card }}
                labelAreaStyle={{ boxSizing: "border-box", padding: "0 10px" }}
                menuContainerStyle={{ left: 0 }}
                // Fill the box (Ostrich's input is a fixed 240px, which spills out of narrow boxes)
                inputStyle={{ fontFamily: font, fontSize: 15, color: text, textAlign: "left", width: "100%", minWidth: 0, boxSizing: "border-box" }}
                labelStyle={{ textAlign: "left", fontWeight: 500 }}
                activeStyle={{ backgroundColor: card, borderRadius: 8 }}
                drawerStyle={{ textAlign: "left", backgroundColor: card, borderColor: line }}
                hoverDrawerStyle={{ backgroundColor: "#e3e7f3" }}
                activeDrawerStyle={{ backgroundColor: lime }}   // the selected item
                drawerLabelStyle={{ textAlign: "left", fontWeight: 500, color: text, fontSize: 14, paddingLeft: 10 }}
                menuStyle={{ zIndex: 60 }}
            />
            {!onPick && selected.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                    {selected.map((v) => (
                        <OstrichButton
                            key={v}
                            {...buttonProps("dark", { padding: "4px 10px", fontSize: 13, borderRadius: 999 })}
                            label={`${byValue.get(v)?.label ?? v}  ×`}
                            aria-label={`Remove ${byValue.get(v)?.label ?? v}`}
                            onClick={() => onChange?.(selected.filter((x) => x !== v))}
                        />
                    ))}
                </div>
            )}
            {!onQuery && query.trim() && drawers.length === 0 && (
                <div style={{ fontSize: 13, color: muted, marginTop: 6 }}>No matches for “{query.trim()}”.</div>
            )}
        </div>
    )
}
