import * as React from "react"

/**
 * Whether an element is on screen, so a demo's live feed only runs while someone can see it.
 * With `once`, it stays true after the first sighting: a sequence then starts when it is first
 * seen and plays to the end. False on the server and until the first check.
 */
export function useInView<T extends Element>({ once = false }: { once?: boolean } = {}) {
  const ref = React.useRef<T>(null)
  const [inView, setInView] = React.useState(false)

  React.useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting)
      if (once && entry.isIntersecting) observer.disconnect()
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [once])

  return [ref, inView] as const
}
