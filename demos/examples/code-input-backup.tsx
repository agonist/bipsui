"use client"

import * as React from "react"

import { CodeInput } from "@/registry/bips/ui/code-input"

const BACKUP_CODE = "K7Q2M9XD"

export default function CodeInputBackup() {
  const [round, setRound] = React.useState(0)

  return (
    <div className="w-full max-w-sm rounded-[1.75rem] border bg-card px-4 pt-5 pb-4 text-center text-card-foreground shadow-sm">
      <h3 className="text-base font-semibold">Use a backup code</h3>
      <p className="mx-auto mt-1 mb-5 max-w-64 text-sm text-pretty text-muted-foreground">
        Enter one of the codes you saved when you turned on two-step login.
      </p>
      <CodeInput
        key={round}
        length={8}
        characters="alphanumeric"
        groups={[4, 4]}
        label="Backup code"
        onComplete={async (code) => {
          await new Promise((resolve) => window.setTimeout(resolve, 600))
          if (code !== BACKUP_CODE) return false
          window.setTimeout(() => setRound((value) => value + 1), 2000)
        }}
      />
      <p className="mt-4 text-xs text-muted-foreground">
        The code is <span className="font-mono">K7Q2-M9XD</span>. Lowercase works too.
      </p>
    </div>
  )
}
