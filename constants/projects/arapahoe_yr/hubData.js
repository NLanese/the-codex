// Everything the Arapahoe Young Republicans Hub shows. Edit this file to update the page.

export const ORG = {
    name: "Arapahoe Young Republicans",
    intro: "Our home base: what's coming up, when we meet, and where to find us online.",
    // Shown in the "About" card on the Home tab
    about: [
        "The Arapahoe Young Republicans bring together young Republicans across Arapahoe County, Colorado.",
        "Check the Calendar tab for upcoming meetings and events, and the Socials tab to follow along.",
    ],
}

// "Chapter Priorities & Goals" on the Home tab (from the chapter's priorities flyer).
// `wide: true` makes a section span the full width with its list in two columns.
export const PRIORITIES = [
    {
        id: "campaigning",
        title: "Campaigning & Electioneering",
        items: [
            "Recruit members to run for office",
            "Organize candidate forums",
            "Organize candidate meet-and-greets",
            "Connect members with internships and staff positions",
            "Serve as election judges and poll watchers",
            "Door knocking and phone banking",
            "Interview candidates",
        ],
    },
    {
        id: "leadership",
        title: "Leadership Development",
        items: [
            "Sponsor members for leadership and fellowship programs",
            "Establish mentorships",
            "Organize networking events",
            "Increase involvement with the GOP",
            "Provide campaign management education",
            "Provide fundraising education",
        ],
    },
    {
        id: "policy",
        title: "Policy & Legislative Affairs",
        items: [
            "Invite legislators to speak on initiatives",
            "Organize visits to the State Capitol",
            "Attend legislative sessions and committee hearings",
            "Attend city council, county commissioner and school board meetings",
            "Hold educational events on various policy agendas",
        ],
    },
    {
        id: "civic",
        title: "Civic Education",
        items: [
            "Host policy speakers",
            "Host a book club",
            "Conduct workshops on parliamentary procedure",
            "Provide campaign finance education",
            "Develop educational materials on Colorado issues, the legislative process and current events",
            "Develop a newsletter or subscription",
        ],
    },
    {
        id: "community",
        title: "Community Involvement",
        wide: true,
        items: [
            "Participate in community service",
            "Participate in town festivals and parades",
            "Organize charitable fundraising events",
            "Write op-eds for news media",
            "Recognize outstanding community leaders",
            "Partner with other organizations for volunteer opportunities",
        ],
    },
]

// "Join Today!" card on the Home tab
export const JOIN_EMAIL = "YRS.Arapahoe@gmail.com"

// Events for the Calendar tab. Dates are "YYYY-MM-DD"; everything but title and date is optional.
// Example:
// {
//     id: "jan-meeting",
//     title: "Monthly Meeting",
//     date: "2027-01-14",
//     time: "6:30 PM",
//     location: "Centennial, CO",
//     description: "Our first meeting of the year.",
//     link: "https://...",          // RSVP or details page
// },
export const EVENTS = [
]

// Photos for the Gallery tab. Put the image files in public/assets/project_images/yrs/gallery/
// and list them here in the order the carousel should show them.
// Everything but src is optional; date is "YYYY-MM-DD".
const GALLERY_DIR = "/assets/project_images/yrs/gallery"

export const GALLERY = [
    { id: "happy-hour-2026", src: `${GALLERY_DIR}/happy_hour_2026.png`, caption: "This is an example caption. I dont really know what to put for this but you get the idea, a picture and a caption" },
    { id: "capital-2026", src: `${GALLERY_DIR}/capital_2026.png`, caption: "This is also an example caption. cool pictures" },
    { id: "xmas-2025", src: `${GALLERY_DIR}/xmas_2025.png`, caption: "This is a festive example caption. Christmas tree." },
]

// Accounts for the Socials tab. Leave url empty and the card shows "Coming soon".
export const SOCIALS = [
    { id: "instagram", platform: "Instagram", handle: "arapahoeyr", url: "https://www.instagram.com/arapahoeyr/", color: "#E1306C" },
    { id: "facebook", platform: "Facebook", handle: "Arapahoe County Republicans", url: "https://www.facebook.com/groups/5331134484/", color: "#1877F2" },
    { id: "x", platform: "X (Twitter)", handle: "@arapahoeYRs", url: "https://x.com/arapahoeYRs", color: "#000000" },
    { id: "email", platform: "Email", handle: "YRS.Arapahoe@gmail.com", url: "mailto:YRS.Arapahoe@gmail.com", color: "#BF0A30" },
]
