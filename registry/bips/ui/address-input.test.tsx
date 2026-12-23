// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { AddressInput, type AddressInputProps, type KnownAddress } from "./address-input"

const MARA = "0x8a3f1e7c29B04D6C5e0A91bf7d24C6E3A5F0B19d"
const LOOKALIKE = "0x8a3F77C2D1A05be94FD2b6637Ce1480a9152b19D"
const OTHER = "0x4C1d7F0A92bE6358d1C04a97e2f35b8D6097A3E2"
const KNOWN: KnownAddress[] = [{ name: "Mara", address: MARA }]

type OnAddressChange = NonNullable<AddressInputProps["onAddressChange"]>

const field = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "To" })
const message = () => document.getElementById(field().getAttribute("aria-describedby") ?? "")?.textContent
const spoken = (container: HTMLElement) => container.querySelector('[aria-live="polite"]')?.textContent

function pasteInto(input: HTMLElement, text: string) {
  fireEvent.paste(input, { clipboardData: { getData: () => text } })
}

afterEach(() => vi.useRealTimers())

describe("AddressInput", () => {
  it("reports the checksummed address once it is whole, and nothing before", async () => {
    const user = userEvent.setup()
    const onAddressChange = vi.fn<OnAddressChange>()
    render(<AddressInput onAddressChange={onAddressChange} />)

    await user.type(field(), OTHER.toLowerCase().slice(0, -1))
    expect(onAddressChange.mock.lastCall?.[0]).toBeUndefined()
    await user.type(field(), "2")
    expect(onAddressChange).toHaveBeenLastCalledWith(OTHER, expect.objectContaining({ status: "valid" }))
    await user.type(field(), "{Backspace}")
    expect(onAddressChange).toHaveBeenLastCalledWith(undefined, expect.objectContaining({ status: "incomplete" }))
  })

  it("says so when a character doesn't match the checksum", () => {
    const onAddressChange = vi.fn<OnAddressChange>()
    render(<AddressInput defaultValue={MARA.replace("C6E3", "C6E8")} onAddressChange={onAddressChange} />)

    expect(field().getAttribute("aria-invalid")).toBe("true")
    expect(message()).toContain("A character in this address is wrong")
    expect(onAddressChange).toHaveBeenLastCalledWith(undefined, expect.objectContaining({ status: "bad-checksum" }))
  })

  it("waits until the field is left to complain about a short address", async () => {
    const user = userEvent.setup()
    render(<AddressInput />)

    await user.type(field(), "0x8a3f")
    expect(field().getAttribute("aria-invalid")).toBeNull()
    await user.tab()
    await user.tab()
    expect(message()).toBe("An address has 42 characters. This one has 6.")
  })

  it("names an address it knows, whatever its capitals", () => {
    const { container } = render(<AddressInput defaultValue={MARA.toLowerCase()} known={KNOWN} />)
    expect(message()).toBe("Mara")
    expect(spoken(container)).toBe("Mara, valid address")
  })

  it("warns about an address that starts and ends like a known one, and compares the two in a dialog", async () => {
    const user = userEvent.setup()
    const onAddressChange = vi.fn<OnAddressChange>()
    const { container } = render(
      <AddressInput defaultValue={LOOKALIKE} known={KNOWN} onAddressChange={onAddressChange} />
    )

    expect(message()).toContain("This isn't Mara's address.")
    expect(spoken(container)).toContain("not Mara's address")
    // A warning, not a refusal: the app decides what to do with it.
    expect(onAddressChange).toHaveBeenLastCalledWith(
      LOOKALIKE,
      expect.objectContaining({ status: "valid", lookalike: KNOWN[0] })
    )

    await user.click(screen.getByRole("button", { name: "Compare" }))
    expect(screen.getByText(MARA)).toBeTruthy()
    expect(screen.getByText(LOOKALIKE, { selector: "dl *" })).toBeTruthy()
    await user.click(screen.getByRole("button", { name: "Clear it" }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("textbox")))
    expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("")
  })

  it("offers known addresses while it is empty, and fills one in on a click", async () => {
    const user = userEvent.setup()
    render(<AddressInput known={KNOWN} />)

    await user.click(screen.getByRole("button", { name: "Mara" }))
    expect(field().value).toBe(MARA)
    expect(screen.queryByRole("button", { name: "Mara" })).toBeNull()
    // The name that was pressed is gone: the focus is on what undoes it.
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Clear" }))
  })

  it("keeps only the address of a paste, and never joins two", () => {
    render(<AddressInput defaultValue={MARA} />)
    pasteInto(field(), `  ethereum:${OTHER}@8453\n`)
    expect(field().value).toBe(OTHER)
    pasteInto(field(), `${MARA.slice(0, 21)}\n${MARA.slice(21)}`)
    expect(field().value).toBe(MARA)
  })

  it("reads the recipient of a token request, not the token's contract", () => {
    render(<AddressInput />)
    const token = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
    pasteInto(field(), `ethereum:${token}@8453/transfer?address=${OTHER}&uint256=25000000`)
    expect(field().value).toBe(OTHER)
  })

  it("doesn't take the contract of any other call for a recipient", () => {
    const onAddressChange = vi.fn<NonNullable<AddressInputProps["onAddressChange"]>>()
    render(<AddressInput onAddressChange={onAddressChange} />)
    fireEvent.change(field(), { target: { value: `ethereum:${OTHER}/approve?address=${MARA}` } })
    expect(onAddressChange.mock.calls.some(([address]) => address !== undefined)).toBe(false)
  })

  it("takes the address out of an explorer's link", () => {
    render(<AddressInput />)
    pasteInto(field(), `https://basescan.org/address/${OTHER}#tokentxns`)
    expect(field().value).toBe(OTHER)
  })

  it("clears with its button and takes the focus back", async () => {
    const user = userEvent.setup()
    render(<AddressInput defaultValue={MARA} />)
    await user.click(screen.getByRole("button", { name: "Clear" }))
    expect(field().value).toBe("")
    expect(document.activeElement).toBe(field())
  })

  it("submits its form with Enter instead of adding a line", async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn<(event: React.FormEvent) => void>((event) => event.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <AddressInput defaultValue={MARA} name="recipient" />
      </form>
    )
    await user.type(field(), "{Enter}")
    expect(onSubmit).toHaveBeenCalledOnce()
    expect(field().value).toBe(MARA)
    expect(new FormData(field().form ?? undefined).get("recipient")).toBe(MARA)
  })

  describe("names", () => {
    it("looks a name up after typing stops and shows the full address behind it", async () => {
      vi.useFakeTimers()
      const resolveName = vi.fn<(name: string) => Promise<string>>(async () => MARA.toLowerCase())
      const onAddressChange = vi.fn<OnAddressChange>()
      render(<AddressInput resolveName={resolveName} onAddressChange={onAddressChange} />)

      fireEvent.change(field(), { target: { value: "Mara.et" } })
      fireEvent.change(field(), { target: { value: "Mara.eth" } })
      expect(message()).toBe("Looking up mara.eth…")
      await act(() => vi.advanceTimersByTimeAsync(300))

      expect(resolveName).toHaveBeenCalledOnce()
      expect(resolveName).toHaveBeenCalledWith("mara.eth")
      expect(screen.getByText(MARA)).toBeTruthy()
      expect(onAddressChange).toHaveBeenLastCalledWith(
        MARA,
        expect.objectContaining({ status: "valid", name: "mara.eth" })
      )
    })

    it("drops an answer that arrives after the name changed", async () => {
      vi.useFakeTimers()
      const answers: Record<string, (address: string) => void> = {}
      const resolveName = (name: string) =>
        new Promise<string>((resolve) => {
          answers[name] = resolve
        })
      const onAddressChange = vi.fn<OnAddressChange>()
      render(<AddressInput defaultValue="mara.eth" resolveName={resolveName} onAddressChange={onAddressChange} />)
      await act(() => vi.advanceTimersByTimeAsync(300))
      fireEvent.change(field(), { target: { value: "theo.eth" } })
      await act(() => vi.advanceTimersByTimeAsync(300))
      await act(async () => answers["theo.eth"](OTHER))
      await act(async () => answers["mara.eth"](MARA))

      expect(onAddressChange).toHaveBeenLastCalledWith(OTHER, expect.objectContaining({ name: "theo.eth" }))
    })

    it("says when nobody has the name, and offers another try when the lookup fails", async () => {
      vi.useFakeTimers()
      const resolveName = vi
        .fn<(name: string) => Promise<string | null>>()
        .mockResolvedValueOnce(null)
        .mockRejectedValueOnce(new Error("offline"))
        .mockResolvedValueOnce(MARA)
      render(<AddressInput defaultValue="nobody.eth" resolveName={resolveName} />)
      await act(() => vi.advanceTimersByTimeAsync(300))
      expect(message()).toBe("Nobody has the name nobody.eth.")

      fireEvent.change(field(), { target: { value: "mara.eth" } })
      await act(() => vi.advanceTimersByTimeAsync(300))
      expect(message()).toContain("Couldn't look up mara.eth.")
      fireEvent.click(screen.getByRole("button", { name: "Try again" }))
      await act(() => vi.advanceTimersByTimeAsync(300))
      expect(screen.getByText(MARA)).toBeTruthy()
    })

    it("warns about a name written in two alphabets", async () => {
      vi.useFakeTimers()
      // The "а" is Cyrillic.
      render(<AddressInput defaultValue={"m\u0430ra.eth"} resolveName={async () => OTHER} />)
      await act(() => vi.advanceTimersByTimeAsync(300))
      expect(message()).toContain("This name mixes alphabets.")
    })
  })
})
