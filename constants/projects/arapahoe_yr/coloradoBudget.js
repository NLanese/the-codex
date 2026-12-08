// Colorado state budget, FY 2026-27 (July 1, 2026 - June 30, 2027), General Fund.
// All amounts are in millions of dollars. Update this file when a new forecast comes out.
//
// The General Fund is the state's main operating budget (mostly income and sales tax).
// Other money (federal funds, fees, cash funds) brings the all-funds budget to about $49.7 billion.

export const BUDGET = {
    fiscalYear: "FY 2026-27",
    asOf: "September 2026 forecast",

    // Top bars
    income: 18862.7,    // Gross General Fund revenue (LCS Sept 2026, Table 11A)
    spending: 18749.2,  // Total General Fund expenditures (LCS Sept 2026, Table 1, line 13)
    allFunds: 49694.4,  // All-funds operating appropriations (JBC Appropriations Report)

    // Pieces of the two top bars (largest first). The component shows the 10 largest and puts the rest
    // in "Everything else" (the bar's total minus those 10), so the bar always adds up to the total.
    //
    // Income: individual income tax is shown after the $2.2B of income tax set aside for specific programs
    // (State Education Fund, Healthy School Meals, affordable housing, Kids Matter). Those set-asides come
    // from income taxes overall; they're taken off individual income tax here because a bar can't show negatives.
    incomeSegments: [
        { label: "Individual income tax", amount: 10773.5, note: "after $2.2B set aside for specific programs" },
        { label: "Sales tax", amount: 4783.5 },
        { label: "Corporate income tax", amount: 1756.1 },
        { label: "Insurance premium tax", amount: 622.3 },
        { label: "Proposition EE tobacco taxes", amount: 268.8 },
        { label: "Use tax", amount: 219.1 },
        { label: "Retail marijuana sales tax", amount: 172.8 },
        { label: "Investment income", amount: 108.5 },
        { label: "Liquor tax", amount: 55.4 },
        { label: "Other income", amount: 38.9 },
        { label: "Firearms and ammunition tax", amount: 22.6 },
        { label: "Tobacco products tax", amount: 22.3 },
        { label: "Cigarette tax", amount: 17.6 },
        { label: "Court receipts", amount: 1.2 },
        { label: "Pari-mutuel wagering tax", amount: 0.2 },
    ],
    // Spending: General Fund appropriations by department (see `departments` below). "Everything else"
    // covers the smaller departments, the TABOR refund, rebates and transfers.
    spendingSegmentsFrom: "departments",
    otherSpendingLabel: "Everything else (smaller departments, TABOR refund, rebates and transfers)",

    // Where the money comes from (LCS Sept 2026, Tables 11A-11D)
    incomeBreakdown: [
        {
            id: "income-tax", label: "Income taxes (to the General Fund)", amount: 12529.6,
            parts: [
                { label: "Individual income tax", amount: 12969.3 },
                { label: "Corporate income tax", amount: 1756.1 },
                { label: "Diverted to State Education Fund", amount: -1240.5 },
                { label: "Diverted for Healthy School Meals", amount: -346.1 },
                { label: "Diverted for affordable housing", amount: -372.1 },
                { label: "Diverted to Kids Matter Account", amount: -237.1 },
            ],
        },
        {
            id: "sales", label: "Sales, use and excise taxes", amount: 5562.0,
            parts: [
                { label: "Sales tax", amount: 4783.5 },
                { label: "Proposition EE tobacco taxes", amount: 268.8 },
                { label: "Use tax", amount: 219.1 },
                { label: "Retail marijuana sales tax", amount: 172.8 },
                { label: "Liquor tax", amount: 55.4 },
                { label: "Firearms and ammunition tax", amount: 22.6 },
                { label: "Tobacco products tax", amount: 22.3 },
                { label: "Cigarette tax", amount: 17.6 },
            ],
        },
        {
            id: "other", label: "Other revenue", amount: 771.1,
            parts: [
                { label: "Insurance premium tax", amount: 622.3 },
                { label: "Investment income", amount: 108.5 },
                { label: "Other income", amount: 38.9 },
                { label: "Court receipts", amount: 1.2 },
                { label: "Pari-mutuel wagering tax", amount: 0.2 },
            ],
        },
    ],

    // Where the money goes (LCS Sept 2026, Table 1, lines 6-12)
    spendingBreakdown: [
        { id: "appropriations", label: "Appropriations (department budgets)", amount: 17053.8 },
        { id: "rebates", label: "Rebates and expenditures", amount: 533.2 },
        { id: "transfers", label: "Transfers to other funds", amount: 495.0 },
        { id: "tabor", label: "TABOR refund", amount: 463.7 },
        { id: "capital", label: "Capital construction transfers", amount: 152.9 },
        { id: "transportation", label: "Transportation transfers", amount: 50.5 },
    ],

    // General Fund appropriations by department (JBC FY 2026-27 Appropriations Report,
    // "Operating Appropriations by Department"). Totals $17,461.3M; this is a little more than the
    // appropriations line above because it also counts appropriations not subject to the reserve.
    departments: [
        { label: "Health Care Policy and Financing (Medicaid)", amount: 6022.2 },
        { label: "Education (K-12)", amount: 4586.7 },
        { label: "Higher Education", amount: 1653.7 },
        { label: "Human Services", amount: 1359.0 },
        { label: "Corrections", amount: 1189.4 },
        { label: "Judicial", amount: 930.4 },
        { label: "Treasury", amount: 482.3 },
        { label: "Early Childhood", amount: 298.9 },
        { label: "Public Safety", amount: 267.9 },
        { label: "Revenue", amount: 148.6 },
        { label: "Public Health and Environment", amount: 130.6 },
        { label: "Legislative Department", amount: 83.7 },
        { label: "Local Affairs", amount: 59.9 },
        { label: "Natural Resources", amount: 58.3 },
        { label: "Governor", amount: 54.7 },
        { label: "Law", amount: 32.3 },
        { label: "Personnel", amount: 32.1 },
        { label: "Labor and Employment", amount: 31.8 },
        { label: "Agriculture", amount: 18.4 },
        { label: "Military and Veterans Affairs", amount: 17.5 },
        { label: "Regulatory Agencies", amount: 3.0 },
    ],
    departmentsTotal: 17461.3,
}

export const BUDGET_SOURCES = [
    {
        label: "Legislative Council Staff, Economic & Revenue Forecast, September 2026",
        note: "Income and spending totals and breakdowns",
        url: "https://content.leg.colorado.gov/sites/default/files/sept2026-forecast-with-cover-for-remediation-and-posting-accessible_0.pdf",
    },
    {
        label: "Joint Budget Committee, FY 2026-27 Appropriations Report",
        note: "General Fund by department",
        url: "https://content.leg.colorado.gov/sites/default/files/FY26-27ApprRept_0.pdf",
    },
    {
        label: "Common Sense Institute, Colorado Budget Cheat Sheet",
        note: "Further reading on the budget shortfall",
        url: "https://www.commonsenseinstituteus.org/ResearchUploads/CSI%20Report%20-%20CO%20Budget%20Cheat%20Sheet.pdf",
    },
]

// Everything the budget view draws, in the shape it expects (shared with arapahoeBudget.js)
export const STATE_VIEW = {
    title: `Colorado state budget · ${BUDGET.fiscalYear}`,
    subtitle: `General Fund, the state's main operating budget. Projected from the ${BUDGET.asOf}.`,
    extraNote: `Counting federal money, fees and other funds, the full state budget is about $49.69B.`,
    income: BUDGET.income,
    spending: BUDGET.spending,
    incomeSegments: BUDGET.incomeSegments,
    otherIncomeLabel: "Everything else (smaller taxes and fees)",
    spendingSegments: BUDGET.departments,
    otherSpendingLabel: BUDGET.otherSpendingLabel,
    incomeBreakdown: BUDGET.incomeBreakdown.map((b) => ({
        ...b,
        details: b.parts,
        detailsNote: b.id === "income-tax" ? "Part of income tax revenue is set aside by law for specific programs before it reaches the General Fund." : null,
    })),
    spendingBreakdown: BUDGET.spendingBreakdown.map((b) => (b.id === "appropriations" ? {
        ...b,
        details: BUDGET.departments,
        detailsNote: `By department, from the Appropriations Report (total $17.46B; slightly more than the line above because it also counts appropriations that aren't subject to the reserve).`,
    } : b)),
    sources: BUDGET_SOURCES,
    glossary: [
        { term: "General Fund", definition: "The state's main operating account. About 95% of its money comes from income and sales taxes; federal money and fees mostly go to other funds." },
        { term: "Appropriations", definition: "Money the legislature authorizes each department to spend in the fiscal year, set mainly in the annual Long Bill." },
        { term: "TABOR refund", definition: "The Taxpayer's Bill of Rights (Colorado Constitution, Article X, Section 20) limits how much revenue the state may keep each year. Money above the limit is refunded to taxpayers." },
        { term: "Transfers", definition: "General Fund money moved into other state funds, such as for transportation or capital construction projects." },
    ],
}
