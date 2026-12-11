// React
import React, { useCallback, useEffect, useMemo, useState } from "react";
import ReactModal from "react-modal";

// Jotai
import { useAtom } from "jotai";
import { directoryDataState, tabBarState } from "../../../jotai/atoms";

// Ostrich
import { OstrichTheme, OstrichButton, OstrichDropDown, OstrichSelectionBox } from "@ostrich_development/ostrich-components";

// Pokédex logic (data comes from public/data/pokedex/pokedex.json, built by scripts/pokedex/syncPokedex.mjs)
import {
    DATA_URL, prepareDex, filterPokemon, sortPokemon, DEFAULT_FILTERS, SORT_KEYS, countActiveFilters,
} from "../../../constants/projects/pokedex/dexData";
import useViewport from "../../../constants/functions/useViewport";

// Pokédex components
import SearchPicker from "../../../components/Pokedex/SearchPicker";
import BattleData from "../../../components/Pokedex/BattleData";
import TestSpace, { bringToTestSpace } from "../../../components/Pokedex/TestSpace";
import FiltersModal from "../../../components/Pokedex/FiltersModal";
import PokemonTable from "../../../components/Pokedex/PokemonTable";
import PokemonModal, { MAX_OPEN } from "../../../components/Pokedex/PokemonModal";
import TeamCollector from "../../../components/Pokedex/TeamCollector";
import { cleanTeams, createTeam, renameTeam, removeFromTeam, deleteTeam, switchMemberForm, findMember, setMemberBuild } from "../../../constants/projects/pokedex/teams";
import {
    POKEDEX_THEME, buttonProps, cardStyle, ink, lime, muted, text, line, wash, card, font,
} from "../../../components/Pokedex/pokedexTheme";

const PAGE_SIZE = 50
const DISPLAY = { mode: "base" }   // the list always shows base stats
const HEADER_HEIGHT = 55           // the site's fixed header bar (components/global/headerBar.js)
const SAVE_KEY = "codex-pokedex-v1"

// Teams are remembered in this browser (storage can be blocked, so never let it throw)
function loadSaved() {
    try {
        return JSON.parse(window.localStorage.getItem(SAVE_KEY)) || {}
    } catch {
        return {}
    }
}
function save(data) {
    try {
        window.localStorage.setItem(SAVE_KEY, JSON.stringify(data))
    } catch {}
}

// On/off checkbox for the toolbar
function ToolbarToggle({ label, checked, onChange }) {
    return (
        <OstrichSelectionBox
            option={label}
            selected={checked}
            singleOption={false}
            markerType="box"
            onSelect={() => onChange(!checked)}
            style={{ alignItems: "center", flexShrink: 0 }}
            markerAreaStyle={{ height: "auto" }}
            markerStyle={{ width: 20, height: 20, minWidth: 20, minHeight: 20, margin: 0, padding: 0, borderRadius: 5, borderWidth: 1.5, borderColor: "#b9bfd3", backgroundColor: card }}
            selectedMarkerStyle={{ backgroundColor: ink, borderColor: ink }}
            labelStyle={{ fontFamily: font, fontSize: 14, fontWeight: 600, color: text, margin: 0, paddingLeft: 8, whiteSpace: "nowrap" }}
        />
    )
}

export default function Pokedex() {

    ///////////
    // State //
    ///////////

    // Header tab bar (see components/global/headerBar.js)
    const [, setDirectory] = useAtom(directoryDataState)
    const [currentTab, setCurrentTab] = useAtom(tabBarState)
    const showTeams = currentTab === "Team Collector"
    const showBattle = currentTab === "Battle Data"
    const showTest = currentTab === "Test Space"
    useEffect(() => {
        setDirectory("Pokedex")
        setCurrentTab("Pokédex")
    }, [])

    const { width } = useViewport()
    const isMobile = width < 900

    // Data
    const [dex, setDex] = useState(null)
    const [loadError, setLoadError] = useState(null)

    // List
    const [filters, setFilters] = useState(DEFAULT_FILTERS)
    const [sort, setSort] = useState({ key: "dex", dir: "asc" })
    const [page, setPage] = useState(0)

    // Modals
    const [filtersOpen, setFiltersOpen] = useState(false)
    const [detailsOpen, setDetailsOpen] = useState(false)
    // Columns in the details modal, up to 3. Each is a Pokédex Pokémon { key: slug, slug } or a
    // team member { key: "team:1:2", teamId, memberId } (its form is read from the team)
    const [open, setOpen] = useState([])
    const [blocked, setBlocked] = useState(null)     // the one that didn't fit

    // Saved teams (see constants/projects/pokedex/teams.js). Builds made from the Pokédex are
    // drafts: never saved, and dropped when the Pokémon leaves the details modal.
    const [teams, setTeams] = useState([])
    const [drafts, setDrafts] = useState({})        // { key: build } for Pokédex columns
    const [restored, setRestored] = useState(false)

    ////////////////
    // UseEffects //
    ////////////////

    useEffect(() => {
        if (document.getElementById("__next")) ReactModal.setAppElement("#__next")
    }, [])

    useEffect(() => {
        let cancelled = false
        fetch(DATA_URL)
            .then((res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`)
                return res.json()
            })
            .then((raw) => { if (!cancelled) setDex(prepareDex(raw)) })
            .catch((err) => { if (!cancelled) setLoadError(err.message || String(err)) })
        return () => { cancelled = true }
    }, [])

    useEffect(() => {
        const saved = loadSaved()
        setTeams(cleanTeams(saved.teams))
        setRestored(true)
    }, [])

    useEffect(() => {
        if (restored) save({ teams })
    }, [teams, restored])

    // Back to page 1 whenever the list changes
    useEffect(() => { setPage(0) }, [filters, sort])

    ///////////////
    // Functions //
    ///////////////

    const results = useMemo(() => {
        if (!dex) return []
        return sortPokemon(filterPokemon(dex.pokemon, filters, DISPLAY), sort, DISPLAY, dex.abilities)
    }, [dex, filters, sort])

    const pageCount = Math.max(1, Math.ceil(results.length / PAGE_SIZE))
    const pageRows = results.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
    const activeFilters = countActiveFilters({ ...filters, text: "" })

    const searchOptions = useMemo(
        () => (dex ? dex.pokemon.map((p) => ({ value: p.slug, label: p.label })) : []),
        [dex]
    )

    // Clicking a Pokémon adds it to the details modal (up to 3; a 4th is turned away with a note)
    // The open columns as the modal sees them: team members get their current form and team name
    const entries = useMemo(() => open
        .map((e) => {
            if (!e.teamId) return e
            const member = findMember(teams, e.teamId, e.memberId)
            const team = teams.find((t) => t.id === e.teamId)
            return member ? { ...e, slug: member.slug, teamName: team.name } : null
        })
        .filter(Boolean), [open, teams])

    // A team member that was removed (or whose team was deleted) leaves the modal too
    useEffect(() => {
        if (entries.length !== open.length) {
            setOpen((list) => list.filter((e) => !e.teamId || findMember(teams, e.teamId, e.memberId)))
            if (!entries.length) setDetailsOpen(false)
        }
    }, [entries.length, open.length, teams])

    // Adds a column, unless 3 are already open (then it's blocked with a note)
    const addColumn = useCallback((entry) => {
        setDetailsOpen(true)
        setOpen((list) => {
            if (list.some((e) => e.key === entry.key)) {
                setBlocked(null)
                return list
            }
            if (list.length >= MAX_OPEN) {
                setBlocked(entry.slug || entry.key)
                return list
            }
            setBlocked(null)
            return [...list, entry]
        })
    }, [])
    const openPokemon = useCallback((slug) => addColumn({ key: slug, slug }), [addColumn])
    const openTeamMember = useCallback((teamId, memberId) => {
        addColumn({ key: `team:${teamId}:${memberId}`, teamId, memberId, slug: findMember(teams, teamId, memberId)?.slug })
    }, [addColumn, teams])

    const dropDrafts = (keys) => setDrafts((all) => {
        const next = { ...all }
        keys.forEach((k) => delete next[k])
        return next
    })

    // Removing a Pokémon from the modal throws away its Pokédex draft
    function removePokemon(key) {
        setBlocked(null)
        dropDrafts([key])
        setOpen((list) => {
            const next = list.filter((e) => e.key !== key)
            if (!next.length) setDetailsOpen(false)
            return next
        })
    }
    function clearPokemon() {
        setBlocked(null)
        setDrafts({})
        setOpen([])
        setDetailsOpen(false)
    }
    function closeDetails() {
        setBlocked(null)
        setDetailsOpen(false)
    }

    // Swap a column for another form. A Pokédex column starts the new form fresh (if that form
    // is already open, this column just closes); a team member changes form and keeps its build.
    function switchForm(key, to) {
        const entry = open.find((e) => e.key === key)
        if (!entry) return
        if (entry.teamId) {
            const team = teams.find((t) => t.id === entry.teamId)
            const index = team ? team.members.findIndex((m) => m.id === entry.memberId) : -1
            if (index >= 0) setTeams((all) => switchMemberForm(all, entry.teamId, index, to))
            return
        }
        dropDrafts([key])
        setOpen((list) => (list.some((e) => e.key === to) ? list.filter((e) => e.key !== key) : list.map((e) => (e.key === key ? { key: to, slug: to } : e))))
    }

    // Builds for the open columns: a team member's own build, or the Pokédex draft
    const builds = useMemo(() => Object.fromEntries(entries.map((e) => [
        e.key,
        e.teamId ? findMember(teams, e.teamId, e.memberId)?.build : drafts[e.key],
    ]).filter(([, b]) => b)), [entries, teams, drafts])

    // Edits to a team member are saved to its team; Pokédex edits stay in the draft
    const setBuild = useCallback((key, build) => {
        const entry = open.find((e) => e.key === key)
        if (entry?.teamId) setTeams((all) => setMemberBuild(all, entry.teamId, entry.memberId, build))
        else setDrafts((all) => ({ ...all, [key]: build }))
    }, [open])

    // Clicking a column header: same column flips direction, new column starts high-to-low for numbers
    function onSort(key) {
        if (sort.key === key) setSort({ key, dir: sort.dir === "asc" ? "desc" : "asc" })
        else setSort({ key, dir: key === "dex" || key === "name" || key === "type" ? "asc" : "desc" })
    }

    ////////////////
    // Renderings //
    ////////////////

    function renderHeader() {
        return (
            <div style={{
                background: `linear-gradient(135deg, ${ink} 0%, #2a1a6e 100%)`, color: "white", borderRadius: 18,
                padding: "22px 24px",
            }}>
                <div style={{ color: lime, fontSize: 13, fontWeight: 700, letterSpacing: 0.5, textTransform: "uppercase" }}>The Codex</div>
                <h1 style={{ margin: "2px 0 4px", fontSize: 30, fontWeight: 800 }}>Pokédex</h1>
                <div style={{ opacity: 0.85, fontSize: 15, maxWidth: 680 }}>
                    Every Pokémon with its stats, Pokémon Champions stat limits, abilities, evolutions, moves and games.
                    Click any Pokémon to see its details; click up to three to compare them side by side.
                </div>
            </div>
        )
    }

    function renderControls() {
        const sortLabel = `Sort: ${SORT_KEYS.find((k) => k.id === sort.key)?.label || "Dex number"}`
        const clearFilters = () => setFilters({ ...DEFAULT_FILTERS, text: filters.text, megas: filters.megas, onlyMegas: filters.onlyMegas, championsOnly: filters.championsOnly })
        const group = { display: "flex", alignItems: "center", gap: 12 }
        return (
            <div style={{ ...cardStyle, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "14px 20px" }}>

                {/* Search + filters */}
                <div style={{ ...group, flex: "1 1 420px", flexWrap: "wrap", rowGap: 12 }}>
                    <SearchPicker
                        options={searchOptions}
                        onPick={openPokemon}
                        onQuery={(t) => setFilters((f) => ({ ...f, text: t }))}
                        placeholder="Search by name or dex number..."
                        prefixOnly
                        style={{ flex: "1 1 220px", maxWidth: 320, minWidth: 0 }}
                    />
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, flexShrink: 0 }}>
                        <OstrichButton
                            {...buttonProps(activeFilters ? "dark" : "lime", { padding: "10px 22px", fontSize: 16 })}
                            label={activeFilters ? `Filters (${activeFilters} on)` : "Filters"}
                            onClick={() => setFiltersOpen(true)}
                        />
                        <OstrichButton
                            {...buttonProps("ghost", { padding: "0 4px", fontSize: 12 })}
                            labelStyle={{ fontFamily: font, fontSize: 12, fontWeight: 600, color: activeFilters ? ink : "#b9bfd3", textDecoration: activeFilters ? "underline" : "none" }}
                            label="Clear filters"
                            disabled={!activeFilters}
                            disabledStyle={{ cursor: "default", opacity: 1, backgroundColor: "transparent", border: "1px solid transparent", boxShadow: "none" }}
                            onClick={clearFilters}
                        />
                    </div>

                    {/* Divider */}
                    {!isMobile && <span aria-hidden style={{ alignSelf: "stretch", width: 1, backgroundColor: line, margin: "0 6px", flexShrink: 0 }} />}

                    {/* Toggles */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, flexShrink: 0 }}>
                        {/* "Only Megas" appears beside "Show Megas" while it's on; turning Megas off clears it */}
                        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                            <ToolbarToggle label="Show Megas" checked={filters.megas} onChange={(megas) => setFilters((f) => ({ ...f, megas, onlyMegas: megas ? f.onlyMegas : false }))} />
                            {filters.megas && (
                                <ToolbarToggle label="Only Megas" checked={filters.onlyMegas} onChange={(onlyMegas) => setFilters((f) => ({ ...f, onlyMegas }))} />
                            )}
                        </div>
                        <ToolbarToggle label="Champions roster only" checked={filters.championsOnly} onChange={(championsOnly) => setFilters((f) => ({ ...f, championsOnly }))} />
                    </div>
                </div>

                {/* Sort + count */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, marginLeft: "auto" }}>
                    <div style={{ ...group, gap: 8 }}>
                        <OstrichDropDown
                            rounded
                            noShadow
                            labelChanges
                            label={sortLabel}
                            drawers={SORT_KEYS.map((k) => `Sort: ${k.label}`)}
                            onDrawerClick={(d) => {
                                const label = typeof d === "string" ? d : d?.title
                                const key = SORT_KEYS.find((k) => `Sort: ${k.label}` === label)
                                if (key) setSort({ key: key.id, dir: key.id === "dex" || key.id === "name" || key.id === "type" ? "asc" : "desc" })
                            }}
                            maxMenuHeight={320}
                            style={{ minWidth: 190, minHeight: 38, border: `1px solid ${line}`, borderRadius: 8, backgroundColor: card }}
                            labelStyle={{ fontFamily: font, fontSize: 14, fontWeight: 600, color: text }}
                            activeStyle={{ backgroundColor: card, borderRadius: 8 }}
                            drawerStyle={{ backgroundColor: card, borderColor: line }}
                            hoverDrawerStyle={{ backgroundColor: "#e3e7f3" }}
                            activeDrawerStyle={{ backgroundColor: lime }}   // the selected item
                            drawerLabelStyle={{ fontFamily: font, fontSize: 13, color: text, fontWeight: 500 }}
                            menuStyle={{ zIndex: 20 }}
                        />
                        <OstrichButton
                            {...buttonProps("light")}
                            label={sort.dir === "asc" ? "↑ Low to high" : "↓ High to low"}
                            onClick={() => setSort({ ...sort, dir: sort.dir === "asc" ? "desc" : "asc" })}
                        />
                    </div>
                    <span style={{ fontSize: 13, color: muted }}>
                        Showing <b style={{ color: text }}>{results.length.toLocaleString()}</b> Pokémon
                    </span>
                </div>
            </div>
        )
    }

    function renderPager() {
        if (pageCount <= 1) return null
        const atStart = page === 0
        const atEnd = page >= pageCount - 1
        return (
            <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "center", marginTop: 14, flexWrap: "wrap" }}>
                <OstrichButton {...buttonProps("light")} label="« First" disabled={atStart} onClick={() => setPage(0)} />
                <OstrichButton {...buttonProps("light")} label="‹ Prev" disabled={atStart} onClick={() => setPage(page - 1)} />
                <span style={{ fontSize: 14, color: muted, padding: "0 8px" }}>
                    Page <b style={{ color: text }}>{page + 1}</b> of {pageCount}
                </span>
                <OstrichButton {...buttonProps("light")} label="Next ›" disabled={atEnd} onClick={() => setPage(page + 1)} />
                <OstrichButton {...buttonProps("light")} label="Last »" disabled={atEnd} onClick={() => setPage(pageCount - 1)} />
            </div>
        )
    }

    // Shows what's in the details modal while it's closed, so it can be reopened
    function renderOpenTray() {
        if (detailsOpen || !entries.length || !dex) return null
        return (
            <div style={{
                position: "fixed", bottom: 16, left: "50%", transform: "translateX(-50%)", zIndex: 40,
                backgroundColor: ink, borderRadius: 14, padding: "10px 14px", display: "flex", gap: 10, alignItems: "center",
                boxShadow: "0 10px 30px rgba(17,1,59,0.35)", flexWrap: "wrap", maxWidth: "94vw",
            }}>
                <span style={{ fontSize: 13, color: "white", opacity: 0.85 }}>
                    {entries.map((e) => dex.bySlug.get(e.slug)?.label || e.slug).join(" · ")}
                </span>
                <OstrichButton {...buttonProps("lime", { padding: "5px 12px" })} label="Show details" onClick={() => setDetailsOpen(true)} />
                <OstrichButton {...buttonProps("ghost", { color: "white" })} labelStyle={{ color: "#c9c3ee", fontSize: 13 }} label="Clear" onClick={clearPokemon} />
            </div>
        )
    }

    function renderBody() {
        if (loadError) {
            return (
                <div style={{ ...cardStyle, padding: 30 }}>
                    <h2 style={{ marginTop: 0 }}>The Pokédex data hasn't been built yet</h2>
                    <p style={{ color: muted }}>
                        Couldn't load <code>{DATA_URL}</code> ({loadError}). Build it once from PokéAPI with:
                    </p>
                    <pre style={{ backgroundColor: wash, padding: 12, borderRadius: 10, overflowX: "auto" }}>node scripts/pokedex/syncPokedex.mjs</pre>
                </div>
            )
        }
        if (!dex) {
            return <div style={{ ...cardStyle, padding: 30, textAlign: "center", color: muted }}>Loading the Pokédex...</div>
        }
        return (
            <>
                {showTest ? (
                    <TestSpace dex={dex} isMobile={isMobile} />
                ) : showBattle ? (
                    <BattleData dex={dex} onOpen={openPokemon} isMobile={isMobile} />
                ) : showTeams ? (
                    <TeamCollector
                        dex={dex}
                        teams={teams}
                        onCreateTeam={() => setTeams((all) => createTeam(all))}
                        onRenameTeam={(id, name) => setTeams((all) => renameTeam(all, id, name))}
                        onDeleteTeam={(id) => setTeams((all) => deleteTeam(all, id))}
                        onRemoveMember={(id, i) => setTeams((all) => removeFromTeam(all, id, i))}
                        onSwitchForm={(id, i, slug) => setTeams((all) => switchMemberForm(all, id, i, slug))}
                        onOpen={openTeamMember}
                        onTest={(member) => {
                            bringToTestSpace(dex, member.slug, member.build)
                            setCurrentTab("Test Space")
                            window.scrollTo(0, 0)
                        }}
                    />
                ) : (
                    <>
                        {renderControls()}
                        <div style={{ marginTop: 14 }}>
                            <PokemonTable
                                rows={pageRows}
                                dex={dex}
                                display={DISPLAY}
                                sort={sort}
                                onSort={onSort}
                                openSlugs={entries.filter((e) => !e.teamId).map((e) => e.slug)}
                                onOpen={openPokemon}
                                stickyTop={HEADER_HEIGHT}
                                isMobile={isMobile}
                            />
                        </div>
                        {renderPager()}
                    </>
                )}
                <FiltersModal
                    isOpen={filtersOpen}
                    onClose={() => setFiltersOpen(false)}
                    dex={dex}
                    filters={filters}
                    setFilters={setFilters}
                    display={DISPLAY}
                    shown={results.length}
                    isMobile={isMobile}
                />
                <PokemonModal
                    isOpen={detailsOpen && entries.length > 0}
                    onClose={closeDetails}
                    dex={dex}
                    entries={entries}
                    onRemove={removePokemon}
                    onClear={clearPokemon}
                    blocked={blocked}
                    onDismissBlocked={() => setBlocked(null)}
                    builds={builds}
                    onBuild={setBuild}
                    teams={teams}
                    onTeams={setTeams}
                    onSwitchForm={switchForm}
                    onOpen={openPokemon}
                    isMobile={isMobile}
                />
            </>
        )
    }

    /////////////////
    // Main Return //
    /////////////////

    return (
        <OstrichTheme theme={POKEDEX_THEME}>
            <div style={{ fontFamily: font, color: text, backgroundColor: "#eef1f8", minHeight: "100vh" }}>
                <div style={{ maxWidth: 1400, margin: "0 auto", padding: "40px 2.5% 110px", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
                    {!showTest && renderHeader()}
                    <div>{renderBody()}</div>
                    <div style={{ fontSize: 12, color: muted, textAlign: "center" }}>
                        Data from PokéAPI{dex?.generatedAt ? `, synced ${new Date(dex.generatedAt).toLocaleDateString()}` : ""}.
                        Pokémon and its names are trademarks of Nintendo, Creatures Inc. and GAME FREAK inc.
                    </div>
                </div>
                {renderOpenTray()}
            </div>
        </OstrichTheme>
    )
}
