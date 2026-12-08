import React from "react";
import { OstrichDropDown } from "@ostrich_development/ostrich-components";
import { card, line, text, font } from "./pokedexTheme";
import { displayName, formsOf } from "../../constants/projects/pokedex/dexData";

// "Switch Forms" dropdown: the other forms of this Pokémon's species (Megas, regional and
// alternate forms). Shows nothing for a species with one form. onSwitch(newSlug)
export default function FormSwitcher({ dex, pokemon, onSwitch, style }) {
    const others = formsOf(dex, pokemon).filter((f) => f.slug !== pokemon.slug)
    if (!others.length) return null
    const labels = others.map((f) => displayName(f))
    return (
        <OstrichDropDown
            rounded
            noShadow
            openOnHover={false}
            label="Switch Forms"
            drawers={labels}
            onDrawerClick={(d) => {
                const label = typeof d === "string" ? d : d?.title
                const form = others[labels.indexOf(label)]
                if (form) onSwitch(form.slug)
            }}
            style={{ minWidth: 150, minHeight: 30, padding: 0, boxSizing: "border-box", border: `1px solid ${line}`, borderRadius: 8, backgroundColor: card, ...style }}
            labelAreaStyle={{ boxSizing: "border-box", padding: "0 10px" }}
            menuContainerStyle={{ left: 0 }}
            labelStyle={{ fontFamily: font, fontSize: 13, fontWeight: 600, color: text }}
            activeStyle={{ backgroundColor: card, borderRadius: 8 }}
            drawerStyle={{ backgroundColor: card, borderColor: line }}
            hoverDrawerStyle={{ backgroundColor: "#e3e7f3" }}
            drawerLabelStyle={{ fontFamily: font, fontSize: 13, color: text, fontWeight: 500 }}
            menuStyle={{ zIndex: 60, maxHeight: 280, overflowY: "auto" }}
        />
    )
}
