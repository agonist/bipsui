"use client"

import * as React from "react"

import { formatUnits, parseUnits } from "@/registry/bips/lib/crypto-format"
import { ClosePositionDialog, PositionCard, type Position } from "@/registry/bips/ui/position-card"

import { DemoButton, DemoControls } from "./demo-controls"
import { DEMO_TOKENS } from "./tokens"
import { useInView } from "./use-in-view"

const [ETH] = DEMO_TOKENS

const OPENED: Omit<Position, "markPrice"> = {
  market: "ETH-PERP",
  side: "long",
  leverage: 10,
  size: "1.25",
  baseSymbol: "ETH",
  entryPrice: "3351.20",
  margin: "418.90",
  liquidationPrice: "3049.60",
  funding: "-1.84",
}

const START = 3412.55
const NEAR_LIQUIDATION = 3088.4

export default function PositionCardDemo() {
  const [ref, inView] = useInView<HTMLDivElement>()
  const [position, setPosition] = React.useState<typeof OPENED | null>(OPENED)
  const [target, setTarget] = React.useState(START)
  const [mark, setMark] = React.useState(START)
  const [closing, setClosing] = React.useState(false)
  const again = React.useRef<HTMLButtonElement>(null)

  React.useEffect(() => {
    if (!inView) return
    const timer = window.setInterval(
      () => setMark((price) => Math.round((price + (target - price) * 0.3 + (Math.random() - 0.5) * 4) * 100) / 100),
      1500
    )
    return () => window.clearInterval(timer)
  }, [inView, target])

  function moveTo(price: number) {
    setTarget(price)
    setMark(price)
  }

  async function close(share: number) {
    await new Promise((resolve) => window.setTimeout(resolve, 1100))
    setPosition(
      (open) =>
        open &&
        (share === 100
          ? null
          : {
              ...open,
              size: remaining(open.size, share),
              margin: remaining(open.margin, share),
              funding: remaining(open.funding ?? "0", share),
            })
    )
  }

  return (
    <div ref={ref} className="flex w-full max-w-md flex-col items-center gap-4">
      <div className="w-full rounded-[1.75rem] border bg-card p-5 text-card-foreground shadow-sm">
        {position ? (
          <PositionCard
            position={{ ...position, markPrice: mark.toFixed(2) }}
            token={ETH}
            onClose={() => setClosing(true)}
          />
        ) : (
          <div className="grid min-h-64 place-items-center text-center text-sm text-muted-foreground">
            <div>
              <p>No open positions.</p>
              <button
                ref={again}
                type="button"
                onClick={() => setPosition(OPENED)}
                className="mt-3 h-9 rounded-full bg-secondary px-4 font-medium text-secondary-foreground transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97]"
              >
                Open it again
              </button>
            </div>
          </div>
        )}
      </div>
      <ClosePositionDialog
        position={closing && position ? { ...position, markPrice: mark.toFixed(2) } : null}
        onDismiss={() => setClosing(false)}
        onConfirm={close}
        returnFocus={again}
      />
      <DemoControls>
        <DemoButton onClick={() => moveTo(NEAR_LIQUIDATION)}>Crash the price</DemoButton>
        <DemoButton onClick={() => moveTo(START)}>Recover</DemoButton>
      </DemoControls>
    </div>
  )
}

/** What is left after closing a share, exactly. */
function remaining(amount: string, share: number) {
  return formatUnits((parseUnits(amount, 18) * BigInt(100 - share)) / BigInt(100), 18)
}
