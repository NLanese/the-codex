// React
import React, {useEffect, useState, useRef} from "react";

// Recoil
import { useAtom } from "jotai";
import { tokenState, tabBarState, directoryDataState } from "../../jotai/atoms";

// Next JS
import { useRouter } from "next/router";

// Components
import { OstrichTabBar } from "@ostrich_development/ostrich-components";

// Constants
import { guestTabs, userTabs, basicsTabs, portfolioTabs } from "../../constants/tabBars";
import useViewport from "../../constants/functions/useViewport";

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
                    // Placeholder: does nothing yet
                    title: "Team Collector",
                    clickable: false
                },
                {
                    title: "Back to Projects",
                    onClick: (() => {
                        setActiveTabBar("Ongoing Projects")
                        router.push("/showcases/projects/menu")
                    })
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

    function MAIN(){
        if (loading){
            return
        }
        if (!tabs || tabs == []){
            return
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
                    {color: 'lime',  fontWeight: 700, fontSize: 18,}
                }
                hoverTitleStyle={
                    {color: 'lime',  fontWeight: 600, fontSize: 18,}
                }
        
                tabStyle={{
                    borderLeft: "1px solid white", borderRight: "1px solid white",
                    backgroundColor: '#11013b', color: "#efefef",
                    borderRadius: 0, padding: 0,
                    // Phones: each tab only as wide as its name, and the bar swipes sideways
                    ...(isMobile ? {flex: '0 0 auto', width: 'auto', minWidth: 'max-content', padding: '0 16px'} : {}),
                }}
                tabListStyle={isMobile ? {overflowX: 'auto', flexWrap: 'nowrap', scrollbarWidth: 'none', backgroundColor: '#11013b'} : undefined}
                labelStyle={isMobile ? {whiteSpace: 'nowrap'} : undefined}
                hoverTabStyle={{
                    backgroundColor: '#11013b', 
                    color: 'lime'
                }}
                activeTabStyle={{
                    borderLeft: "3px solid lime", borderRight: "3px solid lime",
                    color: 'lime', backgroundColor: '#11013b'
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
