"use client"

import { MiniChart } from "@/registry/bips/ui/mini-chart"

const RISING = [42, 41.2, 43.5, 44.1, 43.2, 45.8, 46.4, 45.9, 47.7, 49.2, 48.6, 50.3]
const FALLING = [50.3, 49.8, 50.6, 48.9, 47.2, 47.9, 46.1, 45.4, 46.2, 44.1, 43.8, 42.6]
// Yesterday's close, for the dashed line.
const PREVIOUS_CLOSE = 46

const OPTIONS = [
  { label: "Default", props: { data: RISING } },
  { label: "No area, with a dot", props: { data: RISING, area: false, dot: true } },
  { label: "Against yesterday's close", props: { data: FALLING, baseline: PREVIOUS_CLOSE } },
]

export default function MiniChartOptions() {
  return (
    <ul className="grid w-full max-w-lg gap-3 sm:grid-cols-3">
      {OPTIONS.map((option) => (
        <li
          key={option.label}
          className="flex items-center gap-4 rounded-2xl border bg-card p-4 text-card-foreground shadow-sm sm:block"
        >
          <MiniChart {...option.props} className="h-10 w-24 shrink-0 sm:h-12 sm:w-full" aria-label={option.label} />
          <p className="text-xs text-muted-foreground sm:mt-3">{option.label}</p>
        </li>
      ))}
    </ul>
  )
}
