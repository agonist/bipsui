// @vitest-environment jsdom
import * as React from "react"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { filterOptions, findTyping, type ChatCompletion, type ChatOptionGroup } from "./chat-completions"
import { ChatInput, type ChatInputActions, type ChatInputProps } from "./chat-input"

const COMMANDS: ChatOptionGroup[] = [
  {
    label: "Move money",
    options: [
      {
        id: "send",
        label: "Send money",
        description: "Send €20 to Theo",
        text: "Send €20 to Theo",
        blank: "€20 to Theo",
      },
      { id: "swap", label: "Swap", description: "Swap €100 to ETH", text: "Swap €100 to ETH" },
    ],
  },
  { label: "Look", options: [{ id: "balance", label: "Balance", text: "How much do I have?" }] },
]
const commands: ChatCompletion = {
  trigger: "/",
  atStart: true,
  label: "Everything you can ask",
  options: (query) => filterOptions(COMMANDS, query),
  empty: "Nothing like that.",
  button: { label: "What can I ask?", icon: "+" },
}
const person = (handle: string) => ({ id: handle, label: handle, text: `@${handle}` })

function show(completions: ChatCompletion[], props: Partial<ChatInputProps> = {}) {
  const onSend = vi.fn<ChatInputProps["onSend"]>()
  const actions = React.createRef<ChatInputActions>()
  render(<ChatInput onSend={onSend} completions={completions} actionsRef={actions} {...props} />)
  const field = screen.getByRole<HTMLTextAreaElement>("textbox")
  const selected = () => field.value.slice(field.selectionStart, field.selectionEnd)
  return { onSend, field, selected, actions }
}
const options = () => screen.queryAllByRole("option").map((option) => option.textContent)
const active = () => screen.queryByRole("option", { selected: true })?.textContent

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {}
  window.matchMedia = ((query: string) => ({ matches: query.includes("hover") })) as unknown as typeof window.matchMedia
})
afterEach(() => vi.useRealTimers())

describe("findTyping", () => {
  const people: ChatCompletion = { trigger: "@", label: "People", options: () => [] }
  const look = (text: string, caret = text.length) => {
    const found = findTyping(text, caret, [commands, people])
    return found && [found.completion.trigger, found.start, found.end, found.query]
  }

  it.each<[string, unknown]>([
    ["/", ["/", 0, 1, ""]],
    ["/send mo", ["/", 0, 8, "send mo"]],
    ["1/2", undefined],
    ["Pay /", undefined],
    ["Send 20 to @", ["@", 11, 12, ""]],
    ["@be", ["@", 0, 3, "be"]],
    ["to (@be", ["@", 4, 7, "be"]],
    ["ada@example", undefined],
    ["Send 20 to @ben for", undefined],
    ["", undefined],
  ])("%s", (text, expected) => expect(look(text)).toEqual(expected))

  it("takes the whole word the caret is in", () => {
    expect(look("Pay @benny, now", 7)).toEqual(["@", 4, 10, "be"])
  })
})

it("finds words by how they begin, without accents", () => {
  const found = (query: string) => filterOptions(COMMANDS, query).flatMap((group) => group.options.map(({ id }) => id))
  expect(found("")).toEqual(["send", "swap", "balance"])
  expect(found("MON")).toEqual(["send"])
  expect(found("eth sw")).toEqual(["swap"])
  expect(found("end")).toEqual([])
  expect(filterOptions([{ options: [{ id: "1", label: "Zoé", text: "" }] }], "zoe")).toHaveLength(1)
})

describe("commands", () => {
  it("open on a slash, and narrow down", async () => {
    const { field } = show([commands])
    await userEvent.type(field, "/")
    expect(screen.getByRole("listbox", { name: "Everything you can ask" })).toBeTruthy()
    expect(options()).toHaveLength(3)
    expect(field.getAttribute("aria-activedescendant")).toBe(screen.getAllByRole("option")[0].id)
    await userEvent.type(field, "sw")
    expect(options()).toEqual(["SwapSwap €100 to ETH"])
    await userEvent.type(field, "x")
    expect(screen.getByText("Nothing like that.", { selector: "p" })).toBeTruthy()
  })

  it("write their example, with the part to fill in selected, and send nothing", async () => {
    const { field, onSend, selected } = show([commands])
    await userEvent.type(field, "/sen{Enter}")
    expect(field.value).toBe("Send €20 to Theo")
    expect(selected()).toBe("€20 to Theo")
    expect(options()).toEqual([])
    expect(onSend).not.toHaveBeenCalled()
    await userEvent.keyboard("€5 to Ben{Enter}")
    expect(onSend).toHaveBeenCalledWith("Send €5 to Ben")
  })

  it("are walked through with the arrows, around the ends", async () => {
    const { field } = show([commands])
    await userEvent.type(field, "/{ArrowDown}")
    expect(active()).toContain("Swap")
    await userEvent.keyboard("{ArrowDown}{ArrowDown}")
    expect(active()).toContain("Send money")
    await userEvent.keyboard("{ArrowUp}{Tab}")
    expect(field.value).toBe("How much do I have?")
  })

  it("stay closed after Escape, until it is begun again", async () => {
    const outside = vi.fn<(event: KeyboardEvent) => void>()
    document.addEventListener("keydown", outside)
    const { field, onSend } = show([commands])
    await userEvent.type(field, "/{Escape}se")
    // A dialog around it would close on the same key.
    expect(outside.mock.calls.find(([event]) => event.key === "Escape")?.[0].defaultPrevented).toBe(true)
    document.removeEventListener("keydown", outside)
    expect(options()).toEqual([])
    await userEvent.clear(field)
    await userEvent.type(field, "/se")
    expect(options()).toHaveLength(1)
    await userEvent.keyboard("{Escape}{Enter}")
    expect(onSend).toHaveBeenCalledWith("/se")
  })

  it("open with the button as well, and close when something else is pressed or typed", async () => {
    const { field } = show([commands])
    const button = screen.getByRole("button", { name: "What can I ask?" })
    await userEvent.click(button)
    expect(options()).toHaveLength(3)
    expect(button.getAttribute("aria-expanded")).toBe("true")
    expect(document.activeElement).toBe(field)
    await userEvent.click(button)
    expect(options()).toEqual([])
    await userEvent.click(button)
    await userEvent.click(document.body)
    expect(options()).toEqual([])
    await userEvent.click(button)
    await userEvent.type(field, "H")
    expect(options()).toEqual([])
    expect(field.value).toBe("H")
  })

  it("take the place of what was there when something else opened them, and not with the button", async () => {
    const { field, actions } = show([commands], { defaultValue: "Hm" })
    const button = screen.getByRole("button", { name: "What can I ask?" })
    await userEvent.click(button)
    expect(options()).toEqual([])
    expect(button.getAttribute("aria-disabled")).toBe("true")
    act(() => actions.current?.open("/"))
    await userEvent.click(screen.getAllByRole("option")[2])
    expect(field.value).toBe("How much do I have?")
    expect(document.activeElement).toBe(field)
  })

  it("begin at the top each time", async () => {
    const { field } = show([commands])
    await userEvent.type(field, "/")
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}")
    expect(field.value).toBe("How much do I have?")
    await userEvent.clear(field)
    await userEvent.type(field, "/")
    expect(active()).toContain("Send money")
  })

  it("aren't sent as a message when only the slash is there", async () => {
    const { field, onSend } = show([commands])
    await userEvent.type(field, "/")
    const send = screen.getByRole("button", { name: "Send" })
    expect(send.getAttribute("aria-disabled")).toBe("true")
    await userEvent.click(send)
    expect(onSend).not.toHaveBeenCalled()
  })

  it("have a button that isn't about the other lists", async () => {
    const people: ChatCompletion = { trigger: "@", label: "People", options: () => [{ options: [person("ben")] }] }
    const { field } = show([commands, people])
    await userEvent.type(field, "@")
    expect(options()).toEqual(["ben"])
    expect(screen.getByRole("button", { name: "What can I ask?" }).getAttribute("aria-expanded")).toBe("false")
  })
})

describe("people", () => {
  function people(load: (query: string) => Promise<ChatOptionGroup[]>): ChatCompletion {
    return { trigger: "@", label: "People", load }
  }

  it("are looked for once somebody stops typing, and written into the sentence", async () => {
    const load = vi.fn<(query: string) => Promise<ChatOptionGroup[]>>(async () => [
      { options: [person("ben"), person("benny")] },
    ])
    const { field, onSend } = show([people(load)])
    await userEvent.type(field, "Send 20 to @be")
    await waitFor(() => expect(options()).toEqual(["ben", "benny"]))
    expect(load.mock.calls).toEqual([["be"]])
    await userEvent.keyboard("{ArrowDown}{Enter}for lunch{Enter}")
    expect(onSend).toHaveBeenCalledWith("Send 20 to @benny for lunch")
  })

  it("are never somebody else, however quickly Enter follows", async () => {
    const answers: Record<string, ChatOptionGroup[]> = {
      "": [{ options: [person("ada"), person("ben")] }],
      b: [{ options: [person("ben")] }],
      z: [{ options: [person("zoe")] }],
    }
    const { field, onSend } = show([people(async (query) => answers[query] ?? [])])
    await userEvent.type(field, "Pay @")
    await waitFor(() => expect(options()).toEqual(["ada", "ben"]))
    // There is no answer for these yet, and what is there is only what fits.
    await userEvent.keyboard("b")
    expect(options()).toEqual(["ben"])
    await userEvent.keyboard("{Backspace}z")
    expect(options()).toEqual([])
    await userEvent.keyboard("{Enter}")
    expect(onSend).toHaveBeenCalledWith("Pay @z")
  })

  it("don't come between a name that is written out and sending it", async () => {
    const { field, onSend } = show([people(async () => [{ options: [person("ben"), person("benny")] }])])
    await userEvent.type(field, "Pay @ben")
    await waitFor(() => expect(options()).toHaveLength(2))
    await userEvent.keyboard("{Enter}")
    expect(onSend).toHaveBeenCalledWith("Pay @ben")
  })

  it("begin at the one that is written out, also when others come before", async () => {
    const { field, onSend } = show([people(async () => [{ options: [person("benny"), person("ben")] }])])
    await userEvent.type(field, "Pay @Ben")
    await waitFor(() => expect(active()).toBe("ben"))
    await userEvent.keyboard("{Enter}")
    expect(onSend).toHaveBeenCalledWith("Pay @Ben")
    // Whoever goes to another one means that one.
    await userEvent.type(field, "Pay @ben")
    await waitFor(() => expect(active()).toBe("ben"))
    await userEvent.keyboard("{ArrowUp}{Enter}")
    expect(field.value).toBe("Pay @benny ")
  })

  it("are kept by their names until the answer is there, and not by what is said about them", async () => {
    const strangers = ["ada", "nia_b"].map((handle) => ({ ...person(handle), description: `@${handle}, new to you` }))
    const { field } = show([
      people((query) => (query ? new Promise(() => {}) : Promise.resolve([{ options: strangers }]))),
    ])
    await userEvent.type(field, "Pay @")
    await waitFor(() => expect(options()).toHaveLength(2))
    await userEvent.keyboard("n")
    expect(options()).toEqual(["nia_b@nia_b, new to you"])
    await userEvent.keyboard("ia_b")
    expect(options()).toHaveLength(1)
  })

  it("leave out what comes too late, and don't open when it fails", async () => {
    vi.useFakeTimers()
    const answers: Record<string, (groups: ChatOptionGroup[]) => void> = {}
    let fail = false
    const load = (query: string) =>
      new Promise<ChatOptionGroup[]>((resolve, reject) => {
        if (fail) reject(new Error("No connection"))
        else answers[query] = resolve
      })
    const { field } = show([people(load)])
    const type = async (text: string) => {
      fireEvent.change(field, { target: { value: text, selectionStart: text.length } })
      await act(() => vi.advanceTimersByTimeAsync(200))
    }
    await type("@a")
    await type("@ab")
    await act(async () => answers.ab([{ options: [person("abe")] }]))
    await act(async () => answers.a([{ options: [person("ada")] }]))
    expect(options()).toEqual(["abe"])
    fail = true
    await type("@x")
    expect(options()).toEqual([])
  })
})

it("can be written in from elsewhere, and opened", async () => {
  const { field, selected, actions } = show([commands], { defaultValue: "Something" })
  act(() => actions.current?.write("Send €20 to @ben", "€20"))
  expect(field.value).toBe("Send €20 to @ben")
  expect(selected()).toBe("€20")
  act(() => actions.current?.open("/"))
  expect(options()).toHaveLength(3)
})
