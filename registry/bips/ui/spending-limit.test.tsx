import { renderToString } from "react-dom/server"
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { SpendingLimit, type SpendingLimitProps } from "./spending-limit"

// 11:00 in Paris on Friday 18 December.
const NOW = new Date("2026-12-18T10:00:00Z")
const ZONE = "Europe/Paris"
// Midnight in Paris, the start of 1 January.
const NEW_YEAR = "2026-12-31T23:00:00Z"

function renderLimit(props: Partial<SpendingLimitProps> = {}) {
  return render(<Limit {...props} />)
}

function Limit(props: Partial<SpendingLimitProps>) {
  return (
    <SpendingLimit
      label="Monthly limit"
      spent="1137.10"
      pending="42.40"
      limit="1500.00"
      currency="EUR"
      now={NOW}
      timeZone={ZONE}
      {...props}
    />
  )
}

/** The headline: what is left, or how far over. Intl's no-break spaces read as plain ones. */
function headline(container: HTMLElement) {
  return container.querySelector("p")?.textContent?.replace(/\s/g, " ")
}

function status(container: HTMLElement) {
  return (container.firstElementChild as HTMLElement).dataset.status
}

/** What the polite live region says. */
function announced(container: HTMLElement) {
  return container.querySelector('[aria-live="polite"]')?.textContent
}

/**
 * Where the bar's two layers end. The stripes move along from the left, the solid part scales
 * from it. Motion writes a full bar, at scale 1 or moved by 0%, as no transform.
 */
function bar(container: HTMLElement) {
  const [stripes, solid] = Array.from(container.querySelectorAll<HTMLElement>('[role="meter"] > div'))
  return { stripes: stripes.style.transform, solid: solid.style.transform }
}

/** The reset line for a limit that starts over on 1 January, in Paris. */
function reset(props: Partial<SpendingLimitProps>) {
  const { container, unmount } = renderLimit({ resetsAt: NEW_YEAR, ...props })
  const text = Array.from(container.querySelectorAll("span")).find((span) =>
    span.textContent?.startsWith("Resets")
  )?.textContent
  unmount()
  return text
}

const meter = () => screen.getByRole("meter", { name: "Monthly limit" })

describe("SpendingLimit wording", () => {
  it("leads with what is left of the limit, pending money counted", () => {
    const { container } = renderLimit()
    expect(headline(container)).toBe("€320.50 left of €1,500.00")
    expect(screen.getByText("€1,137.10 spent")).toBeTruthy()
    expect(screen.getByText("€42.40 pending")).toBeTruthy()
  })

  it("reads Limit reached at exactly the limit, whether the last of it is settled or pending", () => {
    const settled = renderLimit({ spent: "1500", pending: undefined })
    expect(headline(settled.container)).toBe("Limit reached all €1,500.00 used")
    expect(status(settled.container)).toBe("reached")
    settled.unmount()

    const { container } = renderLimit({ spent: "1457.60", pending: "42.40" })
    expect(headline(container)).toBe("Limit reached all €1,500.00 used")
  })

  it("says how far over the limit spending went", () => {
    const { container } = renderLimit({ spent: "1512.40", pending: undefined })
    expect(headline(container)).toBe("€12.40 over your limit of €1,500.00")
    expect(status(container)).toBe("over")
  })

  it("goes over when a pending payment crosses the limit", () => {
    const { container } = renderLimit({ spent: "1480.00", pending: "32.40" })
    expect(headline(container)).toBe("€12.40 over your limit of €1,500.00")
    expect(screen.getByText("€1,480.00 spent")).toBeTruthy()
    expect(screen.getByText("€32.40 pending")).toBeTruthy()
  })

  it("leaves pending out of the legend when there is none", () => {
    const { container } = renderLimit({ pending: "0" })
    expect(headline(container)).toBe("€362.90 left of €1,500.00")
    expect(screen.queryByText(/pending/)).toBeNull()
  })

  it("reads a zero limit as reached, and any payment as over", () => {
    const empty = renderLimit({ spent: "0", pending: undefined, limit: "0" })
    expect(headline(empty.container)).toBe("Limit reached your limit is €0.00")
    expect(meter().getAttribute("aria-valuenow")).toBe("100")
    empty.unmount()

    const { container } = renderLimit({ spent: "0", pending: "4.99", limit: "0" })
    expect(headline(container)).toBe("€4.99 over your limit of €0.00")
  })

  it("draws the bar where the status says when money comes back", () => {
    // A refund on a zero limit: something is left, so the bar is empty, not full.
    const refund = renderLimit({ spent: "-5", pending: undefined, limit: "0" })
    expect(status(refund.container)).toBe("within")
    expect(bar(refund.container).solid).toBe("scaleX(0)")
    expect(meter().getAttribute("aria-valuenow")).toBe("0")
    refund.unmount()

    // A pending refund comes off the solid part: €10.00 left, so the bar stops short.
    const { container } = renderLimit({ spent: "1500", pending: "-10" })
    expect(status(container)).toBe("warning")
    expect(bar(container).solid).not.toBe("none")
  })

  it("shows the whole limit left when nothing is spent", () => {
    const { container } = renderLimit({ spent: "0", pending: undefined })
    expect(headline(container)).toBe("€1,500.00 left of €1,500.00")
    expect(status(container)).toBe("within")
    expect(meter().getAttribute("aria-valuenow")).toBe("0")
  })

  it("keeps every digit of huge amounts", () => {
    const { container } = renderLimit({
      spent: "12345678901234567.89",
      pending: "98765432109876.54",
      limit: "99999999999999999.99",
    })
    expect(headline(container)).toBe("€87,555,555,666,655,555.56 left of €99,999,999,999,999,999.99")
  })
})

describe("SpendingLimit currencies", () => {
  it("has no decimals in yen", () => {
    const { container } = renderLimit({ spent: "6800", pending: "1200", limit: "10000", currency: "JPY" })
    expect(headline(container)).toBe("¥2,000 left of ¥10,000")
    expect(screen.getByText("¥6,800 spent")).toBeTruthy()
  })

  it("has three in Bahraini dinars", () => {
    const { container } = renderLimit({ spent: "100.125", pending: "0.5", limit: "250", currency: "BHD" })
    expect(headline(container)).toBe("BHD 149.375 left of BHD 250.000")
    expect(screen.getByText("BHD 0.500 pending")).toBeTruthy()
  })

  it("cuts digits beyond the currency's precision before adding up, as they are shown", () => {
    // 0.019 shows as €0.01, so €0.99 is left, not €0.981 shown as €0.98.
    const { container } = renderLimit({ spent: "0.019", pending: undefined, limit: "1" })
    expect(headline(container)).toBe("€0.99 left of €1.00")
  })

  it("formats in the locale given", () => {
    const { container } = renderLimit({ locale: "fr-FR" })
    expect(headline(container)).toBe("320,50 € left of 1 500,00 €")
  })
})

describe("SpendingLimit status", () => {
  it("turns amber from 80% of the limit by default, pending money included", () => {
    const below = renderLimit({ spent: "1157.59", pending: "42.40" })
    expect(status(below.container)).toBe("within")
    below.unmount()

    const { container } = renderLimit({ spent: "1157.60", pending: "42.40" })
    expect(status(container)).toBe("warning")
    expect(headline(container)).toBe("€300.00 left of €1,500.00")
    expect(container.querySelector('[role="meter"] > .bg-warning')).toBeTruthy()
  })

  it("compares exactly where floating point would not: 0.08 of 0.10 is 80%", () => {
    // 0.08 / 0.1 is 0.7999999999999999 in floating point.
    const { container } = renderLimit({ spent: "0.08", pending: undefined, limit: "0.10", currency: "USD" })
    expect(status(container)).toBe("warning")
  })

  it("compares amounts beyond a float's precision exactly", () => {
    // As floats these are equal to 80%; exactly, they are a cent short of it.
    const { container } = renderLimit({ spent: "7999999999999999.99", pending: undefined, limit: "10000000000000000" })
    expect(status(container)).toBe("within")
  })

  it("takes its own threshold", () => {
    const below = renderLimit({ spent: "749.99", pending: undefined, warnAt: 0.5 })
    expect(status(below.container)).toBe("within")
    below.unmount()

    const { container } = renderLimit({ spent: "700", pending: "50", warnAt: 0.5 })
    expect(status(container)).toBe("warning")
  })

  it("stays neutral to the limit with warnAt 1, then turns red", () => {
    const close = renderLimit({ spent: "1499.99", pending: undefined, warnAt: 1 })
    expect(status(close.container)).toBe("within")
    close.unmount()

    const { container } = renderLimit({ spent: "1500", pending: undefined, warnAt: 1 })
    expect(status(container)).toBe("reached")
    expect(container.querySelector('[role="meter"] > .bg-negative')).toBeTruthy()
  })

  it("fills the bar over the limit instead of overflowing it", () => {
    const { container } = renderLimit({ spent: "3000", pending: undefined })
    expect(bar(container).solid).toBe("none")
  })

  it("scales the bar to what was used when pending money takes it over", () => {
    const { container } = renderLimit({ spent: "1480", pending: "32.40" })
    // 1,480 of 1,512.40 is solid; the stripes run to the end.
    expect(bar(container)).toEqual({ solid: "scaleX(0.9786)", stripes: "none" })
  })

  it("draws pending money after the money spent, within the limit", () => {
    const { container } = renderLimit({ spent: "600", pending: "300" })
    expect(bar(container)).toEqual({ solid: "scaleX(0.4)", stripes: "translateX(-40%)" })
  })
})

describe("SpendingLimit reset", () => {
  it("words the reset from the current day", () => {
    expect(reset({ now: new Date("2026-12-31T10:00:00Z") })).toBe("Resets tomorrow")
    // 23:30 in Paris is still the day before.
    expect(reset({ now: new Date("2026-12-31T22:30:00Z") })).toBe("Resets tomorrow")
    expect(reset({ now: new Date("2026-12-20T10:00:00Z") })).toBe("Resets in 12 days")
    expect(reset({ now: NOW })).toBe("Resets on January 1")
    expect(reset({ now: NOW, locale: "en-GB" })).toBe("Resets on 1 January")
  })

  it("gives the time for a reset later today", () => {
    expect(reset({ resetsAt: "2026-12-18T15:30:00Z" })).toBe("Resets today at 4:30 PM")
    expect(reset({ resetsAt: "2026-12-18T15:30:00Z", locale: "en-GB" })).toBe("Resets today at 16:30")
  })

  it("adds the year only to a date that could be mistaken for this year's", () => {
    expect(reset({ resetsAt: "2027-12-31T23:00:00Z", locale: "en-GB" })).toBe("Resets on 1 January 2028")
  })

  it("reads a day without a time as that day in every time zone, over once it begins", () => {
    const west = { resetsAt: "2027-01-01", timeZone: "America/Los_Angeles" }
    expect(reset({ ...west, now: NOW })).toBe("Resets on January 1")
    // 11 PM on 31 December in Los Angeles.
    expect(reset({ ...west, now: new Date("2027-01-01T07:00:00Z") })).toBe("Resets tomorrow")
    expect(reset({ ...west, now: new Date("2027-01-01T09:00:00Z") })).toBeUndefined()
  })

  it("counts the days in the time zone given", () => {
    // Midnight in Paris is 6 PM on 31 December in New York.
    expect(reset({ timeZone: "America/New_York" })).toBe("Resets in 13 days")
  })

  it("words the reset in English, as the sentence around it is", () => {
    expect(reset({ locale: "fr-FR", now: new Date("2026-12-28T10:00:00Z") })).toBe("Resets in 4 days")
    expect(reset({ locale: "fr-FR" })).toBe("Resets on 1 January")
  })

  it("doesn't tick without a reset to word", () => {
    const spy = vi.spyOn(window, "setInterval")
    try {
      render(<SpendingLimit spent="10" limit="100" currency="EUR" />)
      expect(spy).not.toHaveBeenCalled()
    } finally {
      spy.mockRestore()
    }
  })

  it("leaves the reset out once it has passed, or when the date is unreadable", () => {
    expect(reset({ resetsAt: "2026-12-01T00:00:00Z" })).toBeUndefined()
    expect(reset({ resetsAt: "someday" })).toBeUndefined()
  })

  it("renders a date on the server, which can't know the viewer's day", () => {
    const html = renderToString(
      <SpendingLimit spent="10" limit="100" currency="EUR" resetsAt={NEW_YEAR} timeZone={ZONE} locale="en-GB" />
    )
    expect(html).toContain("Resets on 1 January 2027")
  })

  it("keeps the reset's place unseen on the server when the viewer's zone decides the day", () => {
    // In UTC this is 31 December; in Paris, 1 January.
    const html = renderToString(<SpendingLimit spent="10" limit="100" currency="EUR" resetsAt={NEW_YEAR} />)
    expect(html).toMatch(/<span aria-hidden="true" class="[^"]*invisible[^"]*">Resets on/)
  })
})

describe("SpendingLimit accessibility", () => {
  it("is a meter named by its label, with the amounts in words", () => {
    renderLimit()
    expect(meter().getAttribute("aria-valuemin")).toBe("0")
    expect(meter().getAttribute("aria-valuemax")).toBe("100")
    expect(meter().getAttribute("aria-valuenow")).toBe("79")
    expect(meter().getAttribute("aria-valuetext")).toBe("€1,137.10 spent and €42.40 pending of €1,500.00, €320.50 left")
  })

  it("says in words when spending is close to, at or over the limit", () => {
    const warning = renderLimit({ spent: "1300", pending: undefined })
    expect(meter().getAttribute("aria-valuetext")).toBe(
      "€1,300.00 spent of €1,500.00, €200.00 left, close to your limit"
    )
    warning.unmount()

    const reached = renderLimit({ spent: "1500", pending: undefined })
    expect(meter().getAttribute("aria-valuetext")).toBe("€1,500.00 spent of €1,500.00, limit reached")
    reached.unmount()

    renderLimit({ spent: "1480", pending: "32.40" })
    expect(meter().getAttribute("aria-valuetext")).toBe(
      "€1,480.00 spent and €32.40 pending of €1,500.00, €12.40 over your limit"
    )
    expect(meter().getAttribute("aria-valuenow")).toBe("100")
  })

  it("announces a change of state once, not every payment, and nothing on mount", () => {
    const { container, rerender } = renderLimit({ spent: "1000", pending: undefined })
    expect(announced(container)).toBe("")

    rerender(<Limit spent="1100" pending={undefined} />)
    expect(announced(container)).toBe("")

    rerender(<Limit spent="1250" pending={undefined} />)
    expect(announced(container)).toBe("Close to your limit")
    // Still true after another payment: the words name the state, the meter has the amounts.
    rerender(<Limit spent="1290" pending={undefined} />)
    expect(announced(container)).toBe("Close to your limit")

    rerender(<Limit spent="1290" pending="222.40" />)
    expect(announced(container)).toBe("Over your limit")

    rerender(<Limit spent="1290" pending="222.40" limit="2000" />)
    expect(announced(container)).toBe("Within your limit")
  })

  it("reads 100 only once the limit is reached", () => {
    renderLimit({ spent: "1494", pending: undefined })
    expect(meter().getAttribute("aria-valuenow")).toBe("99")
  })

  it("adds an Edit button named for the limit it changes", () => {
    const onEdit = vi.fn<() => void>()
    renderLimit({ onEdit })
    fireEvent.click(screen.getByRole("button", { name: "Edit Monthly limit" }))
    expect(onEdit).toHaveBeenCalledTimes(1)
  })

  it("has no button without onEdit", () => {
    renderLimit()
    expect(screen.queryByRole("button")).toBeNull()
  })
})
