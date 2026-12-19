"use client"

import * as React from "react"

import { formatUnits } from "@/registry/bips/lib/crypto-format"
import { getVesting, VestingSchedule, type VestingTerms } from "@/registry/bips/ui/vesting-schedule"

import { DemoButton, DemoControls } from "./demo-controls"
import { DEMO_TOKENS } from "./tokens"

const ARB = DEMO_TOKENS[6]
const HOUR = 3_600_000

interface Grant {
  start: number
  cliff: number
  end: number
}

/** `months` calendar months away from `time`, in UTC. */
function addMonths(time: number, months: number) {
  const date = new Date(time)
  date.setUTCMonth(date.getUTCMonth() + months)
  return date.getTime()
}

/** A team grant 14 months in: the cliff has passed and the next monthly unlock is 4 days and 6 hours away. */
function teamGrant(): Grant {
  const nextUnlock = Math.ceil((Date.now() + 4 * 24 * HOUR + 6 * HOUR) / HOUR) * HOUR
  const start = addMonths(nextUnlock, -15)
  return { start, cliff: addMonths(start, 12), end: addMonths(start, 48) }
}

function terms(grant: Grant, claimed: string): VestingTerms {
  return { total: "48000", claimed, decimals: ARB.decimals, ...grant, unlock: { every: "month" } }
}

// Dates depend on the viewer's clock, so the grant is made once, in the browser: the server
// renders the placeholder, and a restart of the demo finds the same grant.
const noSubscribe = () => () => {}
let grantOnThisPage: Grant | undefined

function browserGrant() {
  grantOnThisPage ??= teamGrant()
  return grantOnThisPage
}

export default function VestingScheduleDemo() {
  const made = React.useSyncExternalStore(noSubscribe, browserGrant, () => null)
  // How far "Skip to the next unlock" has moved the grant back in time.
  const [skipped, setSkipped] = React.useState(0)
  const grant = made && { start: made.start - skipped, cliff: made.cliff - skipped, end: made.end - skipped }
  // The 12,000 ARB that unlocked at the cliff were claimed then; two monthly unlocks wait.
  const [claimed, setClaimed] = React.useState("12000")
  const failNext = React.useRef(false)
  const [armed, setArmed] = React.useState(false)

  /** Moves the grant back in time, so the next unlock is ten seconds away. */
  function skipAhead() {
    if (!grant) return
    const next = getVesting(terms(grant, claimed), Date.now()).next
    if (!next) return
    setSkipped(skipped + next.at - Date.now() - 10_000)
  }

  return (
    <div className="w-full max-w-sm space-y-3">
      <div className="rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 pt-1.5 pb-3">
          <h3 className="text-base font-semibold whitespace-nowrap">Team grant</h3>
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium whitespace-nowrap text-muted-foreground">
            Monthly · 1-year cliff
          </span>
        </div>
        <VestingSchedule
          token={ARB}
          total="48000"
          claimed={claimed}
          start={grant?.start ?? 0}
          cliff={grant?.cliff ?? 0}
          end={grant?.end ?? 0}
          unlock={{ every: "month" }}
          loading={!grant}
          locale="en-GB"
          onClaim={async () => {
            // Stands in for the wallet and the chain.
            await new Promise((resolve) => window.setTimeout(resolve, 1500))
            if (failNext.current) {
              failNext.current = false
              setArmed(false)
              throw new Error("User rejected the request")
            }
            if (grant) setClaimed(formatUnits(getVesting(terms(grant, claimed), Date.now()).vested, ARB.decimals))
          }}
        />
      </div>
      <DemoControls>
        <DemoButton onClick={skipAhead}>Skip to the next unlock</DemoButton>
        <DemoButton
          pressed={armed}
          onClick={() => {
            failNext.current = !failNext.current
            setArmed(failNext.current)
          }}
        >
          Reject the next claim
        </DemoButton>
      </DemoControls>
    </div>
  )
}
