import type { Metadata } from "next"

import { WorstCaseLab } from "@/components/site/worst-case-lab"

export const metadata: Metadata = {
  title: "Worst case",
  robots: { index: false },
}

/**
 * Dev-only check page: every component with realistic worst-case data. The `.dev.tsx`
 * extension makes it a page only under `next dev` (see next.config.ts), so production
 * builds leave it out entirely.
 */
export default function WorstCasePage() {
  return <WorstCaseLab />
}
