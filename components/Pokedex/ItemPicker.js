import React, { useMemo } from "react";
import { OstrichButton } from "@ostrich_development/ostrich-components";
import SearchPicker from "./SearchPicker";
import { buttonProps, card, line, muted } from "./pokedexTheme";

// Held item for one Pokémon's build. Champions-legal items only (no Mega Stones).
// item: the held item or null (chosenItem())   onChange(itemId | null)
export default function ItemPicker({ dex, item, onChange }) {
    const options = useMemo(() => dex.items.map((i) => ({ value: i.id, label: i.name })), [dex])

    if (!dex.items.length) {
        return (
            <div style={{ fontSize: 13, color: muted, lineHeight: 1.4 }}>
                No item data yet. Run <code>node scripts/pokedex/syncPokedex.mjs</code> to add it.
            </div>
        )
    }

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {item && (
                <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "8px 10px", backgroundColor: card, border: `1px solid ${line}`, borderRadius: 10 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ fontWeight: 700, fontSize: 14 }}>{item.name}</span>
                        <div style={{ fontSize: 13, color: muted, lineHeight: 1.4 }}>{item.desc || "No description yet."}</div>
                    </div>
                    <OstrichButton
                        {...buttonProps("ghost", { padding: "2px 8px", fontSize: 13 })}
                        label="Remove"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => onChange(null)}
                    />
                </div>
            )}
            {/* Only while nothing is held: to swap items, Remove first */}
            {!item && (
                <SearchPicker
                    options={options}
                    onPick={(id) => onChange(id)}
                    placeholder="Search held items..."
                />
            )}
        </div>
    )
}
