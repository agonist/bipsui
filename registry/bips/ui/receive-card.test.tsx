import { hydrateRoot } from "react-dom/client"
import { renderToString } from "react-dom/server"
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react"
import { encode } from "uqr"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ReceiveCard } from "./receive-card"

const ADDRESS = "0x8a3F1e7C29b04D6c5E0a91Bf7d24C6e3A5f0B19d"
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

    it("encodes value instead of the address when given", () => {
      const request = `ethereum:${ADDRESS}@8453?value=1e16`
      const { container } = render(<ReceiveCard address={ADDRESS} value={request} />)

      expect(drawnModules(container)).toEqual(encodedModules(request, "M").modules)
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
      expect(screen.getByText("0x8a3F 1e7C 29b0 4D6c 5E0a 91Bf 7d24 C6e3 A5f0 B19d")).toBeTruthy()
      // Drawn without spaces, so selecting it copies the address as it is.
      expect(drawn?.textContent).toBe(ADDRESS)
      expect(drawn?.getAttribute("aria-hidden")).toBe("true")
      expect(Array.from(drawn?.children ?? []).map((group) => group.textContent)).toEqual([
        "0x8a3F",
        "1e7C",
        "29b0",
        "4D6c",
        "5E0a",
        "91Bf",
        "7d24",
        "C6e3",
        "A5f0",
        "B19d",
      ])
    })

    it("makes the first and last groups stand out, not the prefix", () => {
      const { container } = render(<ReceiveCard address={ADDRESS} />)
      const strong = Array.from(container.querySelectorAll(".select-all b")).map((element) => element.textContent)

      expect(strong).toEqual(["8a3F", "B19d"])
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

    it("works from the keyboard", async () => {
      stubClipboard(() => Promise.resolve())
      const { container } = render(<ReceiveCard address={ADDRESS} />)

      // Enter and Space click a button with `detail` 0.
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Copy address" }), { detail: 0 })
      })

      expect(announced(container)).toBe("Address copied")
    })

    it("says when the clipboard refuses", async () => {
      stubClipboard(() => Promise.reject(new DOMException("Denied", "NotAllowedError")))
      const onCopy = vi.fn<(address: string) => void>()
      const { container } = render(<ReceiveCard address={ADDRESS} onCopy={onCopy} />)

      await click(screen.getByRole("button", { name: "Copy address" }))

      expect(onCopy).not.toHaveBeenCalled()
      expect(announced(container)).toBe("Couldn't copy the address")
      expect(screen.getByText("Couldn't copy")).toBeTruthy()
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

    it("ignores a closed share sheet", async () => {
      Object.defineProperty(navigator, "share", {
        value: () => Promise.reject(new DOMException("Share canceled", "AbortError")),
        configurable: true,
      })
      const { container } = render(<ReceiveCard address={ADDRESS} />)

      await click(screen.getByRole("button", { name: "Share address" }))

      expect(announced(container)).toBe("")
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
})
