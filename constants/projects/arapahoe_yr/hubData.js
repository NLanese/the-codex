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
    { id: "x", platform: "X (Twitter)", handle: "", url: "", color: "#000000" },
    { id: "email", platform: "Email", handle: "Young Replublicans of Arapahoe Email", url: "mailto:yrs@arapahoe@gmail.com", color: "#BF0A30" },
]
