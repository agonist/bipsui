// @vitest-environment jsdom
import * as React from "react"
import { hydrateRoot } from "react-dom/client"
import { renderToString } from "react-dom/server"
import { act, cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { parseUnits } from "@/registry/bips/lib/crypto-format"

import type { Token } from "./token-icon"
import { getVesting, VestingSchedule, type VestingScheduleProps, type VestingTerms } from "./vesting-schedule"

// Motion keeps the requestAnimationFrame it finds when it loads, so the fake clock goes in before the
// imports and stays for the whole file (see swap-widget.test.tsx).
vi.hoisted(() => {
  vi.useFakeTimers()
})

beforeEach(() => {
  // Testing Library ends every user-event call on a setTimeout(0), which it moves on only under
  // Jest's fake timers. Pointing it at Vitest's keeps user-event from waiting forever.
  vi.stubGlobal("jest", { advanceTimersByTime: vi.advanceTimersByTime })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

type OnClaim = NonNullable<VestingScheduleProps["onClaim"]>

const ARB: Token = { symbol: "ARB", name: "Arbitrum", decimals: 18 }
const arb = (amount: string) => parseUnits(amount, 18)
const at = (iso: string) => new Date(iso).getTime()
const HOUR = 3_600_000
const DAY = 86_400_000

/** The demo's grant: 48,000 over four years, monthly, with a one-year cliff. */
const TEAM: VestingTerms = {
  total: "48000",
  decimals: 18,
  start: "2025-01-15T12:00:00Z",
  cliff: "2026-01-15T12:00:00Z",
  end: "2029-01-15T12:00:00Z",
  unlock: { every: "month" },
}

const TEAM_PROPS: VestingScheduleProps = {
  token: ARB,
  total: "48000",
  claimed: "12000",
  start: TEAM.start,
  cliff: TEAM.cliff,
  end: TEAM.end,
  unlock: { every: "month" },
  locale: "en-GB",
  timeZone: "UTC",
  onClaim: async () => {},
}

/** The fake clock wraps Intl.DateTimeFormat around the native one, whose prototype holds resolvedOptions. */
function nativeFormats() {
  let formats = Intl.DateTimeFormat.prototype
  while (!Object.prototype.hasOwnProperty.call(formats, "resolvedOptions")) formats = Object.getPrototypeOf(formats)
  return formats
}

/** A promise the test settles by hand, for a claim still on its way. */
function deferred() {
  let resolve!: () => void
  let reject!: (error: Error) => void
  const promise = new Promise<void>((settle, fail) => {
    resolve = settle
    reject = fail
  })
  return { promise, resolve, reject }
}

/** Lets `ms` pass on the fake clock, settling the promises that resolve on the way. */
async function wait(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

/** One second at a time: each tick schedules the next once React has rendered it. */
async function elapse(seconds: number) {
  for (let second = 0; second < seconds; second++) await wait(1000)
}

/** The claimable amount as a screen reader reads it: Rolling Number gives it once, in a hidden span. */
function claimable(container: HTMLElement) {
  return container.querySelector(".sr-only")?.textContent
}

/** What the polite live region announces. */
function announced(container: HTMLElement) {
  return container.querySelector('[aria-live="polite"]')?.textContent
}

const claimButton = () => screen.getByRole<HTMLButtonElement>("button")

/** The solid part of each of the bar's segments, as its scale. */
function solidFills(container: HTMLElement) {
  return [...container.querySelectorAll<HTMLElement>("div.bg-primary")].map((fill) => fill.style.transform)
}

/** The button turns presses away without `disabled`, which would drop the focus. */
const turnsAway = (button: HTMLButtonElement) => !button.disabled && button.getAttribute("aria-disabled") === "true"

describe("getVesting", () => {
  it("vests a linear grant in proportion to the time passed", () => {
    const terms: VestingTerms = {
      total: "1000",
      decimals: 18,
      start: "2026-01-01T00:00:00Z",
      end: "2026-01-11T00:00:00Z",
    }

    const midway = getVesting(terms, "2026-01-03T12:00:00Z")
    expect(midway.vested).toBe(arb("250"))
    expect(midway.claimable).toBe(arb("250"))
    expect(midway.locked).toBe(arb("750"))
    expect(midway.next).toEqual({ at: at("2026-01-11T00:00:00Z"), amount: arb("750"), kind: "end", last: true })
  })

  it("vests nothing before the start and says when it begins", () => {
    const terms: VestingTerms = {
      total: "1000",
      decimals: 18,
      start: "2026-01-01T00:00:00Z",
      end: "2027-01-01T00:00:00Z",
    }
    const before = getVesting(terms, at("2026-01-01T00:00:00Z") - 1)
    expect(before.vested).toBe(BigInt(0))
    expect(before.claimable).toBe(BigInt(0))
    expect(before.locked).toBe(arb("1000"))
    expect(before.next).toEqual({ at: at("2026-01-01T00:00:00Z"), amount: BigInt(0), kind: "start", last: false })
  })

  it("vests everything at the end and after, with nothing next", () => {
    const terms: VestingTerms = { ...TEAM, claimed: "10000" }
    for (const moment of ["2029-01-15T12:00:00Z", "2031-06-01T00:00:00Z"]) {
      const vesting = getVesting(terms, moment)
      expect(vesting.vested).toBe(arb("48000"))
      expect(vesting.claimable).toBe(arb("38000"))
      expect(vesting.locked).toBe(BigInt(0))
      expect(vesting.next).toBeUndefined()
    }
  })

  it("rounds down to the base unit, never up", () => {
    const whole: VestingTerms = { total: "10", decimals: 0, start: 0, end: 3 }
    expect(getVesting(whole, 1).vested).toBe(BigInt(3))
    expect(getVesting(whole, 2).vested).toBe(BigInt(6))
    expect(getVesting(whole, 3).vested).toBe(BigInt(10))

    const one: VestingTerms = { total: "1", decimals: 18, start: 0, end: 3 }
    expect(getVesting(one, 1).vested).toBe(BigInt("333333333333333333"))
    expect(getVesting(one, 2).vested).toBe(BigInt("666666666666666666"))
  })

  it("unlocks a monthly grant only at its cliff, then everything accrued at once, then a step a month", () => {
    const cliff = at("2026-01-15T12:00:00Z")
    const beforeCliff = getVesting(TEAM, cliff - 1)
    expect(beforeCliff.vested).toBe(BigInt(0))
    expect(beforeCliff.next).toEqual({ at: cliff, amount: arb("12000"), kind: "cliff", last: false })

    expect(getVesting(TEAM, cliff).vested).toBe(arb("12000"))

    const fourteen = getVesting({ ...TEAM, claimed: "12000" }, "2026-03-20T00:00:00Z")
    expect(fourteen.vested).toBe(arb("14000"))
    expect(fourteen.claimable).toBe(arb("2000"))
    expect(fourteen.next).toEqual({ at: at("2026-04-15T12:00:00Z"), amount: arb("1000"), kind: "unlock", last: false })

    const lastMonth = getVesting(TEAM, at("2029-01-15T12:00:00Z") - 1)
    expect(lastMonth.vested).toBe(arb("47000"))
    expect(lastMonth.next).toMatchObject({ amount: arb("1000"), kind: "unlock", last: true })
  })

  it("never lets claimable go negative when more was claimed than has vested", () => {
    const vesting = getVesting({ ...TEAM, claimed: "20000" }, "2026-03-20T00:00:00Z")
    expect(vesting.vested).toBe(arb("14000"))
    expect(vesting.claimable).toBe(BigInt(0))

    const overClaimed = getVesting({ ...TEAM, claimed: "50000" }, "2030-01-01T00:00:00Z")
    expect(overClaimed.vested).toBe(arb("48000"))
    expect(overClaimed.claimable).toBe(BigInt(0))
  })

  it("steps on the last day of shorter months when the grant starts on the 31st", () => {
    const terms: VestingTerms = {
      total: "1200",
      decimals: 18,
      start: "2026-01-31T00:00:00Z",
      end: "2027-01-31T00:00:00Z",
      unlock: { every: "month" },
    }
    expect(getVesting(terms, "2026-01-31T00:00:00Z").next?.at).toBe(at("2026-02-28T00:00:00Z"))
    expect(getVesting(terms, "2026-02-28T00:00:00Z").vested).toBe(arb("100"))
    expect(getVesting(terms, "2026-03-30T23:59:59Z").vested).toBe(arb("100"))
    expect(getVesting(terms, "2026-03-31T00:00:00Z").vested).toBe(arb("200"))
  })

  it("makes the end the last step when it falls between steps", () => {
    const terms: VestingTerms = {
      total: "11",
      decimals: 0,
      start: "2026-01-01T00:00:00Z",
      end: "2026-01-11T12:00:00Z",
      unlock: { every: "day" },
    }
    expect(getVesting(terms, "2026-01-02T00:00:00Z").vested).toBe(BigInt(1))
    const tenth = getVesting(terms, "2026-01-11T00:00:00Z")
    expect(tenth.vested).toBe(BigInt(10))
    expect(tenth.next).toEqual({ at: at("2026-01-11T12:00:00Z"), amount: BigInt(1), kind: "unlock", last: true })
  })

  it("skips a cliff that falls before the first step: the step is what comes next", () => {
    const terms: VestingTerms = { ...TEAM, cliff: "2025-01-29T12:00:00Z" }
    const vesting = getVesting(terms, "2025-01-20T00:00:00Z")
    expect(vesting.next).toEqual({ at: at("2025-02-15T12:00:00Z"), amount: arb("1000"), kind: "unlock", last: false })
  })

  it("holds everything until a cliff that comes after the end", () => {
    const terms: VestingTerms = { total: "100", decimals: 18, start: 0, end: 1000, cliff: 2000 }
    expect(getVesting(terms, 1500).vested).toBe(BigInt(0))
    expect(getVesting(terms, 2000).vested).toBe(arb("100"))
  })

  it("unlocks everything at once at an end that comes at or before the start", () => {
    const start = "2027-01-01T00:00:00Z"
    const allAtOnce = { at: at(start), amount: arb("1000"), kind: "end", last: true }
    for (const end of [start, "2026-01-01T00:00:00Z"]) {
      for (const unlock of ["linear", { every: "month" }] as const) {
        const terms: VestingTerms = { total: "1000", decimals: 18, start, end, unlock }
        expect(getVesting(terms, "2026-12-18T12:00:00Z").next).toEqual(allAtOnce)
        expect(getVesting(terms, start).vested).toBe(arb("1000"))
      }
    }
  })

  it("skips the steps of a grant too small to split, before the cliff and after it", () => {
    // 3 wei over 48 months: a step's share is 1/16 of a wei, so one unlocks every 16 months.
    const dust: VestingTerms = { ...TEAM, total: "0.000000000000000003" }
    // The cliff, at month 12, unlocks nothing: the first step that does comes next.
    const beforeCliff = getVesting(dust, "2025-03-20T00:00:00Z")
    expect(beforeCliff.next).toEqual({ at: at("2026-05-15T12:00:00Z"), amount: BigInt(1), kind: "unlock", last: false })
    const afterFirst = getVesting(dust, "2026-06-01T00:00:00Z")
    expect(afterFirst.vested).toBe(BigInt(1))
    expect(afterFirst.next).toEqual({ at: at("2027-09-15T12:00:00Z"), amount: BigInt(1), kind: "unlock", last: false })
  })

  it("reads a moment out of a date's range as no moment at all", () => {
    // A uint64 "no end" sentinel, in milliseconds.
    const terms: VestingTerms = { ...TEAM, end: Number(BigInt("18446744073709551615")) * 1000 }
    const vesting = getVesting(terms, "2026-03-20T00:00:00Z")
    expect(vesting.vested).toBe(BigInt(0))
    expect(vesting.next).toBeUndefined()
    expect(getVesting(TEAM, 1e20).vested).toBe(BigInt(0))
  })
})

describe("VestingSchedule", () => {
  it("says how long until the cliff, and what unlocks there", () => {
    render(<VestingSchedule {...TEAM_PROPS} claimed="0" now={new Date("2025-10-10T00:00:00Z")} />)
    expect(screen.getByText("Cliff in 3 months")).toBeTruthy()
    expect(screen.getByText("12,000 ARB unlocks on 15 Jan 2026")).toBeTruthy()
    expect(turnsAway(claimButton())).toBe(true)
    expect(claimButton().textContent).toBe("Nothing to claim yet")
  })

  it("reads years and months when the cliff is far off", () => {
    render(<VestingSchedule {...TEAM_PROPS} claimed="0" now={new Date("2024-11-01T00:00:00Z")} />)
    expect(screen.getByText("Cliff in 1 year 2 months")).toBeTruthy()
  })

  it("counts down to the next unlock in days and hours, then hours, minutes and seconds", () => {
    const { rerender } = render(<VestingSchedule {...TEAM_PROPS} now={new Date("2026-04-11T06:00:00Z")} />)
    expect(screen.getByText("Next unlock in 4d 6h")).toBeTruthy()
    expect(screen.getByText("1,000 ARB on 15 Apr 2026")).toBeTruthy()

    rerender(<VestingSchedule {...TEAM_PROPS} now={new Date("2026-04-15T05:47:51Z")} />)
    expect(screen.getByText("Next unlock in 6h 12m 09s")).toBeTruthy()

    rerender(<VestingSchedule {...TEAM_PROPS} now={new Date("2029-01-10T00:00:00Z")} />)
    expect(screen.getByText("Last unlock in 5d 12h")).toBeTruthy()
  })

  it("names the end date of a linear grant, then says it is fully vested", () => {
    const linear: VestingScheduleProps = {
      ...TEAM_PROPS,
      claimed: "0",
      cliff: undefined,
      start: "2026-03-01T00:00:00Z",
      end: "2028-03-01T00:00:00Z",
      unlock: "linear",
    }
    const { rerender } = render(<VestingSchedule {...linear} now={new Date("2027-01-01T00:00:00Z")} />)
    expect(screen.getByText("Fully vested on 1 Mar 2028")).toBeTruthy()
    // 48,000 over 731 days, cut to four decimals.
    expect(screen.getByText("Unlocking 65.6634 ARB a day")).toBeTruthy()

    rerender(<VestingSchedule {...linear} now={new Date("2028-03-02T00:00:00Z")} />)
    expect(screen.getByText("Fully vested")).toBeTruthy()
    expect(screen.getByText("All 48,000 ARB unlocked on 1 Mar 2028")).toBeTruthy()
    expect(claimButton().textContent).toBe("Claim 48,000 ARB")
  })

  it("says when nothing is left to claim", () => {
    render(<VestingSchedule {...TEAM_PROPS} claimed="48000" now={new Date("2030-01-01T00:00:00Z")} />)
    expect(turnsAway(claimButton())).toBe(true)
    expect(claimButton().textContent).toBe("All claimed")
  })

  it("claims: Claiming… while it runs, a short confirmation, then the new amount", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const pending = deferred()
    const onClaim = vi.fn<OnClaim>(() => pending.promise)
    const props = { ...TEAM_PROPS, now: new Date("2026-03-20T00:00:00Z"), onClaim }
    const { container, rerender } = render(<VestingSchedule {...props} />)
    expect(claimable(container)).toBe("2,000")

    await user.click(screen.getByRole("button", { name: "Claim 2,000 ARB" }))
    expect(onClaim).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("button", { name: "Claiming…" })).toBeTruthy()
    expect(announced(container)).toBe("Claiming")

    // A second press while it runs does nothing.
    await user.click(screen.getByRole("button", { name: "Claiming…" }))
    expect(onClaim).toHaveBeenCalledTimes(1)

    // The app updates what has been claimed before the claim resolves.
    rerender(<VestingSchedule {...props} claimed="14000" />)
    await act(async () => pending.resolve())
    expect(screen.getByRole("button", { name: "Claimed" })).toBeTruthy()
    expect(announced(container)).toBe("Claimed 2,000 ARB")
    expect(claimable(container)).toBe("0")

    await wait(1800)
    expect(turnsAway(claimButton())).toBe(true)
    expect(claimButton().getAttribute("aria-label")).toBe("Nothing to claim yet")
  })

  it("goes back to the idle button when a claim fails, and says so", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const onClaim = vi.fn<OnClaim>(async () => {
      throw new Error("User rejected the request")
    })
    render(<VestingSchedule {...TEAM_PROPS} now={new Date("2026-03-20T00:00:00Z")} onClaim={onClaim} />)

    await user.click(screen.getByRole("button", { name: "Claim 2,000 ARB" }))
    await wait(0)
    expect(screen.getByRole("button", { name: "Claim 2,000 ARB" }).getAttribute("aria-disabled")).toBeNull()
    expect(screen.getByRole("status").textContent).toBe("The claim didn't go through.")
  })

  it("ticks every second under a day, and unlocks on time", async () => {
    const step = at("2026-04-15T12:00:00Z")
    const { container } = render(<VestingSchedule {...TEAM_PROPS} now={new Date(step - 10_000)} />)
    expect(screen.getByText("Next unlock in 10s")).toBeTruthy()
    expect(claimable(container)).toBe("2,000")

    await wait(1000)
    expect(screen.getByText("Next unlock in 9s")).toBeTruthy()

    await elapse(9)
    expect(claimable(container)).toBe("3,000")
    expect(screen.getByText("Next unlock in 30d 0h")).toBeTruthy()
    expect(screen.getByText("1,000 ARB on 15 May 2026")).toBeTruthy()
    expect(announced(container)).toBe("1,000 ARB unlocked on 15 Apr 2026")
  })

  it("doesn't tick every second while the countdown reads days and hours", async () => {
    const commits = vi.fn<React.ProfilerOnRenderCallback>()
    render(
      <React.Profiler id="schedule" onRender={commits}>
        <VestingSchedule {...TEAM_PROPS} now={new Date("2026-04-11T05:30:00Z")} />
      </React.Profiler>
    )
    expect(screen.getByText("Next unlock in 4d 6h")).toBeTruthy()
    commits.mockClear()

    await wait(29 * 60_000)
    expect(commits).not.toHaveBeenCalled()

    // 4d 6h 30m away at first: the label turns to 4d 5h after 30 minutes and a second.
    await wait(2 * 60_000)
    expect(screen.getByText("Next unlock in 4d 5h")).toBeTruthy()
    expect(commits).toHaveBeenCalled()
  })

  it("grows a linear grant's claimable amount live, without a `now`", async () => {
    vi.setSystemTime(new Date("2027-01-01T00:00:00Z"))
    const { container } = render(
      <VestingSchedule
        {...TEAM_PROPS}
        claimed="0"
        cliff={undefined}
        start="2026-03-01T00:00:00Z"
        end="2028-03-01T00:00:00Z"
        unlock="linear"
      />
    )
    const first = claimable(container)
    // 48,000 over two years is about 0.00076 a second: the fourth decimal moves every second.
    expect(first).toMatch(/^20,\d{3}\.\d{4}$/)
    await wait(1000)
    expect(claimable(container)).not.toBe(first)
  })

  it("stops its clock once fully vested", async () => {
    render(<VestingSchedule {...TEAM_PROPS} now={new Date("2030-01-01T00:00:00Z")} />)
    await wait(1000)
    expect(vi.getTimerCount()).toBe(0)
  })

  it("renders a placeholder on the server without `now`, and the schedule with it", () => {
    const placeholder = renderToString(<VestingSchedule {...TEAM_PROPS} />)
    expect(placeholder).toContain("Loading vesting schedule")
    expect(placeholder).not.toContain("Claimable")

    const filled = renderToString(<VestingSchedule {...TEAM_PROPS} now={new Date("2026-03-20T00:00:00Z")} />)
    expect(filled).toContain("Claimable")
    expect(filled).toContain("Next unlock in 26d 12h")
  })

  it("hydrates without a mismatch, with and without `now`, in the viewer's own time zone", async () => {
    // Unlocks at 23:30 UTC fall on the 15th in Pago Pago (UTC−11) and on the 16th in Kiritimati (UTC+14).
    const night = {
      ...TEAM_PROPS,
      start: "2025-01-15T23:30:00Z",
      cliff: "2026-01-15T23:30:00Z",
      end: "2029-01-15T23:30:00Z",
      timeZone: undefined,
    }
    const formats = nativeFormats()
    const resolvedOptions = formats.resolvedOptions
    let zone = "UTC"
    vi.spyOn(formats, "resolvedOptions").mockImplementation(function (this: Intl.DateTimeFormat) {
      return { ...resolvedOptions.call(this), timeZone: zone }
    })
    for (const now of [new Date("2026-03-20T00:00:00Z"), undefined]) {
      vi.setSystemTime(new Date("2026-03-20T00:00:00Z"))
      const element = <VestingSchedule {...night} now={now} />
      // The server sits in one zone, the viewer in another.
      zone = "Pacific/Pago_Pago"
      const container = document.createElement("div")
      container.innerHTML = renderToString(element)
      document.body.append(container)
      zone = "Pacific/Kiritimati"
      const errors = vi.fn<(error: unknown) => void>()
      const root = await act(async () => hydrateRoot(container, element, { onRecoverableError: errors }))
      expect(errors).not.toHaveBeenCalled()
      expect(claimable(container)).toBe("2,000")
      expect(container.textContent).toContain("16 Jan 2029")
      act(() => root.unmount())
      container.remove()
    }
  })

  it("catches up at once when it stops loading", async () => {
    const step = at("2026-04-15T12:00:00Z")
    const props = { ...TEAM_PROPS, now: new Date(step - 4 * DAY + 1000) }
    const { container, rerender } = render(<VestingSchedule {...props} />)
    expect(screen.getByText("Next unlock in 3d 23h")).toBeTruthy()

    // Loading stops the clock; meanwhile the step unlocks.
    rerender(<VestingSchedule {...props} loading />)
    await wait(4 * DAY + HOUR)
    rerender(<VestingSchedule {...props} />)
    expect(claimable(container)).toBe("3,000")
    expect(screen.getByText("Next unlock in 29d 22h")).toBeTruthy()
  })

  it("doesn't announce an unlock again once a claim is over", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const step = at("2026-04-15T12:00:00Z")
    const props = { ...TEAM_PROPS, now: new Date(step - 2_000) }
    const { container, rerender } = render(<VestingSchedule {...props} />)
    await elapse(2)
    expect(announced(container)).toMatch(/^1,000 ARB unlocked/)

    await user.click(screen.getByRole("button", { name: "Claim 3,000 ARB" }))
    rerender(<VestingSchedule {...props} claimed="15000" />)
    await wait(0)
    expect(announced(container)).toBe("Claimed 3,000 ARB")
    await wait(1800)
    expect(announced(container)).toBe("")
  })

  it("doesn't announce an unlock again when a claim fails", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const step = at("2026-04-15T12:00:00Z")
    const onClaim = vi.fn<OnClaim>(async () => {
      throw new Error("User rejected the request")
    })
    const { container } = render(<VestingSchedule {...TEAM_PROPS} onClaim={onClaim} now={new Date(step - 2_000)} />)
    await elapse(2)
    expect(announced(container)).toMatch(/^1,000 ARB unlocked/)

    await user.click(screen.getByRole("button", { name: "Claim 3,000 ARB" }))
    await wait(0)
    expect(screen.getByRole("status").textContent).toBe("The claim didn't go through.")
    expect(announced(container)).toBe("")
  })

  it("announces a second unlock of the same amount", async () => {
    const { container, rerender } = render(
      <VestingSchedule {...TEAM_PROPS} now={new Date(at("2026-04-15T12:00:00Z") - 1_000)} />
    )
    await elapse(1)
    const first = announced(container)
    expect(first).toMatch(/^1,000 ARB unlocked/)

    rerender(<VestingSchedule {...TEAM_PROPS} now={new Date(at("2026-05-15T12:00:00Z") - 1_000)} />)
    await elapse(1)
    expect(claimable(container)).toBe("4,000")
    expect(announced(container)).toMatch(/^1,000 ARB unlocked/)
    expect(announced(container)).not.toBe(first)
  })

  it("counts down to an end at or before the start as one unlock of everything", () => {
    const { container } = render(
      <VestingSchedule
        {...TEAM_PROPS}
        claimed="0"
        cliff={undefined}
        start="2027-01-01T00:00:00Z"
        end="2027-01-01T00:00:00Z"
        unlock="linear"
        now={new Date("2026-12-18T12:00:00Z")}
      />
    )
    expect(screen.getByText("Unlocks in 13d 12h")).toBeTruthy()
    expect(screen.getByText("48,000 ARB on 1 Jan 2027")).toBeTruthy()
    // Nothing moves until then: no live digits.
    expect(claimable(container)).toBe("0")
  })

  it("fills a stepped bar only up to the last step done, whatever the cliff", () => {
    // A cliff on day 3 of weekly steps: on day 4 nothing has unlocked.
    const weekly = render(
      <VestingSchedule
        token={ARB}
        total="8"
        start={0}
        cliff={3 * DAY}
        end={56 * DAY}
        unlock={{ every: "week" }}
        timeZone="UTC"
        now={new Date(4 * DAY)}
      />
    )
    expect(weekly.container.textContent).toContain("0 of 8 vested")
    expect(solidFills(weekly.container)[0]).toBe("scaleX(0)")
    weekly.unmount()

    // A cliff halfway through month 7: months 1 to 6 are unlocked, month 7 isn't.
    const { container } = render(
      <VestingSchedule
        token={ARB}
        total="24"
        start="2026-01-01T00:00:00Z"
        cliff="2026-07-16T00:00:00Z"
        end="2028-01-01T00:00:00Z"
        unlock={{ every: "month" }}
        timeZone="UTC"
        now={new Date("2026-07-20T00:00:00Z")}
      />
    )
    expect(container.textContent).toContain("6 of 24 vested")
    expect(solidFills(container).slice(5, 7)).toEqual(["scaleX(1)", "scaleX(0)"])
  })

  it("leaves the cliff row out of its placeholder when the cliff changes nothing", () => {
    // Contracts without a cliff often store 0.
    const loading = { ...TEAM_PROPS, loading: true }
    expect(renderToString(<VestingSchedule {...loading} cliff={0} />)).toBe(
      renderToString(<VestingSchedule {...loading} cliff={undefined} />)
    )
  })

  it("says the schedule is unavailable when a date can't be read or shown", () => {
    for (const dates of [{ start: "2026-13-01" }, { end: Number(BigInt("18446744073709551615")) * 1000 }]) {
      render(<VestingSchedule {...TEAM_PROPS} {...dates} now={new Date("2026-03-20T00:00:00Z")} />)
      expect(screen.getByText("Schedule unavailable")).toBeTruthy()
      expect(screen.queryByText("Fully vested")).toBeNull()
      expect(claimButton().getAttribute("aria-label")).toBe("Nothing to claim yet")
      cleanup()
    }
  })

  it("says a grant of nothing has nothing to unlock, rather than counting down to it", () => {
    render(<VestingSchedule {...TEAM_PROPS} total="0" claimed="0" now={new Date("2025-03-20T00:00:00Z")} />)
    expect(screen.getByText("Nothing to unlock")).toBeTruthy()
    expect(screen.queryByText(/unlock in/)).toBeNull()
  })

  it("neither sets state nor starts a timer when a claim settles after it has gone", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const pending = deferred()
    const { unmount } = render(
      <VestingSchedule {...TEAM_PROPS} now={new Date("2026-03-20T00:00:00Z")} onClaim={() => pending.promise} />
    )
    await user.click(screen.getByRole("button", { name: "Claim 2,000 ARB" }))
    unmount()
    await wait(1000)
    const timers = vi.getTimerCount()
    await act(async () => pending.resolve())
    expect(vi.getTimerCount()).toBe(timers)
  })

  it("keeps the focus on its button after a keyboard claim, and turns presses away after", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const onClaim = vi.fn<OnClaim>(async () => {})
    const props = { ...TEAM_PROPS, now: new Date("2026-03-20T00:00:00Z"), onClaim }
    const { rerender } = render(<VestingSchedule {...props} />)
    const button = claimButton()
    button.focus()
    await user.keyboard("{Enter}")
    rerender(<VestingSchedule {...props} claimed="14000" />)
    await wait(1800)

    expect(button.getAttribute("aria-label")).toBe("Nothing to claim yet")
    expect(turnsAway(button)).toBe(true)
    expect(document.activeElement).toBe(button)
    await user.keyboard("{Enter}")
    await user.click(button)
    expect(onClaim).toHaveBeenCalledTimes(1)
  })

  it("reads dates without a time as those days, whatever the viewer's time zone", () => {
    const formats = nativeFormats()
    const options = formats.resolvedOptions
    vi.spyOn(formats, "resolvedOptions").mockImplementation(function (this: Intl.DateTimeFormat) {
      return { ...options.call(this), timeZone: "America/Los_Angeles" }
    })
    const days = { ...TEAM_PROPS, start: "2025-01-15", cliff: "2026-01-15", end: "2029-01-15", timeZone: undefined }
    const { container, rerender } = render(<VestingSchedule {...days} now={new Date("2025-10-10T00:00:00Z")} />)
    expect(container.querySelector("time[datetime^='2025-01-15']")?.textContent).toBe("15 Jan 2025")
    // With a time, it is a moment, and shows in the viewer's zone.
    rerender(<VestingSchedule {...days} start="2025-01-15T00:00:00Z" now={new Date("2025-10-10T00:00:00Z")} />)
    expect(container.querySelector("time[datetime^='2025-01-15']")?.textContent).toBe("14 Jan 2025")
  })

  it("drops a claim when another grant takes its place", async () => {
    let settle: (() => void) | undefined
    const onClaim = vi.fn<OnClaim>(() => new Promise<void>((resolve) => (settle = resolve)))
    const now = new Date("2026-06-20T00:00:00Z")
    const { rerender } = render(<VestingSchedule {...TEAM_PROPS} claimed="0" onClaim={onClaim} now={now} />)
    await act(async () => claimButton().click())
    expect(claimButton().getAttribute("aria-label")).toBe("Claiming…")

    rerender(<VestingSchedule {...TEAM_PROPS} total="9000" claimed="0" onClaim={onClaim} now={now} />)
    expect(claimButton().getAttribute("aria-label")).toMatch(/^Claim [\d,]/)
    await act(async () => settle?.())
    expect(claimButton().getAttribute("aria-label")).toMatch(/^Claim [\d,]/)
  })

  it("passes ref and data attributes to its root, and to its placeholder", () => {
    const ref = React.createRef<HTMLDivElement>()
    const { rerender } = render(<VestingSchedule {...TEAM_PROPS} ref={ref} data-testid="root" loading />)
    expect(ref.current).toBe(screen.getByTestId("root"))
    rerender(<VestingSchedule {...TEAM_PROPS} ref={ref} data-testid="root" now={new Date("2026-06-20T00:00:00Z")} />)
    expect(ref.current).toBe(screen.getByTestId("root"))
  })
})
