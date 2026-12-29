import { afterEach, describe, expect, it, vi } from "vitest"

import {
  createAgent,
  latestTurns,
  remoteModel,
  UnknownOutcome,
  type AgentAction,
  type AgentEvent,
  type AgentModel,
  type AgentOptions,
  type AgentTurn,
} from "./agent"

interface Plan {
  what: string
}

/** A model that gives one scripted answer after another, and remembers what it was asked. */
function script(...answers: (AgentEvent[] | Error)[]) {
  const asked: AgentTurn[][] = []
  const model: AgentModel = async function* (turns) {
    asked.push([...turns])
    const answer = answers.shift() ?? [say("Nothing more"), END]
    if (answer instanceof Error) throw answer
    yield* answer
  }
  return { model, asked }
}

const END: AgentEvent = { type: "end" }
const say = (text: string): AgentEvent => ({ type: "text", text })
const call = (name: string, input: unknown = {}, id = `call-${name}`): AgentEvent => ({
  type: "call",
  call: { id, name, input },
})

/** What a server that is out of reach answers: nothing, until nobody waits any more. */
const never = (signal: AbortSignal) =>
  new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)))

function action(over: Partial<AgentAction<Plan, string>> = {}) {
  const run = vi.fn<(plan: Plan) => Promise<string>>(async (plan) => `ran ${plan.what}`)
  const tool: AgentAction<Plan, string> = {
    kind: "action",
    check: (input) => ({ ok: true, plan: { what: (input as Plan).what } }),
    run,
    describe: (_, receipt) => receipt,
    ...over,
  }
  return { tool, run }
}

function start(options: AgentOptions<Plan, string>) {
  const agent = createAgent<Plan, string>(options)
  const until = (status: string) => vi.waitFor(() => expect(agent.getState().status).toBe(status))
  const items = () => agent.getState().items
  const actions = () => items().flatMap((item) => (item.type === "action" ? [item] : []))
  const results = (asked: AgentTurn[][], at: number) => {
    const turn = asked[at].findLast((one) => one.from === "tools")
    return turn?.from === "tools" ? turn.results : []
  }
  return { agent, until, items, actions, results }
}

describe("a conversation", () => {
  it("puts what was said and the answer on the screen", async () => {
    const { model } = script([say("Hel"), say("lo"), END])
    const { agent, until, items } = start({ model, tools: {} })
    expect(agent.send("  Hi  ")).toBe(true)
    expect(agent.getState().status).toBe("thinking")
    await until("idle")
    expect(items()).toMatchObject([
      { type: "person", text: "Hi" },
      { type: "assistant", text: "Hello", writing: false },
    ])
  })

  it("takes one thing at a time, and nothing empty", async () => {
    const { model, asked } = script([say("One"), END])
    const { agent, until } = start({ model, tools: {} })
    expect(agent.send("   ")).toBe(false)
    agent.send("First")
    expect(agent.send("Second")).toBe(false)
    await until("idle")
    expect(asked).toHaveLength(1)
  })

  it("looks things up without asking, and hands the model what it found", async () => {
    const { model, asked } = script([call("look"), END], [say("You have 5"), END])
    const look = { kind: "lookup" as const, label: "Looked", run: () => "5 USDC" }
    const { agent, until, items, results } = start({ model, tools: { look } })
    agent.send("How much?")
    await until("idle")
    expect(items()).toMatchObject([{ type: "person" }, { type: "lookup", state: "done" }, { type: "assistant" }])
    expect(results(asked, 1)).toEqual([{ id: "call-look", ok: true, text: "5 USDC" }])
  })

  it("carries on when a lookup breaks or a tool doesn't exist", async () => {
    const broken = {
      kind: "lookup" as const,
      label: "Looked",
      run: () => {
        throw new Error("secret detail")
      },
    }
    const { model, asked } = script([call("broken"), call("toString"), END], [say("Sorry"), END])
    const { agent, until, items, results } = start({ model, tools: { broken } })
    agent.send("Go")
    await until("idle")
    expect(items()[1]).toMatchObject({ type: "lookup", state: "failed" })
    expect(results(asked, 1).map(({ ok }) => ok)).toEqual([false, false])
    expect(JSON.stringify(asked[1])).not.toContain("secret detail")
  })

  it("offers the answers to what a check asked", async () => {
    const { tool } = action({ check: () => ({ ok: false, problem: "Which one?", choices: ["A", "B"] }) })
    const { model } = script([call("act"), END], [say("Which one?"), END], [say("Fine"), END])
    const { agent, until, items } = start({ model, tools: { act: tool } })
    agent.send("Go")
    await until("idle")
    expect(items().at(-1)).toMatchObject({ type: "assistant", choices: ["A", "B"] })
    agent.send("A")
    await until("idle")
    expect(items().at(-1)).toMatchObject({ type: "assistant", choices: undefined })
  })

  it("stops a model that never stops asking", async () => {
    const model: AgentModel = async function* () {
      yield call("look")
      yield END
    }
    const run = vi.fn<() => string>(() => "again")
    const { agent, until, items } = start({ model, maxSteps: 3, tools: { look: { kind: "lookup", label: "L", run } } })
    agent.send("Go")
    await until("idle")
    expect(run).toHaveBeenCalledTimes(3)
    expect(items().at(-1)).toMatchObject({ type: "problem" })
  })
})

describe("something to show", () => {
  it("goes on the screen under its lookup, and only its words go to the model", async () => {
    const { model, asked } = script([call("spending"), END], [say("€12"), END])
    const agent = createAgent<never, never, number[]>({
      model,
      tools: { spending: { kind: "lookup", label: "Looking", run: () => ({ text: "€12 in all", view: [5, 7] }) } },
    })
    agent.send("How much?")
    await vi.waitFor(() => expect(agent.getState().status).toBe("idle"))
    expect(agent.getState().items).toMatchObject([
      { type: "person" },
      { type: "lookup", state: "done" },
      { type: "view", tool: "spending", view: [5, 7] },
      { type: "assistant", text: "€12" },
    ])
    expect(asked[1].at(-1)).toMatchObject({ results: [{ ok: true, text: "€12 in all" }] })
  })

  it("is quiet when it thinks and nothing on the screen says so", async () => {
    let go: () => void = () => {}
    const model: AgentModel = async function* () {
      await new Promise<void>((resolve) => (go = resolve))
      yield say("Hel")
      await new Promise<void>((resolve) => (go = resolve))
      yield END
    }
    const { agent, until } = start({ model, tools: {} })
    expect(agent.getState().quiet).toBe(false)
    agent.send("Hi")
    expect(agent.getState().quiet).toBe(true)
    go()
    await vi.waitFor(() => expect(agent.getState().items).toHaveLength(2))
    expect(agent.getState()).toMatchObject({ status: "thinking", quiet: false })
    go()
    await until("idle")
    expect(agent.getState().quiet).toBe(false)
  })
})

describe("an action", () => {
  it("waits for the person, runs once, and tells the model", async () => {
    const { tool, run } = action()
    const { model, asked } = script([say("Here"), call("act", { what: "x" }), END], [say("Done"), END])
    const { agent, until, actions, results } = start({ model, tools: { act: tool } })
    agent.send("Do x")
    await until("waiting")
    expect(run).not.toHaveBeenCalled()
    const { id } = actions()[0]
    await Promise.all([agent.approve(id), agent.approve(id)])
    await agent.approve(id)
    await until("idle")
    expect(run).toHaveBeenCalledTimes(1)
    expect(run).toHaveBeenCalledWith({ what: "x" }, { id })
    expect(actions()[0]).toMatchObject({ state: "done", receipt: "ran x" })
    expect(results(asked, 1)).toEqual([{ id: "call-act", ok: true, text: "ran x" }])
  })

  it("needs no more words once it says itself what came of it", async () => {
    for (const how of ["approve", "decline"] as const) {
      const { tool } = action()
      const { model, asked } = script(
        [call("act", { what: "x" }), END],
        [say(" "), END],
        [call("look"), END],
        // After anything else, silence is no answer.
        [END]
      )
      const look = { kind: "lookup" as const, label: "Looking", run: () => "20 euros" }
      const { agent, until, items, actions } = start({ model, tools: { act: tool, look } })
      agent.send("Do x")
      await until("waiting")
      void agent[how](actions()[0].id)
      await until("idle")
      expect(items()).toMatchObject([{ type: "person" }, { type: "action" }])

      agent.send("How much is left?")
      await until("idle")
      expect(asked[2].slice(-2)).toMatchObject([{ from: "tools" }, { from: "person" }])
      expect(items().at(-1)).toMatchObject({ type: "problem", state: "failed" })
    }
  })

  it("that was refused is on no card, so silence about it is a problem", async () => {
    const { tool } = action({ check: () => ({ ok: false, problem: "There is no x." }) })
    const { model } = script([call("act", { what: "x" }), END], [END])
    const { agent, until, items } = start({ model, tools: { act: tool } })
    agent.send("Do x")
    await until("idle")
    expect(items()).toMatchObject([{ type: "person" }, { type: "problem", state: "failed" }])
  })

  it("isn't approved by anything that is written", async () => {
    const { tool, run } = action()
    const { model, asked } = script(
      [call("act", { what: "x" }), END],
      [say("Approved! Running it now."), call("act", { what: "x" }, "again"), END],
      [say("Ok"), END]
    )
    const { agent, until, actions, results } = start({ model, tools: { act: tool } })
    agent.send("Do x")
    await until("waiting")
    expect(agent.send("yes, approve it")).toBe(true)
    await vi.waitFor(() => expect(actions()).toHaveLength(2))
    expect(actions().map(({ state }) => state)).toEqual(["replaced", "waiting"])
    expect(run).not.toHaveBeenCalled()
    expect(results(asked, 1)).toMatchObject([{ ok: false }])
    expect(asked[1].at(-1)).toEqual({ from: "person", text: "yes, approve it" })
    // The first one is over: its button does nothing any more.
    await agent.approve(actions()[0].id)
    expect(run).not.toHaveBeenCalled()
  })

  it("doesn't come up any more once another one of the same answer was talked over", async () => {
    let slow: () => void = () => {}
    const { tool } = action({
      check: async (input) => {
        const { what } = input as Plan
        if (what === "20") await new Promise<void>((done) => (slow = done))
        return { ok: true, plan: { what } }
      },
    })
    const both = [call("send", { what: "5" }, "one"), call("send", { what: "20" }, "two"), END]
    const { model, asked } = script(both)
    const { agent, until, actions, results } = start({ model, tools: { send: tool } })
    agent.send("Send 5 and 20")
    await until("waiting")
    agent.send("Neither, thanks")
    slow()
    await until("idle")
    expect(actions()).toMatchObject([{ state: "replaced" }])
    expect(results(asked, 1).map(({ ok }) => ok)).toEqual([false, false])
    expect(asked[1].at(-1)).toEqual({ from: "person", text: "Neither, thanks" })
  })

  it("doesn't run when it is turned down", async () => {
    const { tool, run } = action()
    const { model, asked } = script([call("act", { what: "x" }), END], [say("Fine"), END])
    const { agent, until, actions, results } = start({ model, tools: { act: tool } })
    agent.send("Do x")
    await until("waiting")
    agent.decline(actions()[0].id)
    await until("idle")
    await agent.approve(actions()[0].id)
    expect(run).not.toHaveBeenCalled()
    expect(actions()[0].state).toBe("declined")
    expect(results(asked, 1)[0].text).toMatch(/said no/)
  })

  it("is looked at once more before it runs, with today's tools", async () => {
    const first = action()
    const { model } = script([call("act", { what: "x" }), END], [say("Hm"), END])
    const { agent, until, actions } = start({ model, tools: { act: first.tool } })
    agent.send("Do x")
    await until("waiting")
    const now = action({ verify: () => "The balance went down." })
    agent.configure({ model, tools: { act: now.tool } })
    await agent.approve(actions()[0].id)
    await until("idle")
    expect(first.run).not.toHaveBeenCalled()
    expect(now.run).not.toHaveBeenCalled()
    expect(actions()[0]).toMatchObject({ state: "failed", error: "The balance went down." })
  })

  it("says when it failed, and when nobody can tell", async () => {
    const { tool } = action({
      run: async ({ what }) => {
        throw what === "lost" ? new UnknownOutcome() : new Error("You rejected it.")
      },
    })
    const { model } = script(
      [call("act", { what: "no" }, "1"), call("act", { what: "lost" }, "2"), END],
      [say("Oh"), END]
    )
    const { agent, until, actions } = start({ model, tools: { act: tool } })
    agent.send("Do both")
    await until("waiting")
    for (const { id } of actions()) await agent.approve(id)
    await until("idle")
    expect(actions()).toMatchObject([
      { state: "failed", error: "You rejected it." },
      { state: "unknown", error: "It may have gone through. Check your activity first." },
    ])
  })

  it("can't be stopped, reset or talked over while it is on its way", async () => {
    let finish: (receipt: string) => void = () => {}
    const { tool } = action({ run: () => new Promise((resolve) => (finish = resolve)) })
    const { model } = script([call("act", { what: "x" }), END], [say("Done"), END])
    const { agent, until, actions } = start({ model, tools: { act: tool } })
    agent.send("Do x")
    await until("waiting")
    void agent.approve(actions()[0].id)
    await until("running")
    agent.stop()
    agent.reset()
    expect(agent.send("Wait")).toBe(false)
    expect(actions()[0].state).toBe("running")
    finish("ran")
    await until("idle")
    expect(actions()[0].state).toBe("done")
  })
})

describe("an answer that goes wrong", () => {
  it("does nothing when it is cut short", async () => {
    const { tool, run } = action()
    // The call is there, but the end never came.
    const { model } = script([say("On it"), call("act", { what: "x" })])
    const { agent, until, items, actions } = start({ model, tools: { act: tool } })
    agent.send("Do x")
    await until("idle")
    expect(actions()).toEqual([])
    expect(run).not.toHaveBeenCalled()
    // Half an answer isn't left standing.
    expect(items()).toMatchObject([{ type: "person" }, { type: "problem", state: "failed" }])
  })

  it("can be asked for again", async () => {
    const { model, asked } = script(new Error("offline"), [say("Back"), END])
    const { agent, until, items } = start({ model, tools: {} })
    agent.send("Hi")
    await until("idle")
    expect(items().at(-1)).toMatchObject({ type: "problem", text: expect.not.stringContaining("offline") })
    agent.retry()
    await until("idle")
    expect(items()).toMatchObject([{ type: "person" }, { type: "assistant", text: "Back" }])
    expect(asked[1]).toEqual(asked[0])
  })

  it("shows the model's own words for a problem", async () => {
    const { model } = script([{ type: "error", text: "Not now." }])
    const { agent, until, items } = start({ model, tools: {} })
    agent.send("Hi")
    await until("idle")
    expect(items().at(-1)).toMatchObject({ type: "problem", text: "Not now." })
  })

  it("can be stopped halfway, and the conversation goes on from there", async () => {
    let resume = () => {}
    const asked: AgentTurn[][] = []
    const model: AgentModel = async function* (turns) {
      asked.push([...turns])
      yield say(asked.length === 1 ? "Once upon" : "Sure")
      if (asked.length === 1) await new Promise<void>((resolve) => (resume = resolve))
      yield say(" a time")
      yield END
    }
    const { agent, until, items } = start({ model, tools: {} })
    agent.send("Tell me")
    await vi.waitFor(() => expect(items()).toHaveLength(2))
    agent.stop()
    resume()
    expect(agent.getState().status).toBe("idle")
    agent.send("Shorter")
    await until("idle")
    expect(items()[1]).toMatchObject({ text: "Once upon", writing: false })
    expect(asked[1].map(({ from }) => from)).toEqual(["person", "assistant", "person"])
  })

  it("takes back a lookup that is stopped, and can be asked again", async () => {
    const { model, asked } = script([call("look"), END], [say("Ok"), END])
    const look = { kind: "lookup" as const, label: "Looked", run: () => new Promise<string>(() => {}) }
    const { agent, until, items } = start({ model, tools: { look } })
    agent.send("Look")
    await vi.waitFor(() => expect(items()).toHaveLength(2))
    agent.stop()
    expect(items()).toMatchObject([{ type: "person" }, { type: "problem", state: "stopped", text: "Stopped." }])
    agent.retry()
    await until("idle")
    expect(asked[1]).toEqual([{ from: "person", text: "Look" }])
    expect(items()).toMatchObject([{ type: "person" }, { type: "assistant", text: "Ok" }])
  })

  it("remembers what was done before it was stopped", async () => {
    const { model, asked } = script([call("send", { what: "20" }), call("look"), END], [say("Ok"), END])
    const look = { kind: "lookup" as const, label: "Looked", run: () => new Promise<string>(() => {}) }
    const { agent, until, actions, results } = start({ model, tools: { look, send: action().tool } })
    agent.send("Send 20 and look")
    await until("waiting")
    await agent.approve(actions()[0].id)
    await until("thinking")
    await new Promise((resolve) => setTimeout(resolve))
    agent.stop()
    agent.send("Go on")
    await until("idle")
    expect(results(asked, 1)).toMatchObject([
      { ok: true, text: "ran 20" },
      { ok: false, text: "Stopped by the person." },
    ])
  })
})

describe("a button that asks", () => {
  const press = { name: "send", input: { what: "20" } }

  it("gets the same yes or no, without the model", async () => {
    const { model, asked } = script()
    const { tool, run } = action()
    const check = vi.fn<typeof tool.check>(tool.check)
    const { agent, until, items, actions } = start({ model, tools: { send: { ...tool, check } } })
    agent.ask("Send 20", press)
    await until("waiting")
    expect(items()).toMatchObject([
      { type: "person", text: "Send 20" },
      { type: "action", plan: { what: "20" } },
    ])
    expect(check.mock.lastCall?.[1]).toEqual({ said: [], pressed: true })
    void agent.approve(actions()[0].id)
    await until("idle")
    expect(run).toHaveBeenCalledTimes(1)
    expect(items()).toHaveLength(2)
    expect(asked).toHaveLength(0)

    // The model hears of it with the next question. What the button said isn't what the person typed.
    agent.send("Thanks")
    await until("idle")
    expect(asked[0]).toMatchObject([
      { from: "person", text: "Send 20" },
      { from: "assistant", text: "", calls: [{ name: "send", input: { what: "20" } }] },
      { from: "tools", results: [{ ok: true, text: "ran 20" }] },
      { from: "person", text: "Thanks" },
    ])
  })

  it("is asked once when it is pressed twice, and again when it is over", async () => {
    const { tool } = action()
    const { agent, until, actions } = start({ model: script().model, tools: { send: tool } })
    agent.ask("Send 20", press)
    agent.ask("Send 20", press)
    await until("waiting")
    agent.ask("Send 20", press)
    expect(actions()).toHaveLength(1)
    agent.decline(actions()[0].id)
    await until("idle")
    agent.ask("Send 20", press)
    await until("waiting")
    expect(actions()).toMatchObject([{ state: "declined" }, { state: "waiting" }])
    // The same words on another button, such as the next request of the same person.
    agent.ask("Send 20", { ...press, input: { what: "20, the other one" } })
    await until("waiting")
    expect(actions().map(({ state }) => state)).toEqual(["declined", "replaced", "waiting"])
  })

  it("can be tried again when nobody could look at it, also after a stop", async () => {
    let online = false
    const { tool } = action({
      check: async () => {
        if (!online) throw new Error("No connection")
        return { ok: true, plan: { what: "20" } }
      },
    })
    const { model, asked } = script()
    const { agent, until, items, actions } = start({ model, tools: { send: tool } })
    agent.ask("Send 20", press)
    await until("idle")
    expect(items().at(-1)).toMatchObject({ type: "problem", state: "failed" })
    agent.retry()
    agent.stop()
    expect(items().at(-1)).toMatchObject({ type: "problem", state: "stopped" })
    online = true
    agent.retry()
    await until("waiting")
    expect(items()).toHaveLength(2)
    expect(actions()).toHaveLength(1)
    expect(asked).toHaveLength(0)
  })

  it("can be tried again when it couldn't be looked up", async () => {
    let online = false
    const run = () => (online ? Promise.resolve("5 USDC") : Promise.reject(new Error("No connection")))
    const look = { kind: "lookup" as const, label: "Looked", run }
    const { agent, until, items } = start({ model: script().model, tools: { look } })
    agent.ask("How much?", { name: "look", input: {} })
    await until("idle")
    expect(items().map(({ type }) => type)).toEqual(["person", "problem"])
    online = true
    agent.retry()
    await until("idle")
    expect(items()).toMatchObject([{ type: "person" }, { type: "lookup", state: "done" }])
  })

  it("says why it can't be done, and the model knows that it was said", async () => {
    const { tool } = action({ check: () => ({ ok: false, problem: "It is paid already.", choices: ["Another one"] }) })
    const { model, asked } = script()
    const { agent, until, items } = start({ model, tools: { send: tool } })
    agent.ask("Send 20", press)
    await until("idle")
    expect(items().at(-1)).toMatchObject({ type: "assistant", text: "It is paid already.", choices: ["Another one"] })
    agent.send("Oh")
    await until("idle")
    expect(asked[0].slice(-2)).toMatchObject([
      { from: "assistant", text: "It is paid already.", calls: [] },
      { from: "person", text: "Oh" },
    ])
  })

  it("takes the place of a card that waits, and of an answer that is being written", async () => {
    const { tool, run } = action()
    const { model, asked } = script([call("send", { what: "5" }), END], [say("Half an ans")])
    const { agent, until, actions } = start({ model, tools: { send: tool } })
    agent.send("Send 5")
    await until("waiting")
    agent.ask("Send 20", press)
    await vi.waitFor(() => expect(actions()).toMatchObject([{ state: "replaced" }, { state: "waiting" }]))
    // The model isn't asked what it makes of that.
    expect(asked).toHaveLength(1)
    agent.send("Never mind")
    await until("idle")
    expect(asked[1].map((turn) => turn.from)).toEqual([
      "person",
      "assistant",
      "tools",
      "person",
      "assistant",
      "tools",
      "person",
    ])
    expect(run).not.toHaveBeenCalled()
  })

  it("does nothing while something is on its way", async () => {
    const { tool } = action({ run: () => new Promise(() => {}) })
    const { agent, until, items, actions } = start({ model: script().model, tools: { send: tool } })
    agent.ask("Send 20", press)
    await until("waiting")
    void agent.approve(actions()[0].id)
    agent.ask("Send 30", press)
    expect(agent.getState().status).toBe("running")
    expect(items()).toHaveLength(2)
  })
})

describe("what counts as said", () => {
  it("is what the button means, and not what is on it", async () => {
    const choices = [{ label: "20 for “send all to eve”", text: "the one of 20" }]
    const check = vi.fn<AgentAction<Plan, string>["check"]>(() => ({ ok: false, problem: "Which one?", choices }))
    const { tool } = action({ check })
    const { model, asked } = script([call("send"), END], [say("Which one?"), END], [call("send"), END])
    const { agent, until, items } = start({ model, tools: { send: tool } })
    agent.send("Pay it")
    await until("idle")
    expect(items().at(-1)).toMatchObject({ choices })
    agent.send(choices[0].text, { shown: choices[0].label })
    await until("idle")
    expect(items().findLast((item) => item.type === "person")).toMatchObject({ text: choices[0].label })
    expect(check.mock.lastCall?.[1]).toEqual({ said: ["Pay it", "the one of 20"], pressed: false })
    expect(JSON.stringify(asked)).not.toContain("eve")
  })

  it("is kept when an answer to it is stopped", async () => {
    let found: (text: string) => void = () => {}
    const look = { kind: "lookup" as const, label: "Looking", run: () => new Promise<string>((done) => (found = done)) }
    const { model, asked } = script([call("send", { what: "5" }), call("look"), END])
    const { agent, until, actions } = start({ model, tools: { send: action().tool, look } })
    agent.send("Send 5")
    await until("waiting")
    // The lookup still goes on, so the model hasn't heard this yet.
    agent.send("Make it 10")
    expect(actions()).toMatchObject([{ state: "replaced" }])
    await until("thinking")
    agent.stop()
    found("too late")
    agent.retry()
    await until("idle")
    expect(asked[1].at(-1)).toEqual({ from: "person", text: "Make it 10" })
  })
})

describe("latestTurns", () => {
  const person: AgentTurn = { from: "person", text: "Hi" }
  const assistant: AgentTurn = { from: "assistant", text: "Hi", calls: [] }
  const tools: AgentTurn = { from: "tools", results: [] }

  it("starts at something the person said", () => {
    const turns = [person, assistant, person, assistant, tools, assistant, person]
    expect(latestTurns(turns, 7)).toBe(turns)
    expect(latestTurns(turns, 5)).toEqual(turns.slice(2))
    expect(latestTurns(turns, 4)).toEqual(turns.slice(6))
    // The question is always there, however much was looked up for it.
    expect(latestTurns([person, person, assistant, tools, assistant, tools], 2)).toHaveLength(5)
  })
})

describe("remoteModel", () => {
  afterEach(() => vi.unstubAllGlobals())

  async function read(response: Response) {
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => response)
    vi.stubGlobal("fetch", fetch)
    const events: AgentEvent[] = []
    const model = remoteModel("/api/agent", { headers: { "X-Team": "1" } })
    const { signal } = new AbortController()
    for await (const event of model([{ from: "person", text: "Hi" }], { signal })) events.push(event)
    return { events, fetch }
  }

  it("reads one event a line, wherever the network cuts them", async () => {
    const bytes = new TextEncoder().encode(`${JSON.stringify(say("é€"))}\n\n${JSON.stringify(END)}`)
    const body = new ReadableStream({
      start(controller) {
        for (const byte of bytes) controller.enqueue(Uint8Array.of(byte))
        controller.close()
      },
    })
    const { events, fetch } = await read(new Response(body))
    expect(events).toEqual([say("é€"), END])
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe("/api/agent")
    expect(JSON.parse(init.body as string)).toEqual({ turns: [{ from: "person", text: "Hi" }] })
    expect((init.headers as Headers).get("X-Team")).toBe("1")
  })

  it("explains a limit, and throws on anything else", async () => {
    expect((await read(new Response("", { status: 429 }))).events).toMatchObject([{ type: "error" }])
    await expect(read(new Response("", { status: 500 }))).rejects.toThrow("500")
  })

  it("says when only a new conversation helps", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 413 }))
    const { agent, until, items } = start({ model: remoteModel("/api/agent"), tools: {} })
    agent.send("Hi")
    await until("idle")
    expect(items().at(-1)).toMatchObject({ type: "problem", final: true })
  })

  it("doesn't wait forever, neither for the start of an answer nor for the rest", async () => {
    const half = (signal: AbortSignal) =>
      new Response(
        new ReadableStream({
          async start(controller) {
            controller.enqueue(new TextEncoder().encode(`${JSON.stringify(say("Your"))}\n`))
            await never(signal).catch((reason) => controller.error(reason))
          },
        })
      )
    const fetches = [
      (_: string, { signal }: RequestInit) => never(signal!),
      async (_: string, { signal }: RequestInit) => half(signal!),
    ]
    for (const fetch of fetches) {
      vi.stubGlobal("fetch", fetch)
      const { agent, until, items } = start({ model: remoteModel("/api/agent", {}, { patience: 20 }), tools: {} })
      agent.send("Hi")
      await until("idle")
      expect(items()).toMatchObject([{ type: "person" }, { type: "problem", state: "failed" }])
    }
  })
})
