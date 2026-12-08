// Arapahoe County budget, 2026 (Jan 1 - Dec 31, 2026), all county funds, as adopted Dec. 9, 2025.
// All amounts are in millions of dollars. The 2027 budget is scheduled for adoption Dec. 8, 2026;
// update this file from the 2027 adopted budget once it's posted.
//
// Source: Arapahoe County 2026 Adopted Budget
//   - "County Revenues and Expenditures by Category" (Fund Revenue & Expenditures, p. 67)
//   - Appropriations by Elected Office/Department and fund (all funds matrix)
// Both include transfers between county funds ($40.25M on each side).

import { money } from "./budgetFormat"

const ADOPTED_BUDGET_URL = "https://www.arapahoeco.gov/files/c4ff11f7-c3d1-4a1d-b9bd-a818a67cc186/2026-Budget.pdf"

export const COUNTY_BUDGET = {
    year: "2026",
    income: 673.019650,     // Total County Revenues, 2026 Adopted
    spending: 667.459465,   // Total County Expenditures, 2026 Adopted

    // Revenue by category (2026 Adopted)
    revenue: [
        { label: "Taxes (property, sales & use, specific ownership)", amount: 359.008011 },
        { label: "Intergovernmental / grants (state & federal)", amount: 192.322959 },
        { label: "Transfers in (between county funds)", amount: 40.251226 },
        { label: "Charges for services", amount: 35.445875 },
        { label: "Interfund revenue", amount: 16.939681 },
        { label: "Licenses & permits", amount: 11.393540 },
        { label: "Other financing sources / misc.", amount: 9.534562 },
        { label: "Investment earnings / contributions", amount: 7.811796 },
        { label: "Fines & forfeits", amount: 0.312000 },
    ],

    // Appropriations by elected office / department, all funds (2026 Adopted). Totals $667,459,465.
    departments: [
        { label: "Sheriff's Office", amount: 161.587229 },
        { label: "Human Services", amount: 96.720245 },
        { label: "Administrative Services", amount: 78.624303 },
        { label: "Public Works & Development", amount: 56.807338 },
        { label: "Community Resources", amount: 52.186780 },
        { label: "Open Spaces", amount: 48.617033 },
        { label: "Facilities & Fleet Management", amount: 32.303503 },
        { label: "District Attorney", amount: 27.265743 },
        { label: "Information Technology", amount: 25.533978 },
        { label: "Public Health", amount: 25.273300 },
        { label: "Clerk & Recorder's Office", amount: 15.860845 },
        { label: "County Attorney", amount: 10.456241 },
        { label: "Human Resources", amount: 8.119030 },
        { label: "Assessor's Office", amount: 6.802904 },
        { label: "Finance", amount: 5.271910 },
        { label: "Commissioners' Office", amount: 4.916944 },
        { label: "Coroner's Office", amount: 3.530222 },
        { label: "Treasurer's Office", amount: 3.113263 },
        { label: "Aid to Agencies", amount: 3.079500 },
        { label: "Board of County Commissioners", amount: 1.389154 },
    ],

    // What the spending pays for (2026 Adopted)
    spendingByType: [
        { label: "Salaries & wages", amount: 267.752656 },
        { label: "Services & other", amount: 176.700275 },
        { label: "Employee benefits", amount: 73.988850 },
        { label: "Transfers (between county funds)", amount: 40.251226 },
        { label: "Capital outlay", amount: 38.917378 },
        { label: "Community programs", amount: 33.601138 },
        { label: "Supplies", amount: 25.738857 },
        { label: "Central services", amount: 10.509085 },
    ],
}

const top = [...COUNTY_BUDGET.departments].sort((a, b) => b.amount - a.amount)

export const COUNTY_VIEW = {
    title: `Arapahoe County budget · ${COUNTY_BUDGET.year}`,
    subtitle: "All county funds, as adopted by the Board of County Commissioners (Dec. 9, 2025).",
    extraNote: `Both totals include ${money(40.251226)} moved between county funds, which shows up once as income and once as spending.`,
    income: COUNTY_BUDGET.income,
    spending: COUNTY_BUDGET.spending,
    incomeSegments: COUNTY_BUDGET.revenue,
    otherIncomeLabel: "Everything else",
    spendingSegments: COUNTY_BUDGET.departments,
    otherSpendingLabel: "Everything else (smaller offices and departments)",
    incomeBreakdown: COUNTY_BUDGET.revenue.map((r, i) => ({ id: `rev-${i}`, ...r })),
    spendingBreakdown: [
        ...top.slice(0, 10).map((d, i) => ({ id: `dept-${i}`, ...d })),
        {
            id: "dept-other",
            label: "Other offices and departments",
            amount: top.slice(10).reduce((s, d) => s + d.amount, 0),
            details: top.slice(10),
        },
        {
            id: "by-type",
            label: "Same total, by what it pays for",
            amount: COUNTY_BUDGET.spending,
            details: COUNTY_BUDGET.spendingByType,
            summary: true,
        },
    ],
    sources: [
        { label: "Arapahoe County, 2026 Adopted Budget", note: "All figures on this view", url: ADOPTED_BUDGET_URL },
        { label: "Arapahoe County Finance, Budget page", note: "Current and past budgets, and the 2027 Recommended Budget", url: "https://www.arapahoeco.gov/Your-County/County-Departments/Finance/Budget" },
    ],
    glossary: [
        { term: "All county funds", definition: "Every county account together: the General Fund plus funds set aside for specific purposes, like Social Services, Road & Bridge and the Open Space sales tax." },
        { term: "Intergovernmental", definition: "Grants and payments to the county from the state and federal governments, and from other local governments (such as Centennial paying for Sheriff's Office patrols)." },
        { term: "Transfers", definition: "Money the county moves from one of its own funds to another. It counts once as income and once as spending." },
        { term: "Interfund revenue", definition: "Charges one county fund pays another for internal services, such as fleet or IT." },
    ],
}
