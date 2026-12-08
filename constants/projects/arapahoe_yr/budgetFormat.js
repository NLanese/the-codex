// Shared money formatting for the budget views (amounts are in millions of dollars)
// 18862.7 -> "$18.86B", 533.2 -> "$533.2M", -1240.5 -> "−$1.24B"
export function money(m) {
    const sign = m < 0 ? "−" : ""
    const v = Math.abs(m)
    return v >= 1000 ? `${sign}$${(v / 1000).toFixed(2)}B` : `${sign}$${v.toFixed(1)}M`
}
