import { hydrateRoot } from "react-dom/client"
import { renderToString } from "react-dom/server"
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react"
import { encode } from "uqr"
import { afterEach, describe, expect, it, vi } from "vitest"

import { setImmediate as realSetImmediate } from "node:timers"

import { ReceiveCard } from "./receive-card"

const ADDRESS = "0x8a3f1e7c29B04D6C5e0A91bf7d24C6E3A5F0B19d"
const OTHER = "0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984"
const BASE = { name: "Base", logo: "/logos/networks/8453.svg", color: "#0052FF" }
const USDC = { symbol: "USDC", logo: "/logos/tokens/usdc.svg", color: "#2775CA" }

// Motion keeps the requestAnimationFrame it finds when it loads, so the fake clock goes in before
// the imports and stays for the whole file (see swap-widget.test.tsx).
vi.hoisted(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  // jsdom has neither; each test that needs them defines its own.
  Reflect.deleteProperty(navigator, "clipboard")
  Reflect.deleteProperty(navigator, "share")
  vi.restoreAllMocks()
})

function stubClipboard(writeText: (text: string) => Promise<void>) {
  const spy = vi.fn<(text: string) => Promise<void>>(writeText)
  Object.defineProperty(navigator, "clipboard", { value: { writeText: spy }, configurable: true })
  return spy
}

function stubShare() {
  const spy = vi.fn<(data: ShareData) => Promise<void>>(() => Promise.resolve())
  Object.defineProperty(navigator, "share", { value: spy, configurable: true })
  return spy
}

/** What the polite live region announces. */
function announced(container: HTMLElement) {
  return container.querySelector('[aria-live="polite"]')?.textContent
}

/** Lets `ms` pass on the fake clock, settling the clipboard promise on the way. */
async function wait(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

/** A click from a mouse: a keyboard's Enter or Space reports `detail` 0. */
async function click(element: HTMLElement) {
  await act(async () => {
    fireEvent.click(element, { detail: 1 })
  })
}

/** A clipboard that answers only when the test says so. */
function pendingClipboard() {
  let settle: (() => void) | undefined
  stubClipboard(() => new Promise<void>((resolve) => (settle = resolve)))
  return { settle: () => act(async () => settle?.()) }
}

/** The labels inside the Copy button, the one leaving first. */
function labels(button: HTMLElement) {
  return Array.from(button.children) as HTMLElement[]
}

/** One turn of the real event loop, after which Node reports a rejection nothing handled. */
function nextTask() {
  return new Promise((resolve) => realSetImmediate(resolve))
}

/** The dark modules the path draws, as "x,y". Each subpath is one horizontal run of modules. */
function drawnModules(container: HTMLElement) {
  const path = container.querySelector('svg[role="img"] path')?.getAttribute("d") ?? ""
  const modules = new Set<string>()
  for (const run of path.split("M").slice(1)) {
    // A run starts at its left edge (half a module in when the corner is round) and its top
    // edge goes to the right end (half a module short when that corner is round).
    const [, left, top, right] = /^([\d.]+) (\d+)H([\d.]+)/.exec(run) ?? []
    for (let x = Math.floor(Number(left)); x < Math.ceil(Number(right)); x++) modules.add(`${x},${top}`)
  }
  return modules
}

/** The dark modules uqr encodes, minus the three finder patterns the card draws on its own. */
function encodedModules(value: string, ecc: "M" | "H") {
  const { size, data } = encode(value, { ecc, border: 0 })
  const inFinder = (x: number, y: number) => (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7)
  const modules = new Set<string>()
  data.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark && !inFinder(x, y)) modules.add(`${x},${y}`)
    })
  )
  return { size, modules }
}

describe("ReceiveCard", () => {
  describe("QR code", () => {
    it("draws every module uqr encodes for the address", () => {
      const { container } = render(<ReceiveCard address={ADDRESS} />)
      const { size, modules } = encodedModules(ADDRESS, "M")

      expect(screen.getByRole("img", { name: "QR code of this address" })).toBeTruthy()
      // Two modules of quiet zone on each side.
      expect(container.querySelector('svg[role="img"]')?.getAttribute("viewBox")).toBe(`-2 -2 ${size + 4} ${size + 4}`)
      expect(drawnModules(container)).toEqual(modules)
    })

    it("draws the three finder patterns in their corners", () => {
      const { container } = render(<ReceiveCard address={ADDRESS} />)
      const { size } = encode(ADDRESS, { ecc: "M", border: 0 })
      const rects = Array.from(container.querySelectorAll('svg[role="img"] rect')).map((rect) =>
        ["x", "y", "width"].map((name) => Number(rect.getAttribute(name)))
      )

      expect(rects).toEqual([
        [0.5, 0.5, 6],
        [2, 2, 3],
        [size - 6.5, 0.5, 6],
        [size - 5, 2, 3],
        [0.5, size - 6.5, 6],
        [2, size - 5, 3],
      ])
    })

    it("encodes value instead of the address when given, and says what it is", () => {
      const request = `ethereum:${ADDRESS}@8453?value=1e16`
      const { container } = render(<ReceiveCard address={ADDRESS} value={request} />)

      expect(drawnModules(container)).toEqual(encodedModules(request, "M").modules)
      expect(screen.getByRole("img", { name: "QR code of this payment request" })).toBeTruthy()
    })

    it("encodes the address when value is empty", () => {
      const { container } = render(<ReceiveCard address={ADDRESS} value="" />)

      expect(drawnModules(container)).toEqual(encodedModules(ADDRESS, "M").modules)
      expect(screen.getByRole("img", { name: "QR code of this address" })).toBeTruthy()
    })

    it("shows a note instead of a code too long to draw, and still copies", async () => {
      const writeText = stubClipboard(() => Promise.resolve())
      // 1,339 bytes: more than the highest error correction holds (1,273), less than medium (2,331).
      const request = `ethereum:${ADDRESS}?data=0x${"ab".repeat(640)}`
      const { container, rerender } = render(<ReceiveCard address={ADDRESS} value={request} token={USDC} />)

      expect(container.querySelector("svg[role='img']")).toBeNull()
      expect(container.querySelector("img")).toBeNull()
      expect(screen.getByText("This request is too long for a QR code. Copy the address instead.")).toBeTruthy()
      expect(screen.getByText("0x8a3f 1e7c 29B0 4D6C 5e0A 91bf 7d24 C6E3 A5F0 B19d")).toBeTruthy()
      await click(screen.getByRole("button", { name: "Copy address" }))
      expect(writeText).toHaveBeenCalledWith(ADDRESS)

      // Without a logo, medium error correction holds it.
      rerender(<ReceiveCard address={ADDRESS} value={request} />)
      expect(drawnModules(container)).toEqual(encodedModules(request, "M").modules)

      rerender(<ReceiveCard address={`0x${"ab".repeat(1200)}`} />)
      expect(screen.getByText("This address is too long for a QR code. Copy it instead.")).toBeTruthy()
    })

    it("raises error correction for a logo and leaves the modules behind it out", () => {
      const { container } = render(<ReceiveCard address={ADDRESS} token={USDC} />)
      const { size, modules } = encodedModules(ADDRESS, "H")
      const drawn = drawnModules(container)
      const center = size / 2
      const distance = (key: string) => {
        const [x, y] = key.split(",").map(Number)
        return Math.hypot(x + 0.5 - center, y + 0.5 - center)
      }
      const cleared = [...modules].filter((key) => !drawn.has(key))

      // Everything drawn is a real module, and only modules near the middle are missing.
      expect([...drawn].every((key) => modules.has(key))).toBe(true)
      expect(cleared.length).toBeGreaterThan(0)
      expect(Math.max(...cleared.map(distance))).toBeLessThan(size * 0.2)
      // Far under the 30% that the highest error correction gets back.
      expect(cleared.length / (size * size)).toBeLessThan(0.1)
      expect(drawn.has(`${Math.floor(center)},${Math.floor(center)}`)).toBe(false)
    })
  })

  describe("logo", () => {
    it("shows the token's logo in the middle", () => {
      const { container } = render(<ReceiveCard address={ADDRESS} token={USDC} network={BASE} />)
      const plate = container.querySelector('svg[role="img"]')?.parentElement

      expect(plate?.querySelector("img")?.getAttribute("src")).toBe(USDC.logo)
    })

    it("falls back to the network's logo", () => {
      const { container } = render(<ReceiveCard address={ADDRESS} network={BASE} />)
      const plate = container.querySelector('svg[role="img"]')?.parentElement

      expect(plate?.querySelector("img")?.getAttribute("src")).toBe(BASE.logo)
    })

    it("keeps the code plain without a token or network", () => {
      const { container } = render(<ReceiveCard address={ADDRESS} />)

      expect(container.querySelector("img")).toBeNull()
    })
  })

  describe("address", () => {
    it("shows a hex address in full, in groups of four after 0x", () => {
      const { container } = render(<ReceiveCard address={ADDRESS} name="mara.eth" />)
      const drawn = container.querySelector(".select-all")

      expect(screen.getByText("mara.eth")).toBeTruthy()
      expect(screen.getByText("0x8a3f 1e7c 29B0 4D6C 5e0A 91bf 7d24 C6E3 A5F0 B19d")).toBeTruthy()
      // Drawn without spaces, so selecting it copies the address as it is.
      expect(drawn?.textContent).toBe(ADDRESS)
      expect(drawn?.getAttribute("aria-hidden")).toBe("true")
      expect(Array.from(drawn?.children ?? []).map((group) => group.textContent)).toEqual([
        "0x8a3f",
        "1e7c",
        "29B0",
        "4D6C",
        "5e0A",
        "91bf",
        "7d24",
        "C6E3",
        "A5F0",
        "B19d",
      ])
    })

    it("leaves the spoken copy out of selections, so a drag copies the address once", () => {
      render(<ReceiveCard address={ADDRESS} />)
      const spoken = screen.getByText("0x8a3f 1e7c 29B0 4D6C 5e0A 91bf 7d24 C6E3 A5F0 B19d")

      expect(spoken.classList).toContain("sr-only")
      expect(spoken.classList).toContain("select-none")
    })

    it("makes the first and last groups stand out, not the prefix", () => {
      const { container } = render(<ReceiveCard address={ADDRESS} />)
      const strong = Array.from(container.querySelectorAll(".select-all b")).map((element) => element.textContent)

      expect(strong).toEqual(["8a3f", "B19d"])
    })

    it("groups other addresses after their prefix", () => {
      const bitcoin = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh"
      const solana = "7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV"
      const { container, rerender } = render(<ReceiveCard address={bitcoin} />)
      const strong = () => Array.from(container.querySelectorAll(".select-all b")).map((element) => element.textContent)

      expect(screen.getByText("bc1qxy2 kgdy gjrs qtzq 2n0y rf24 93p8 3kkf jhx0 wlh")).toBeTruthy()
      expect(strong()).toEqual(["qxy2", "wlh"])

      rerender(<ReceiveCard address={solana} />)
      expect(screen.getByText("7EcD hSYG xXys cszY Ep35 KHN8 vvw3 svAu LKTz XwCF LtV")).toBeTruthy()
      expect(strong()).toEqual(["7EcD", "LtV"])
    })
  })

  describe("network", () => {
    it("says to send only on the network, with its logo", () => {
      render(<ReceiveCard address={ADDRESS} network={BASE} />)
      const line = screen.getByText(/Only send assets on/).closest("p")

      expect(line?.textContent).toBe("Only send assets on Base to this address")
      expect(line?.querySelector("img")?.getAttribute("src")).toBe(BASE.logo)
    })

    it("has no network line without a network", () => {
      render(<ReceiveCard address={ADDRESS} />)

      expect(screen.queryByText(/Only send assets on/)).toBeNull()
    })
  })

  describe("copy", () => {
    it("copies the address, not the value, and says so", async () => {
      const writeText = stubClipboard(() => Promise.resolve())
      const onCopy = vi.fn<(address: string) => void>()
      const { container } = render(<ReceiveCard address={ADDRESS} value={`ethereum:${ADDRESS}`} onCopy={onCopy} />)

      await click(screen.getByRole("button", { name: "Copy address" }))

      expect(writeText).toHaveBeenCalledWith(ADDRESS)
      expect(onCopy).toHaveBeenCalledWith(ADDRESS)
      expect(announced(container)).toBe("Address copied")
      expect(screen.getByText("Copied")).toBeTruthy()

      await wait(1600)
      expect(announced(container)).toBe("")
    })

    it("swaps the label at once from the keyboard", async () => {
      stubClipboard(() => Promise.resolve())
      const { container } = render(<ReceiveCard address={ADDRESS} />)
      const button = screen.getByRole("button", { name: "Copy address" })

      // Enter and Space click a button with `detail` 0.
      await act(async () => {
        fireEvent.click(button, { detail: 0 })
      })

      expect(announced(container)).toBe("Address copied")
      // No fade: the old label is gone already, and the new one starts in full.
      expect(labels(button).map((label) => label.textContent)).toEqual(["Copied"])
      expect(labels(button)[0].style.opacity).toBe("1")
    })

    it("fades the label from a click, and names the button by the label it shows", async () => {
      stubClipboard(() => Promise.resolve())
      render(<ReceiveCard address={ADDRESS} />)
      const button = screen.getByRole("button", { name: "Copy address" })

      await click(button)

      expect(labels(button).map((label) => label.textContent)).toEqual(["Copy address", "Copied"])
      expect(labels(button)[1].style.opacity).not.toBe("1")
      // The label on its way out is hidden, so the name is not the two run together.
      expect(labels(button)[0].getAttribute("aria-hidden")).toBe("true")
      expect(screen.getByRole("button", { name: "Copied" })).toBe(button)
    })

    it("says when the clipboard refuses", async () => {
      stubClipboard(() => Promise.reject(new DOMException("Denied", "NotAllowedError")))
      const onCopy = vi.fn<(address: string) => void>()
      const { container } = render(<ReceiveCard address={ADDRESS} onCopy={onCopy} />)

      await click(screen.getByRole("button", { name: "Copy address" }))

      expect(onCopy).not.toHaveBeenCalled()
      expect(announced(container)).toBe("Couldn't copy the address")
      expect(screen.getByRole("button", { name: "Couldn't copy" })).toBeTruthy()
    })

    it("announces a second copy within 1.6 s again", async () => {
      stubClipboard(() => Promise.resolve())
      const { container } = render(<ReceiveCard address={ADDRESS} />)
      const live = container.querySelector('[aria-live="polite"]')!
      await click(screen.getByRole("button", { name: "Copy address" }))
      await wait(800)

      const added: Node[] = []
      const changes = new MutationObserver((records) => records.forEach((record) => added.push(...record.addedNodes)))
      changes.observe(live, { childList: true, characterData: true, subtree: true })
      await click(screen.getByRole("button", { name: "Copied" }))
      changes.disconnect()

      // Screen readers read what is added to the region; the same text left in place is not read.
      expect(added.map((node) => node.textContent)).toEqual(["Address copied"])
    })

    it("drops the answer when the address changes", async () => {
      stubClipboard(() => Promise.resolve())
      const { container, rerender } = render(<ReceiveCard address={ADDRESS} />)
      await click(screen.getByRole("button", { name: "Copy address" }))
      expect(announced(container)).toBe("Address copied")

      rerender(<ReceiveCard address={OTHER} />)

      expect(announced(container)).toBe("")
      expect(screen.getByRole("button", { name: "Copy address" })).toBeTruthy()
    })

    it("says nothing about a new address when an older copy settles", async () => {
      const clipboard = pendingClipboard()
      const onCopy = vi.fn<(address: string) => void>()
      const { container, rerender } = render(<ReceiveCard address={ADDRESS} onCopy={onCopy} />)
      await click(screen.getByRole("button", { name: "Copy address" }))

      rerender(<ReceiveCard address={OTHER} onCopy={onCopy} />)
      await clipboard.settle()

      // The old address was copied, so onCopy says so; the card, now on another address, does not.
      expect(onCopy).toHaveBeenCalledWith(ADDRESS)
      expect(announced(container)).toBe("")
      expect(screen.getByRole("button", { name: "Copy address" })).toBeTruthy()
    })

    it("does nothing when a copy settles after unmount", async () => {
      const clipboard = pendingClipboard()
      const onCopy = vi.fn<(address: string) => void>()
      const { unmount } = render(<ReceiveCard address={ADDRESS} onCopy={onCopy} />)
      await click(screen.getByRole("button", { name: "Copy address" }))

      unmount()
      const timers = vi.spyOn(window, "setTimeout")
      await clipboard.settle()

      expect(onCopy).not.toHaveBeenCalled()
      expect(timers).not.toHaveBeenCalled()
    })
  })

  describe("share", () => {
    it("has no Share button without a share sheet", () => {
      render(<ReceiveCard address={ADDRESS} />)

      expect(screen.queryByRole("button", { name: "Share address" })).toBeNull()
    })

    it("shares the address and name through the share sheet", async () => {
      const share = stubShare()
      render(<ReceiveCard address={ADDRESS} name="mara.eth" />)

      await click(screen.getByRole("button", { name: "Share address" }))

      expect(share).toHaveBeenCalledWith({ title: "mara.eth", text: ADDRESS })
    })

    it("stays silent when the share sheet is closed", async () => {
      Object.defineProperty(navigator, "share", {
        value: () => Promise.reject(new DOMException("Share canceled", "AbortError")),
        configurable: true,
      })
      const writeText = stubClipboard(() => Promise.resolve())
      const unhandled = vi.fn<(reason: unknown) => void>()
      process.on("unhandledRejection", unhandled)
      const { container } = render(<ReceiveCard address={ADDRESS} />)

      try {
        await click(screen.getByRole("button", { name: "Share address" }))
        await nextTask()
      } finally {
        process.off("unhandledRejection", unhandled)
      }

      expect(unhandled).not.toHaveBeenCalled()
      expect(writeText).not.toHaveBeenCalled()
      expect(announced(container)).toBe("")
    })

    it("copies instead when the frame does not allow sharing", async () => {
      Object.defineProperty(navigator, "share", {
        value: () => Promise.reject(new DOMException("Permission denied", "NotAllowedError")),
        configurable: true,
      })
      const writeText = stubClipboard(() => Promise.resolve())
      const { container } = render(<ReceiveCard address={ADDRESS} />)

      await click(screen.getByRole("button", { name: "Share address" }))

      expect(writeText).toHaveBeenCalledWith(ADDRESS)
      expect(announced(container)).toBe("Address copied")
    })

    it("adds Share after hydration, so the server markup matches", async () => {
      stubShare()
      const html = renderToString(<ReceiveCard address={ADDRESS} />)
      expect(html).not.toContain("Share address")

      const errors = vi.spyOn(console, "error").mockImplementation(() => {})
      const container = document.createElement("div")
      container.innerHTML = html
      document.body.append(container)
      const root = await act(async () => hydrateRoot(container, <ReceiveCard address={ADDRESS} />))

      expect(container.querySelector('[aria-label="Share address"]')).not.toBeNull()
      expect(errors).not.toHaveBeenCalled()
      act(() => root.unmount())
      container.remove()
    })
  })

  describe("without an address yet", () => {
    it("shows a placeholder, with nothing to copy or share", async () => {
      const writeText = stubClipboard(() => Promise.resolve())
      stubShare()
      const { container } = render(<ReceiveCard address="" value="ethereum:0x" network={BASE} />)
      expect(screen.getByText("Loading address")).toBeTruthy()
      expect(container.querySelector("svg[role='img']")).toBeNull()
      expect(screen.queryByRole("button", { name: "Share address" })).toBeNull()
      const button = screen.getByRole("button", { name: "Copy address" })
      expect(button.getAttribute("aria-disabled")).toBe("true")
      await click(button)
      expect(writeText).not.toHaveBeenCalled()
    })
  })

  describe("memo", () => {
    const XRP = "rEb8TK3gBgk5auZkwc6sHnwrGVJH8DuaLh"
    const TAG = { label: "Destination tag", value: "3042917" }

    it("shows it, says it is needed, and copies it on its own", async () => {
      const writeText = stubClipboard(() => Promise.resolve())
      const onCopy = vi.fn<(address: string) => void>()
      render(<ReceiveCard address={XRP} memo={TAG} onCopy={onCopy} />)
      expect(screen.getByText("3042917")).toBeTruthy()
      expect(screen.getByText(/Send it with the destination tag/)).toBeTruthy()
      await click(screen.getByRole("button", { name: "Copy destination tag" }))
      expect(writeText).toHaveBeenCalledWith("3042917")
      expect(screen.getByText("Destination tag copied")).toBeTruthy()
      // `onCopy` is about the address.
      expect(onCopy).not.toHaveBeenCalled()
    })

    it("goes along when the address is shared", async () => {
      const share = stubShare()
      render(<ReceiveCard address={XRP} memo={TAG} name="Treasury" />)
      await click(screen.getByRole("button", { name: "Share address" }))
      expect(share).toHaveBeenCalledWith({ title: "Treasury", text: `${XRP}\nDestination tag: 3042917` })
    })
  })
})
