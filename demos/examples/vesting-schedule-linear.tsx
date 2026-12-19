"use client"

import * as React from "react"

import { formatUnits } from "@/registry/bips/lib/crypto-format"
import { getVesting, VestingSchedule, type VestingTerms } from "@/registry/bips/ui/vesting-schedule"

import { DEMO_TOKENS } from "../tokens"
import { useInView } from "../use-in-view"

const UNI = DEMO_TOKENS[5]
const DAY = 86_400_000

// Dates depend on the viewer's clock, so the grant is made once, in the browser.
const noSubscribe = () => () => {}
let grantOnThisPage: VestingTerms | undefined

/** An investor grant: 250,000 UNI unlocking every moment over two years, seven months in. */
function browserGrant() {
  if (!grantOnThisPage) {
    const start = Date.now() - 213 * DAY
    grantOnThisPage = { total: "250000", decimals: UNI.decimals, start, end: start + 730 * DAY }
  }
  return grantOnThisPage
}

export default function VestingScheduleLinear() {
  const grant = React.useSyncExternalStore(noSubscribe, browserGrant, () => null)
  const [claimed, setClaimed] = React.useState("50000")
  // The claimable amount ticks every second: only while someone can see it.
  const [ref, inView] = useInView<HTMLDivElement>()

  return (
    <div ref={ref} className="w-full max-w-sm rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
      <VestingSchedule
        token={UNI}
        total="250000"
        claimed={claimed}
        start={grant?.start ?? 0}
        end={grant?.end ?? 0}
        loading={!grant || !inView}
        locale="en-GB"
        onClaim={async () => {
          await new Promise((resolve) => window.setTimeout(resolve, 1500))
          if (grant) setClaimed(formatUnits(getVesting(grant, Date.now()).vested, UNI.decimals))
        }}
      />
    </div>
  )
}
