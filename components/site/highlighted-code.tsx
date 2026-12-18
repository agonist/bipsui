import { cn } from "@/lib/utils"

/** Renders shiki output. Safe in client components: it never imports shiki itself. */
export function HighlightedCode({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={cn(
        "overflow-x-auto p-4 pr-12 font-mono text-[13px] leading-6 [&_pre]:rounded-md [&_pre]:bg-transparent!",
        className
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
