"use client"

import { PACKAGE_MANAGERS, shadcnCommand, usePackageManager } from "@/lib/package-manager"
import { cn } from "@/lib/utils"

import { CopyButton } from "./copy-button"
import { SegmentedTabs } from "./segmented-tabs"

/** A shadcn CLI command, in the reader's package manager. */
export function InstallCommand({ args, className }: { args: string; className?: string }) {
  const [manager, setManager] = usePackageManager()
  const command = shadcnCommand(manager, args)
  return (
    <div className={cn("overflow-hidden rounded-2xl border bg-card", className)}>
      <div className="flex items-center justify-between border-b px-2 py-1.5">
        <SegmentedTabs
          tabs={PACKAGE_MANAGERS}
          value={manager}
          onValueChange={setManager}
          label="Package manager"
          size="sm"
        />
        <CopyButton value={command} label="Copy command" />
      </div>
      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[13px]">
        <code>
          <span className="text-muted-foreground select-none">$ </span>
          {command}
        </code>
      </pre>
    </div>
  )
}
