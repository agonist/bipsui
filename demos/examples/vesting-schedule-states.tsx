"use client"

import * as React from "react"

import { VestingSchedule, type VestingScheduleProps } from "@/registry/bips/ui/vesting-schedule"

import { DemoButton, DemoControls } from "../demo-controls"
import { DEMO_TOKENS } from "../tokens"

const ARB = DEMO_TOKENS[6]
const UNI = DEMO_TOKENS[5]
const DAY = 86_400_000

type State = "cliff" | "vested"
type Grant = Omit<VestingScheduleProps, "onClaim">

// Dates depend on the viewer's clock, so the grants are made once, in the browser.
const noSubscribe = () => () => {}
let grantsOnThisPage: Record<State, Grant> | undefined

function browserGrants() {
  if (!grantsOnThisPage) {
    const now = Date.now()
    const advisorStart = now - 61 * DAY
    const seedStart = now - 790 * DAY
    grantsOnThisPage = {
      // Two months into two years, with a six-month cliff: time passes, nothing unlocks yet.
      cliff: {
        token: UNI,
        total: "36000",
        start: advisorStart,
        cliff: advisorStart + 182 * DAY,
        end: advisorStart + 730 * DAY,
      },
      // Two years of quarterly steps, all unlocked; the last two quarters are still to claim.
      vested: {
        token: ARB,
        total: "25000",
        claimed: "18750",
        start: seedStart,
        end: seedStart + 730 * DAY,
        unlock: { every: "quarter" },
      },
    }
  }
  return grantsOnThisPage
}

export default function VestingScheduleStates() {
  const grants = React.useSyncExternalStore(noSubscribe, browserGrants, () => null)
  const [state, setState] = React.useState<State>("cliff")
  const [claimed, setClaimed] = React.useState<string | undefined>(undefined)
  const grant = grants?.[state]

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="w-full rounded-[1.75rem] border bg-card p-2 text-card-foreground shadow-sm">
        <VestingSchedule
          key={state}
          token={grant?.token ?? UNI}
          total={grant?.total ?? "0"}
          claimed={claimed ?? grant?.claimed}
          start={grant?.start ?? 0}
          cliff={grant ? grant.cliff : 0}
          end={grant?.end ?? 0}
          unlock={grant?.unlock}
          loading={!grant}
          locale="en-GB"
          onClaim={async () => {
            await new Promise((resolve) => window.setTimeout(resolve, 1500))
            setClaimed(grant?.total)
          }}
        />
      </div>
      <DemoControls>
        <DemoButton
          pressed={state === "cliff"}
          onClick={() => {
            setState("cliff")
            setClaimed(undefined)
          }}
        >
          Before the cliff
        </DemoButton>
        <DemoButton
          pressed={state === "vested"}
          onClick={() => {
            setState("vested")
            setClaimed(undefined)
          }}
        >
          Fully vested
        </DemoButton>
      </DemoControls>
    </div>
  )
}
