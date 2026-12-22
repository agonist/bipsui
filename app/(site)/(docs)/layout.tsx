import { MobileNav, Sidebar } from "@/components/site/sidebar"
import { NAV } from "@/lib/nav"

export default function DocsLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex max-w-7xl gap-10 px-4 pb-24 sm:px-6">
      <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-52 shrink-0 overflow-y-auto overscroll-contain [mask-image:linear-gradient(to_bottom,black_calc(100%-3rem),transparent)] py-6 lg:block">
        <Sidebar sections={NAV} />
      </aside>
      <main id="content" className="min-w-0 flex-1 pt-6 lg:pt-8">
        <MobileNav sections={NAV} />
        {children}
      </main>
    </div>
  )
}
