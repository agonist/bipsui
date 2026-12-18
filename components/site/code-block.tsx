import { highlight } from "@/lib/highlight"
import { cn } from "@/lib/utils"

import { CopyButton } from "./copy-button"
import { HighlightedCode } from "./highlighted-code"

export async function CodeBlock({
  code,
  lang = "tsx",
  title,
  className,
  bodyClassName,
}: {
  code: string
  lang?: "tsx" | "ts" | "bash" | "json"
  title?: string
  className?: string
  /** For the code itself, such as a max height: it scrolls while the copy button stays put. */
  bodyClassName?: string
}) {
  const html = await highlight(code.trim(), lang)
  return (
    <div className={cn("group relative overflow-hidden rounded-2xl border bg-card", className)}>
      {title && (
        <div className="flex h-10 items-center border-b px-4 font-mono text-xs text-muted-foreground">{title}</div>
      )}
      {/* Code scrolls under the button: its backing reaches the edge and fades out to the left. */}
      <div
        className={cn(
          "absolute top-0 right-0 z-10 bg-card shadow-[-14px_0_10px_var(--color-card)]",
          title ? "p-1" : "p-2"
        )}
      >
        <CopyButton value={code.trim()} />
      </div>
      <HighlightedCode html={html} className={bodyClassName} />
    </div>
  )
}
