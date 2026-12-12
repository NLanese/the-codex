// React
import React, {useEffect, useState, useRef} from "react";

// Recoil
import { useAtom } from "jotai";
import { tokenState, tabBarState, directoryDataState } from "../../jotai/atoms";

// Next JS
import { useRouter } from "next/router";

// Components
import { OstrichTabBar, OstrichButton } from "@ostrich_development/ostrich-components";

// Constants
import { guestTabs, userTabs, basicsTabs, portfolioTabs } from "../../constants/tabBars";
import useViewport from "../../constants/functions/useViewport";
import { AYR_TAB_COLORS } from "../ArapahoeYR/ayrTheme";

export const HeaderBar = ({
    // directory
}) => {

///////////
// State //
///////////

    const { width } = useViewport()
    const isMobile = width < 900

    const [token, setToken] = useAtom(tokenState)

    // Which Tab Bar is Rendered (Guest, User, Lessons, Portfolio, etc)
    const [directory, setDirectory] = useAtom(directoryDataState)

    // Active Tab Bar
    const [activeTabBar, setActiveTabBar] = useAtom(tabBarState)

    // The Array of Objects to be used as Tabs that are Rendered
    const [tabs, setTabs] = useState([])
    const tabsRef = useRef(tabs)
    useEffect(() => {
        tabsRef.current = tabs
    }, [tabs])

    // Loading
    const [loading, setLoading] = useState(true)

    // Router
    const router = useRouter()

////////////////
// UseEffects //
////////////////

    useEffect(() => {
        setLoading(true)
        setTabs(determineTabs(isMobile))
    }, [directory])

    useEffect(() => {
        setLoading(true)
        if(tabs){
            setLoading(false)
        }
    }, [tabs])

    useEffect(() => {
        setLoading(true)
        if(activeTabBar){
            setLoading(false)
        }
    }, [activeTabBar])

//////////////
// Contants //
//////////////



///////////////
// Functions //
///////////////

    // Determines which set of Tabs should render on the TabBar
    function determineTabs(isMobile){
        if (directory === "Portfolio"){
            return portfolioTabs(setActiveTabBar, router, isMobile)
        }

        // Nightreign Specific Tab Bar
        else if (directory === "Nightreign"){
            return [
                {
                    title: "Nightreign Build Calculator",
                    onClick: (() => setActiveTabBar("Main"))
                },
                // {
                //     title: "Map Walk Thrus",
                //     onClick: (() => setActiveTabBar("Maps"))
                // },
                {
                    title: "Boss Stats",
                    onClick: (() => setActiveTabBar("Boss"))
                },
                {
                    title: "Saved Relic Lineups (BETA)",
                    onClick: (() => setActiveTabBar("Saved"))
                }
            ]
        }

        // WarHammer Specific Tab Bar
        else if (directory === "Warhammer"){
            return [
                {
                    title: "Build Your Army",
                    onClick: (() => setActiveTabBar("Main"))
                },
                {
                    title: "Use Your Army",
                    onClick: (() => setActiveTabBar("Boss"))
                },
                {
                    title: "Saved Armies (BETA)",
                    onClick: (() => setActiveTabBar("Boss"))
                }
            ]
        }

        // Pokédex Specific Tab Bar
        else if (directory === "Pokedex"){
            return [
                {
                    title: "Pokédex",
                    onClick: (() => setActiveTabBar("Pokédex"))
                },
                {
                    title: "Team Collector",
                    onClick: (() => setActiveTabBar("Team Collector"))
                },
                {
                    title: "Test Space",
                    onClick: (() => setActiveTabBar("Test Space"))
                },
                {
                    title: "Battle Data",
                    onClick: (() => setActiveTabBar("Battle Data"))
                },
                // {
                //     title: "Back to Projects",
                //     onClick: (() => {
                //         setActiveTabBar("Ongoing Projects")
                //         router.push("/showcases/projects/menu")
                //     })
                // }
            ]
        }

        // Arapahoe Young Republicans Hub Tab Bar
        else if (directory === "ArapahoeYR"){
            return [
                {
                    title: "Home",
                    onClick: (() => setActiveTabBar("Home"))
                },
                {
                    title: "Calendar",
                    onClick: (() => setActiveTabBar("Calendar"))
                },
                {
                    title: "Gallery",
                    onClick: (() => setActiveTabBar("Gallery"))
                },
                {
                    title: "Colorado Budget",
                    onClick: (() => setActiveTabBar("Colorado Budget"))
                },
                {
                    title: "Socials",
                    onClick: (() => setActiveTabBar("Socials"))
                }
            ]
        }

        else if (directory === "foodbusinessgroup"){
            return null
        }

        // User
        else if (token){
            // return userTabs(setActiveTabBar, router, isMobile)
            return portfolioTabs(setActiveTabBar, router, isMobile)
        }

        // Guest
        else if (!token){
            // return guestTabs(setActiveTabBar, router, isMobile)
            return portfolioTabs(setActiveTabBar, router, isMobile)
        }
    }


//////////
// MAIN //
//////////

    // Bar colours: the site's usual navy and lime, or the Colorado flag on the Arapahoe YR Hub
    const barColors = directory === "ArapahoeYR"
        ? AYR_TAB_COLORS
        : { background: '#11013b', accent: 'lime', border: 'white' }
    const barBg = barColors.background
    const barAccent = barColors.accent
    // The selected tab: its own background and text colour if the bar has them (the AYR Hub's is flag red)
    const activeBg = barColors.activeBg || barBg
    const activeText = barColors.activeText || barAccent

    function MAIN(){
        if (loading){
            return
        }
        if (!tabs || tabs == []){
            return
        }
        // Phones: a hamburger button that opens the tabs in a side menu
        else if (isMobile){
            return <MobileMenu tabs={tabs} activeTab={activeTabBar} colors={barColors} />
        }
        else{
            return(
                <OstrichTabBar 
                // A new bar for each set of tabs, kept in step with the active tab (pages set it on load)
                key={tabs.map((t) => t.title).join("|")}
                value={activeTabBar || undefined}
                startingTabByTitle={activeTabBar}
                startedActive={true}
                tabs={tabs}
                style={{
                    height: 55, width: '100%', borderBottom: 0, padding: 0, margin: 0, marginBottom: 20,
                    boxShadow:'5px 10px 15px 5px rgba(40, 40, 40, 0.4)',
                    boxSizing: 'border-box', position: 'sticky'
                }}

                titleStyle={{
                    fontFamily: "Gilroy", fontWeight: 500, fontSize: 17,
                    color: 'white', alignItems: 'center', 
                }}
                activeTitleStyle={
                    {color: activeText,  fontWeight: 700, fontSize: 18,}
                }
                hoverTitleStyle={
                    {color: barAccent,  fontWeight: 600, fontSize: 18,}
                }
        
                tabStyle={{
                    borderLeft: `1px solid ${barColors.border}`, borderRight: `1px solid ${barColors.border}`,
                    backgroundColor: barBg, color: "#efefef",
                    borderRadius: 0, padding: 0,
                }}
                hoverTabStyle={{
                    backgroundColor: barBg, 
                    color: barAccent
                }}
                activeTabStyle={{
                    borderLeft: `3px solid ${barColors.activeBg ? barColors.border : barAccent}`, borderRight: `3px solid ${barColors.activeBg ? barColors.border : barAccent}`,
                    color: activeText, backgroundColor: activeBg
                }}

                drawerStyle={
                    {color: 'black'}
                }
                
        
              />
            )
        }
    }

    return MAIN()    
}


// Three white lines, for the hamburger button
const HAMBURGER_ICON = "data:image/svg+xml;utf8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>'
)

// Phones: the header is a bar with a hamburger button and the current tab's name. The button opens
// the tabs in a menu that slides in from the left; tabs with a dropdown list their drawers under a toggle.
function MobileMenu({ tabs, activeTab, colors }) {
    const [open, setOpen] = useState(false)
    const [expanded, setExpanded] = useState(null)   // title of the tab whose drawers are showing
    const accent = colors.accent
    const activeText = colors.activeText || accent

    // Escape closes the menu, and the page behind it doesn't scroll while it's open
    useEffect(() => {
        if (!open) return
        const onKey = (e) => e.key === "Escape" && setOpen(false)
        const overflow = document.body.style.overflow
        document.body.style.overflow = "hidden"
        window.addEventListener("keydown", onKey)
        return () => {
            document.body.style.overflow = overflow
            window.removeEventListener("keydown", onKey)
        }
    }, [open])

    const choose = (action) => {
        setOpen(false)
        action?.()
    }
    // A drawer is a title, or { title, onClick, manualOnClick } that handles its own click
    const drawerTitle = (d) => (typeof d === "string" ? d : d?.title)
    const pickDrawer = (tab, d) => choose(() => (typeof d === "object" && d?.manualOnClick ? d.onClick?.() : tab.dropdown?.onDrawerClick?.(drawerTitle(d))))

    // Labels centred in their row, with room above and below so they don't touch the dividers
    const itemStyle = { width: "100%", minHeight: 52, height: "auto", margin: 0, padding: "12px 20px", boxSizing: "border-box", borderRadius: 0, display: "flex", alignItems: "center", justifyContent: "flex-start", backgroundColor: "transparent", border: "none", boxShadow: "none" }
    const itemLabel = (on) => ({ fontFamily: "Gilroy", fontSize: 17, fontWeight: on ? 700 : 500, color: on ? activeText : "white", textAlign: "left", whiteSpace: "normal" })

    return (
        <>
            <div style={{
                position: "sticky", top: 0, zIndex: 100, height: 55, marginBottom: 20, display: "flex", alignItems: "center", gap: 6,
                backgroundColor: colors.background, boxShadow: "5px 10px 15px 5px rgba(40, 40, 40, 0.4)", padding: "0 8px", boxSizing: "border-box",
            }}>
                <OstrichButton
                    imgSrc={HAMBURGER_ICON}
                    imgOnly
                    imageStyle={{ width: 26, height: 26 }}
                    aria-label="Open menu"
                    aria-expanded={open}
                    onClick={() => setOpen(true)}
                    hoverDarken={0}
                    style={{ width: 44, height: 44, minHeight: 0, margin: 0, padding: 0, borderRadius: 8, backgroundColor: "transparent", border: "none", boxShadow: "none", display: "flex", alignItems: "center", justifyContent: "center" }}
                />
                <span style={{ fontFamily: "Gilroy", fontSize: 18, fontWeight: 700, color: activeText, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {tabs.find((t) => t.title === activeTab)?.title || ""}
                </span>
            </div>

            {/* Backdrop, then the menu itself */}
            <div
                onClick={() => setOpen(false)}
                style={{ position: "fixed", inset: 0, zIndex: 1000, backgroundColor: "rgba(10, 5, 30, 0.5)", opacity: open ? 1 : 0, pointerEvents: open ? "auto" : "none", transition: "opacity 200ms" }}
            />
            <nav
                aria-label="Menu"
                aria-hidden={!open}
                style={{
                    position: "fixed", top: 0, bottom: 0, left: 0, zIndex: 1001, width: "min(300px, 85vw)", overflowY: "auto",
                    backgroundColor: colors.background, boxShadow: "4px 0 20px rgba(0, 0, 0, 0.35)",
                    transform: open ? "translateX(0)" : "translateX(-105%)", transition: "transform 220ms ease",
                    visibility: open ? "visible" : "hidden",
                }}
            >
                <div style={{ display: "flex", justifyContent: "flex-end", padding: "6px 8px" }}>
                    <OstrichButton
                        label="✕"
                        aria-label="Close menu"
                        onClick={() => setOpen(false)}
                        hoverDarken={0}
                        style={{ width: 44, height: 44, minHeight: 0, margin: 0, padding: 0, backgroundColor: "transparent", border: "none", boxShadow: "none" }}
                        labelStyle={{ color: "white", fontSize: 20, fontFamily: "Gilroy" }}
                    />
                </div>
                {tabs.map((tab) => {
                    const on = tab.title === activeTab
                    const drawers = tab.dropdown?.drawers || []
                    const showing = expanded === tab.title
                    return (
                        <div key={tab.title} style={{ borderLeft: `4px solid ${on ? accent : "transparent"}`, borderTop: "1px solid rgba(255, 255, 255, 0.12)" }}>
                            <div style={{ display: "flex", alignItems: "center" }}>
                                <OstrichButton label={tab.title} onClick={() => choose(tab.onClick)} hoverDarken={0} style={itemStyle} labelStyle={itemLabel(on)} />
                                {drawers.length > 0 && (
                                    <OstrichButton
                                        label={showing ? "▴" : "▾"}
                                        aria-label={`${showing ? "Hide" : "Show"} ${tab.title} pages`}
                                        aria-expanded={showing}
                                        onClick={() => setExpanded(showing ? null : tab.title)}
                                        hoverDarken={0}
                                        style={{ width: 48, minWidth: 48, height: 52, minHeight: 0, margin: 0, padding: 0, borderRadius: 0, display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "transparent", border: "none", boxShadow: "none" }}
                                        labelStyle={{ color: "white", fontSize: 16 }}
                                    />
                                )}
                            </div>
                            {showing && drawers.map((d) => (
                                <OstrichButton
                                    key={drawerTitle(d)}
                                    label={drawerTitle(d)}
                                    onClick={() => pickDrawer(tab, d)}
                                    hoverDarken={0}
                                    style={{ ...itemStyle, minHeight: 44, padding: "10px 20px 10px 36px" }}
                                    labelStyle={{ ...itemLabel(false), fontSize: 15, color: "rgba(255, 255, 255, 0.85)" }}
                                />
                            ))}
                        </div>
                    )
                })}
            </nav>
        </>
    )
}
