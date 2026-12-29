// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { expect, it, vi } from "vitest"

import { useAgent, type AgentModel } from "./agent"

/** Asks to look, then says what it was told. */
const model: AgentModel = async function* (turns) {
  const last = turns[turns.length - 1]
  if (last.from === "tools") yield { type: "text", text: last.results[0].text }
  else yield { type: "call", call: { id: `call-${turns.length}`, name: "balance", input: {} } }
  yield { type: "end" }
}

it("uses the tools of the latest render", async () => {
  const { result, rerender } = renderHook(
    ({ balance }) =>
      useAgent({ model, tools: { balance: { kind: "lookup", label: "Looking", run: () => `You have ${balance}` } } }),
    { initialProps: { balance: "€20" } }
  )
  rerender({ balance: "€5" })
  act(() => void result.current.send("How much?"))
  await act(() => vi.waitFor(() => expect(result.current.status).toBe("idle")))
  expect(result.current.items.at(-1)).toMatchObject({ type: "assistant", text: "You have €5" })
})

it("stops the answer when it goes away", () => {
  let stopped: AbortSignal | undefined
  const { result, unmount } = renderHook(() =>
    useAgent({
      // oxlint-disable-next-line require-yield -- It never gets to say anything
      model: async function* (_, { signal }) {
        stopped = signal
        await new Promise(() => {})
      },
      tools: {},
    })
  )
  act(() => void result.current.send("Hello"))
  unmount()
  expect(stopped?.aborted).toBe(true)
})
