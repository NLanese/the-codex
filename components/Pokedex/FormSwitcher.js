import React from "react";
import { OstrichDropDown } from "@ostrich_development/ostrich-components";
import { card, line, text, font, lime } from "./pokedexTheme";
import { displayName, formsOf } from "../../constants/projects/pokedex/dexData";

// Forms that change with the weather (Castform, Cherrim)
const WEATHER_FORM = /^(castform|cherrim)(-|$)/

// Forms a Pokémon changes between mid-battle, for the Test Space: Aegislash's stances, Morpeko's
// Hangry Mode, Mimikyu's broken Disguise. The first of each is the one picked in the search.
export const SWAP_FORMS = [
    ["aegislash-shield", "aegislash-blade"],
    ["morpeko-full-belly", "morpeko-hangry"],
    ["mimikyu-disguised", "mimikyu-busted"],
]
const WEATHER_SLUGS = ["castform", "castform-sunny", "castform-rainy", "castform-snowy"]
// Forms the Test Space search leaves out, since the Form dropdown reaches them
export const SWITCHED_TO = new Set([...SWAP_FORMS.flatMap((g) => g.slice(1)), ...WEATHER_SLUGS.slice(1)])

// In battle a Pokémon only switches between its Megas or its weather forms, so regional and
// other alternate forms stay out: a form's own Megas and base, or the weather forms. With
// swaps, Aegislash, Morpeko and Mimikyu also switch between their battle forms.
export function battleForms(dex, pokemon, { swaps = false } = {}) {
    const forms = formsOf(dex, pokemon)
    if (WEATHER_FORM.test(pokemon.slug)) return forms.filter((f) => WEATHER_FORM.test(f.slug))
    const group = swaps && SWAP_FORMS.find((g) => g.includes(pokemon.slug))
    if (group) return group.map((slug) => dex.bySlug.get(slug)).filter(Boolean)
    const base = pokemon.isMega ? pokemon.slug.replace(/-mega(-.*)?$/, "") : pokemon.slug
    return forms.filter((f) => f.slug === base || (f.isMega && f.slug.startsWith(`${base}-mega`)))
}

// "Switch Forms" dropdown: the other forms of this Pokémon's species (Megas, regional and
// alternate forms; with battleOnly, just Megas and weather forms). Shows nothing when there are
// none. onSwitch(newSlug)
export default function FormSwitcher({ dex, pokemon, onSwitch, style, battleOnly = false }) {
    const others = (battleOnly ? battleForms(dex, pokemon) : formsOf(dex, pokemon)).filter((f) => f.slug !== pokemon.slug)
    if (!others.length) return null
    return <MenuDropDown label="Switch Forms" options={others.map((f) => displayName(f))} onPick={(i) => onSwitch(others[i].slug)} style={style} />
}

// A small outlined dropdown menu. options: labels; onPick(index of the chosen label)
export function MenuDropDown({ label, options, onPick, style }) {
    return (
        <OstrichDropDown
            rounded
            noShadow
            openOnHover={false}
            label={label}
            drawers={options}
            onDrawerClick={(d) => {
                const i = options.indexOf(typeof d === "string" ? d : d?.title)
                if (i >= 0) onPick(i)
            }}
            style={{ minWidth: 150, minHeight: 30, padding: 0, boxSizing: "border-box", border: `1px solid ${line}`, borderRadius: 8, backgroundColor: card, ...style }}
            labelAreaStyle={{ boxSizing: "border-box", padding: "0 10px" }}
            menuContainerStyle={{ left: 0 }}
            labelStyle={{ fontFamily: font, fontSize: 13, fontWeight: 600, color: text }}
            activeStyle={{ backgroundColor: card, borderRadius: 8 }}
            drawerStyle={{ backgroundColor: card, borderColor: line }}
            hoverDrawerStyle={{ backgroundColor: "#e3e7f3" }}
            activeDrawerStyle={{ backgroundColor: lime }}   // the selected item
            drawerLabelStyle={{ fontFamily: font, fontSize: 13, color: text, fontWeight: 500 }}
            menuStyle={{ zIndex: 60, maxHeight: 280, overflowY: "auto" }}
        />
    )
}
