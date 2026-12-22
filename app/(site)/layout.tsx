import { SiteFrame } from "@/components/site/site-frame"

/** Everything with the site's header and footer. The bare previews in app/view go without. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return <SiteFrame>{children}</SiteFrame>
}
