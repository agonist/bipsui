import { afterEach } from "vitest"

// Component tests run in jsdom (a `// @vitest-environment jsdom` comment at the top of the
// file); the formatting tests run in Node and skip all of this.
if (typeof window !== "undefined") {
  const { cleanup } = await import("@testing-library/react")
  afterEach(cleanup)

  // jsdom has no matchMedia: answer "no preference", as most visitors' browsers do.
  window.matchMedia ??= (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    }) as MediaQueryList

  // It knows <dialog> but not how to open one. Like a browser, closing hands the focus back.
  const openers = new WeakMap<HTMLDialogElement, Element | null>()
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    openers.set(this, document.activeElement)
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
    const opener = openers.get(this)
    if (this.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
  }

  // Nor the observers: nothing is ever on screen or resized, which the components tolerate.
  class NoopObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  }
  window.IntersectionObserver ??= NoopObserver as unknown as typeof IntersectionObserver
  window.ResizeObserver ??= NoopObserver as unknown as typeof ResizeObserver
}
