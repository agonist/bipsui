import * as React from "react"

/**
 * The loop behind an assistant that can act. A language model says what it would like to do, and
 * everything it says is treated as a suggestion: lookups run by themselves, while an action is checked
 * by your code, turned into a plan, and waits until the person says yes to that plan. No text, from the
 * person, the model or anything the model read, can say yes to one.
 */

/** Something the model asks for. The input is whatever it wrote, so check it before using any of it. */
export interface AgentCall {
  id: string
  /** The tool's name. */
  name: string
  input: unknown
}

/** What came of a call, in words for the model. */
export interface AgentResult {
  /** The call's id. */
  id: string
  ok: boolean
  text: string
}

/** The conversation as the model sees it. It only ever grows. */
export type AgentTurn =
  | { from: "person"; text: string }
  /** `raw` is the turn as the model's API gave it, to hand back as it was. */
  | { from: "assistant"; text: string; calls: AgentCall[]; raw?: unknown }
  | { from: "tools"; results: AgentResult[] }

/** What a model sends while it answers. Nothing it asked for runs before "end": an answer cut short does nothing. */
export type AgentEvent =
  | { type: "text"; text: string }
  | { type: "call"; call: AgentCall }
  | { type: "end"; raw?: unknown }
  /** It can't answer. `text` is for the person. `final` when asking again won't help either. */
  | { type: "error"; text: string; final?: boolean }

/** A language model, or anything that answers like one. */
export type AgentModel = (turns: readonly AgentTurn[], options: { signal: AbortSignal }) => AsyncIterable<AgentEvent>

export interface AgentToolContext {
  /** Everything the person typed or picked, oldest first. What isn't in here came from somewhere else. */
  said: readonly string[]
  /** One of your own buttons asked for this, with an input of your making. The model has nothing to do with it. */
  pressed: boolean
}

/**
 * An answer to offer as a button. `text` is what pressing it says, and counts as the person's own words. So when the
 * label has something in it that somebody else wrote, such as a name or a note, give it a text without that.
 */
export type AgentChoice = string | { label: string; text?: string }

/** What a lookup found: words for the model, and something to show the person, such as rows or a chart's data. */
export interface AgentFinding<View> {
  text: string
  view?: View
}

/** Reads something. It runs without asking, so it must not change anything. */
export interface AgentLookup<View = never> {
  kind: "lookup"
  /** What it does, for the person: "Looking at your wallet". */
  label: string
  /** The same once it is done: "Looked at your wallet". */
  doneLabel?: string
  /** Returns what it found, in words for the model. Add a `view` to show something as well. */
  run: (input: unknown, context: AgentToolContext) => string | AgentFinding<View> | Promise<string | AgentFinding<View>>
}

/** Whether an action can go ahead. `problem` is a sentence for the person, `choices` are answers to it. */
export type AgentCheck<Plan> =
  | { ok: true; plan: Plan }
  | { ok: false; problem: string; choices?: readonly AgentChoice[] }

/** Changes something, such as sending money. It runs once, after the person approved its plan. */
export interface AgentAction<Plan, Receipt> {
  kind: "action"
  /**
   * Turns what the model wrote into a plan, from your own data, or says what is missing or wrong. Throw when it can't be
   * looked at now, such as without a connection.
   */
  check: (input: unknown, context: AgentToolContext) => AgentCheck<Plan> | Promise<AgentCheck<Plan>>
  /** Looks at an approved plan once more, just before it runs. Returns what is wrong with it by now. */
  verify?: (plan: Plan) => string | undefined | Promise<string | undefined>
  /** Does it: exactly the plan the person saw. Throw when it didn't happen, `UnknownOutcome` when you can't tell. */
  run: (plan: Plan, details: { id: string }) => Promise<Receipt>
  /** What came of it, in words for the model. */
  describe: (plan: Plan, receipt: Receipt) => string
}

export type AgentTool<Plan, Receipt, View = never> = AgentLookup<View> | AgentAction<Plan, Receipt>

/**
 * Throw it from an action's `run` when it may or may not have happened, such as a connection lost after
 * the transaction left. The person is told to look before they try again.
 */
export class UnknownOutcome extends Error {
  name = "UnknownOutcome"
}

/**
 * Where an action stands. "replaced": the person wrote something else instead of approving it.
 * "unknown": it may or may not have happened.
 */
export type AgentActionState = "waiting" | "running" | "done" | "failed" | "unknown" | "declined" | "replaced"

export interface AgentActionItem<Plan = unknown, Receipt = unknown> {
  id: string
  type: "action"
  /** The tool's name. */
  tool: string
  plan: Plan
  state: AgentActionState
  /** Once it is done. */
  receipt?: Receipt
  /** Why it didn't happen. */
  error?: string
}

/** One entry of the conversation on the screen. */
export type AgentItem<Plan = unknown, Receipt = unknown, View = unknown> =
  | { id: string; type: "person"; text: string; writing?: false }
  /** `writing` until the last word is in. `choices` are answers to offer as buttons. */
  | { id: string; type: "assistant"; text: string; writing: boolean; choices?: readonly AgentChoice[] }
  | { id: string; type: "lookup"; label: string; state: "running" | "done" | "failed" }
  /** What a lookup found, to show. `tool` is the lookup's name. */
  | { id: string; type: "view"; tool: string; view: View }
  | AgentActionItem<Plan, Receipt>
  /**
   * There is no answer: the model couldn't give one, or the person stopped it before its first word. After a `final` one
   * only a new conversation helps, so offer `reset` in place of `retry`.
   */
  | { id: string; type: "problem"; state: "failed" | "stopped"; text: string; final?: boolean }

/** "waiting" is for the person's approval, "running" is an approved action on its way. */
export type AgentStatus = "idle" | "thinking" | "waiting" | "running"

export interface AgentState<Plan = unknown, Receipt = unknown, View = unknown> {
  items: readonly AgentItem<Plan, Receipt, View>[]
  status: AgentStatus
  /** It is thinking, and nothing among the items says so yet: the moment for a sign of life. */
  quiet: boolean
}

export interface AgentOptions<Plan, Receipt, View = never> {
  model: AgentModel
  /** The tools, by the names the model knows them by. */
  tools: Record<string, AgentTool<Plan, Receipt, View>>
  /** How many times the model may answer before the person speaks again. Default 8. */
  maxSteps?: number
}

export interface Agent<Plan, Receipt, View = never> {
  getState: () => AgentState<Plan, Receipt, View>
  subscribe: (listener: () => void) => () => void
  /**
   * Says something to the assistant. An action still waiting is dropped: what was said replaces it.
   * False when it can't be said now, as the assistant is thinking or an action is on its way. The screen can show
   * something else than what is said, such as the label of a button.
   */
  send: (text: string, options?: { shown?: string }) => boolean
  /**
   * Asks for one thing without the model, for a button that knows exactly what it wants. It gets the same check and the
   * same yes or no. `text` is what the conversation shows, and the model hears of it with the next message. Pressed
   * twice it is asked once.
   */
  ask: (text: string, call: Omit<AgentCall, "id">) => void
  /** Runs a waiting action. For a button the person presses, and nothing else. */
  approve: (id: string) => Promise<void>
  decline: (id: string) => void
  /** Stops an answer halfway. An action that was approved can't be stopped here. */
  stop: () => void
  /** Asks the model again, after a problem or a stop. */
  retry: () => void
  /** Starts a new conversation. Does nothing while an action is on its way. */
  reset: () => void
  /** Takes another model or other tools. The next step uses them. */
  configure: (options: AgentOptions<Plan, Receipt, View>) => void
}

const NO_ANSWER = "The assistant couldn't answer. Check your connection and try again."
const NOT_CHECKED = "That couldn't be checked just now, so nothing was done."
const NOT_APPROVED = "Not approved, and nothing was done. The person wrote something instead."
const TOO_LONG = "That took too many steps. Try asking for one thing at a time."

/** An assistant's conversation. `subscribe` and `getState` tell what is on the screen, the rest is what the person can do. */
export function createAgent<Plan, Receipt, View = never>(
  initial: AgentOptions<Plan, Receipt, View>
): Agent<Plan, Receipt, View> {
  type Item = AgentItem<Plan, Receipt, View>
  type ActionItem = AgentActionItem<Plan, Receipt>

  let options = initial
  let state: AgentState<Plan, Receipt, View> = { items: [], status: "idle", quiet: false }
  let turns: AgentTurn[] = []
  /** What the person typed or picked themselves. */
  let said: string[] = []
  /** What a button asked for, until it was looked at: "try again" asks for the same. */
  let pressed: Omit<AgentCall, "id"> | undefined
  /** The button pressed last. While what it asked for is there or on its way, a second press asks for nothing new. */
  let lastPress = ""
  /** The round of answers going on. Whatever arrives for an older one is too late. */
  let round: { controller: AbortController; answered: Map<string, AgentResult> } | undefined
  /** What was said in place of an approval, for once the round has the answers it waits for. */
  let interjection: string | undefined
  /** The last thing that happened is a card with its outcome on it, so the model may have nothing left to say. */
  let cardSaysIt = false
  /** The actions waiting for the person, and how to give the model its answer. */
  const waiting = new Map<string, (result: Omit<AgentResult, "id">) => void>()
  const listeners = new Set<() => void>()
  let count = 0

  const nextId = () => `item-${++count}`

  function setItems(items: readonly Item[]) {
    const has = (wanted: AgentActionState) => items.some((item) => item.type === "action" && item.state === wanted)
    const status = has("running") ? "running" : has("waiting") ? "waiting" : round ? "thinking" : "idle"
    const last = items.at(-1)
    const busy = (last?.type === "assistant" && last.writing) || (last?.type === "lookup" && last.state === "running")
    state = { items, status, quiet: status === "thinking" && !busy }
    for (const listener of listeners) listener()
  }
  const add = (item: Item) => setItems([...state.items, item])
  const update = (id: string, change: Partial<Item>) =>
    setItems(state.items.map((item) => (item.id === id ? ({ ...item, ...change } as Item) : item)))
  const remove = (id: string) => setItems(state.items.filter((item) => item.id !== id))
  const actionOf = (id: string) =>
    state.items.find((item): item is ActionItem => item.type === "action" && item.id === id)

  function begin() {
    const mine = { controller: new AbortController(), answered: new Map<string, AgentResult>() }
    round = mine
    setItems(state.items)
    return { ...mine, late: () => round !== mine }
  }

  /** The person said something in place of a yes, so the model goes on from there. */
  function takeInterjection() {
    if (interjection === undefined) return false
    turns = [...turns, { from: "person", text: interjection }]
    interjection = undefined
    cardSaysIt = false
    return true
  }

  /** Lets the model answer until it has nothing left to ask for. */
  async function answer() {
    const { controller, answered, late } = begin()
    const { signal } = controller

    let writing: string | undefined
    /** Answers to the last thing a check asked, to offer under the model's own words. */
    let choices: readonly AgentChoice[] | undefined
    try {
      for (let step = 0; step < (options.maxSteps ?? 8); step++) {
        const calls: AgentCall[] = []
        let text = ""
        let raw: unknown
        let ended = false
        writing = undefined

        for await (const event of options.model(turns, { signal })) {
          if (late()) return
          if (event.type === "error") throw new ModelProblem(event.text, event.final)
          if (event.type === "call") calls.push(event.call)
          if (event.type === "text" && event.text) {
            text += event.text
            if (writing) update(writing, { text })
            else {
              writing = nextId()
              add({ id: writing, type: "assistant", text, writing: true })
            }
          }
          if (event.type === "end") {
            raw = event.raw
            ended = true
          }
        }
        if (late()) return
        const silent = text.trim() === "" && calls.length === 0
        if (!ended || (silent && !cardSaysIt)) throw new ModelProblem(NO_ANSWER)

        if (!silent) turns = [...turns, { from: "assistant", text, calls, raw }]
        if (writing && silent) remove(writing)
        else if (writing) update(writing, { writing: false, choices: calls.length === 0 ? choices : undefined })
        writing = undefined
        if (calls.length === 0) {
          round = undefined
          setItems(state.items)
          return
        }

        choices = undefined
        const outcomes = await Promise.all(
          calls.map(async (call) => {
            const outcome = await settle(call, late, false)
            answered.set(call.id, outcome.result)
            return outcome
          })
        )
        if (late()) return
        turns = [...turns, { from: "tools", results: outcomes.map(({ result }) => result) }]
        choices = outcomes.find((outcome) => outcome.choices)?.choices
        cardSaysIt = outcomes.every((outcome) => outcome.onCard)
        if (takeInterjection()) {
          choices = undefined
          step = -1
        }
      }
      throw new ModelProblem(TOO_LONG)
    } catch (error) {
      if (late()) return
      // Half an answer is no answer: asking again brings a whole one.
      if (writing) remove(writing)
      round = undefined
      const problem = error instanceof ModelProblem ? error : new ModelProblem(NO_ANSWER)
      add({ id: nextId(), type: "problem", state: "failed", text: problem.message, final: problem.final })
    }
  }

  /** The same for a button. There is nobody to ask what it means, and nobody to put the outcome in other words. */
  async function answerButton(asked: Omit<AgentCall, "id">) {
    const { late } = begin()
    const call = { ...asked, id: `button-${nextId()}` }
    pressed = asked
    const before = turns
    turns = [...turns, { from: "assistant", text: "", calls: [call] }]
    const { result, choices, short } = await settle(call, late, true)
    if (late()) return
    round = undefined
    if (short === "lost") {
      turns = before
      add({ id: nextId(), type: "problem", state: "failed", text: result.text })
      return
    }
    pressed = undefined
    turns = [...turns, { from: "tools", results: [result] }]
    if (takeInterjection()) {
      void answer()
      return
    }
    if (short === "refused") {
      turns = [...turns, { from: "assistant", text: result.text, calls: [] }]
      add({ id: nextId(), type: "assistant", text: result.text, writing: false, choices })
    } else setItems(state.items)
  }

  interface Settled {
    result: AgentResult
    choices?: readonly AgentChoice[]
    /** It came to nothing: it can't be done, or nobody could tell, and then it can be tried again. */
    short?: "refused" | "lost"
    /** The person answered a card, and what came of that is on it. */
    onCard?: boolean
  }

  /** Does what a call asks, or gets the person's word on it. Never throws: the model hears what went wrong. */
  async function settle(call: AgentCall, late: () => boolean, byButton: boolean): Promise<Settled> {
    const outcome = (ok: boolean, text: string, more?: Omit<Settled, "result">): Settled => ({
      result: { id: call.id, ok, text },
      ...more,
    })
    const context: AgentToolContext = { said: [...said], pressed: byButton }
    const tool = Object.hasOwn(options.tools, call.name) ? options.tools[call.name] : undefined
    if (!tool) return outcome(false, `There is no tool called "${call.name}".`, { short: "refused" })

    if (tool.kind === "lookup") {
      const id = nextId()
      add({ id, type: "lookup", label: tool.label, state: "running" })
      try {
        const found = await tool.run(call.input, context)
        const { text, view } = typeof found === "string" ? { text: found, view: undefined } : found
        if (!late()) {
          update(id, { state: "done", label: tool.doneLabel ?? tool.label })
          if (view !== undefined) add({ id: nextId(), type: "view", tool: call.name, view })
        }
        return outcome(true, text)
      } catch {
        // After a button, a problem that can be tried again takes its place.
        if (late()) return outcome(false, "Stopped by the person.")
        if (byButton) remove(id)
        else update(id, { state: "failed" })
        return outcome(false, "That couldn't be looked up just now.", { short: "lost" })
      }
    }

    let check: AgentCheck<Plan>
    try {
      check = await tool.check(call.input, context)
    } catch {
      return outcome(false, NOT_CHECKED, { short: "lost" })
    }
    if (late()) return outcome(false, "Stopped by the person.")
    // One of several calls, and they answered another one with words: this is no longer what they want.
    if (interjection !== undefined) return outcome(false, NOT_APPROVED)
    if (!check.ok) return outcome(false, check.problem, { choices: check.choices, short: "refused" })

    const id = nextId()
    const { plan } = check
    return new Promise((resolve) => {
      waiting.set(id, ({ ok, text }) => resolve(outcome(ok, text, { onCard: true })))
      add({ id, type: "action", tool: call.name, plan: Object.freeze(plan), state: "waiting" })
    })
  }

  /** Ends an action, once: on the screen, then for the model. */
  function conclude(id: string, change: Partial<ActionItem>, result: Omit<AgentResult, "id">) {
    const tell = waiting.get(id)
    waiting.delete(id)
    update(id, change)
    tell?.(result)
  }

  async function approve(id: string) {
    const item = actionOf(id)
    // Asked about before anything is awaited, so two presses can't both get through.
    if (item?.state !== "waiting") return
    const tool = options.tools[item.tool]
    if (tool?.kind !== "action") return
    update(id, { state: "running" })
    try {
      const problem = await tool.verify?.(item.plan)
      if (problem) {
        conclude(id, { state: "failed", error: problem }, { ok: false, text: `${problem} Nothing was done.` })
        return
      }
      const receipt = await tool.run(item.plan, { id })
      conclude(id, { state: "done", receipt }, { ok: true, text: tool.describe(item.plan, receipt) })
    } catch (error) {
      if (error instanceof UnknownOutcome) {
        const text = "It isn't known whether this went through. They have to check their activity before trying again."
        conclude(
          id,
          { state: "unknown", error: "It may have gone through. Check your activity first." },
          { ok: false, text }
        )
        return
      }
      const reason = error instanceof Error && error.message ? error.message : "It didn't go through."
      conclude(id, { state: "failed", error: reason }, { ok: false, text: `${reason} Nothing was done.` })
    }
  }

  /** Whatever waits for a yes doesn't any more, as the person went on with something else. */
  function replaceWaiting() {
    setItems(
      state.items.map((item) =>
        item.type === "action" && item.state === "waiting" ? { ...item, state: "replaced" as const } : item
      )
    )
    const unanswered = Array.from(waiting.values())
    waiting.clear()
    for (const tell of unanswered) tell({ ok: false, text: NOT_APPROVED })
  }

  /** Puts what the person said on the screen. What went wrong before is behind us by then. */
  function addPerson(text: string) {
    setItems([...state.items.filter((item) => item.type !== "problem"), { id: nextId(), type: "person", text }])
  }

  /**
   * Ends the round before its time. Whatever still comes for it is too late. When nothing came of what the model asked
   * for, it can `forget` that it did.
   */
  function leave(why: string, { forget }: { forget: boolean }) {
    if (!round) return
    const { controller, answered } = round
    controller.abort()
    round = undefined
    const last = turns.at(-1)
    if (last?.from !== "assistant" || last.calls.length === 0) return
    if (forget && answered.size === 0) turns = turns.slice(0, -1)
    else {
      // Every call needs an answer, or the model's API refuses the conversation from here on.
      const results = last.calls.map(({ id }) => answered.get(id) ?? { id, ok: false, text: why })
      turns = [...turns, { from: "tools", results }]
    }
  }

  function stop() {
    if (state.status !== "thinking" || !round) return
    leave("Stopped by the person.", { forget: true })
    takeInterjection()
    const items = state.items
      .filter((item) => item.type !== "lookup" || item.state !== "running")
      .map((item) => (item.type === "assistant" && item.writing ? { ...item, writing: false as const } : item))
    const cut = state.items.find((item) => item.type === "assistant" && item.writing)
    if (cut?.type === "assistant") turns = [...turns, { from: "assistant", text: cut.text, calls: [] }]
    // Without a word of an answer, the question would stand there as if nobody heard it.
    else items.push({ id: nextId(), type: "problem", state: "stopped", text: "Stopped." })
    setItems(items)
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    send(text, { shown } = {}) {
      const words = text.trim()
      const { status } = state
      if (!words || status === "thinking" || status === "running") return false
      said = [...said, words]
      pressed = undefined
      lastPress = ""
      if (status === "waiting") {
        interjection = words
        replaceWaiting()
        addPerson(shown ?? words)
        return true
      }
      turns = [...turns, { from: "person", text: words }]
      cardSaysIt = false
      addPerson(shown ?? words)
      void answer()
      return true
    },
    ask(text, call) {
      const { status } = state
      if (status === "running") return
      const press = JSON.stringify(call)
      // The card is there already, or on its way.
      if (status !== "idle" && press === lastPress) return
      lastPress = press
      if (status === "waiting") {
        // The model asked for that card, and hears what became of it. But it isn't asked to go on from there.
        leave(NOT_APPROVED, { forget: false })
        replaceWaiting()
      }
      stop()
      turns = [...turns, { from: "person", text }]
      addPerson(text)
      void answerButton(call)
    },
    approve,
    decline(id) {
      if (actionOf(id)?.state !== "waiting") return
      conclude(
        id,
        { state: "declined" },
        { ok: false, text: "The person said no, and nothing was done. Don't suggest it again unless they ask." }
      )
    },
    stop,
    retry() {
      if (state.status !== "idle" || turns.length === 0) return
      setItems(state.items.filter((item) => item.type !== "problem"))
      void (pressed ? answerButton(pressed) : answer())
    },
    reset() {
      if (state.status === "running") return
      round?.controller.abort()
      round = undefined
      interjection = undefined
      pressed = undefined
      lastPress = ""
      waiting.clear()
      turns = []
      said = []
      setItems([])
    },
    configure(next) {
      options = next
    },
  }
}

/** A problem with words fit for the person. */
class ModelProblem extends Error {
  constructor(
    text: string,
    readonly final?: boolean
  ) {
    super(text)
  }
}

const TOO_MUCH = { text: "This conversation has become too long. Start a new one, and go on from there.", final: true }
const PROBLEMS: Record<number, { text: string; final?: boolean }> = {
  413: TOO_MUCH,
  422: TOO_MUCH,
  429: { text: "That's a lot of messages at once. Wait a moment and try again." },
}

/**
 * The end of a long conversation: at most this many turns, from something the person said. The model reads all of it
 * each time, which gets slow and dear, and at some point it is more than your server takes.
 */
export function latestTurns(turns: readonly AgentTurn[], most: number): readonly AgentTurn[] {
  if (turns.length <= most) return turns
  const people = turns.flatMap((turn, index) => (turn.from === "person" ? [index] : []))
  return turns.slice(people.find((index) => index >= turns.length - most) ?? people.at(-1))
}

/**
 * A model behind your own address. The key stays on your server: the browser sends the conversation as
 * `{ turns }`, and reads the answer as lines of JSON, one `AgentEvent` each. A browser would wait forever for one that
 * isn't coming, so after `patience` milliseconds without a sign of it, that counts as no answer. Default a minute.
 */
export function remoteModel(
  url: string,
  init: Omit<RequestInit, "body" | "method" | "signal"> = {},
  { patience = 60_000 }: { patience?: number } = {}
): AgentModel {
  return async function* remote(turns, { signal }) {
    const headers = new Headers(init.headers)
    headers.set("Content-Type", "application/json")
    const silence = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    const wait = () => {
      clearTimeout(timer)
      timer = setTimeout(() => silence.abort(new Error("The assistant doesn't answer")), patience)
    }

    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined
    try {
      wait()
      const response = await fetch(url, {
        ...init,
        method: "POST",
        headers,
        signal: AbortSignal.any([signal, silence.signal]),
        body: JSON.stringify({ turns }),
      })
      const problem = PROBLEMS[response.status]
      if (problem) {
        yield { type: "error", ...problem }
        return
      }
      if (!response.ok || !response.body) throw new Error(`The assistant answered with status ${response.status}`)

      reader = response.body.getReader()
      const decoder = new TextDecoder()
      let rest = ""
      for (;;) {
        const { done, value } = await reader.read()
        wait()
        rest += decoder.decode(value, { stream: !done })
        const lines = rest.split("\n")
        rest = done ? "" : (lines.pop() ?? "")
        for (const line of lines) if (line.trim()) yield JSON.parse(line) as AgentEvent
        if (done) return
      }
    } finally {
      clearTimeout(timer)
      // Left early, by a stop or a problem: the rest needn't be sent.
      void reader?.cancel().catch(() => {})
    }
  }
}

/** The conversation on the screen, and what the person can do with it. */
export interface AgentHandle<Plan, Receipt, View = never>
  extends AgentState<Plan, Receipt, View>, Omit<Agent<Plan, Receipt, View>, "getState" | "subscribe" | "configure"> {}

/**
 * An assistant's conversation, kept for as long as the component is there. The model and the tools can
 * change from one render to the next: each step uses the latest, so a tool sees today's balances.
 */
export function useAgent<Plan, Receipt, View = never>(
  options: AgentOptions<Plan, Receipt, View>
): AgentHandle<Plan, Receipt, View> {
  const [agent] = React.useState(() => createAgent(options))
  React.useLayoutEffect(() => agent.configure(options))
  // Nobody is left to read the answer. An action that was approved goes on.
  React.useEffect(() => () => agent.stop(), [agent])

  const state = React.useSyncExternalStore(agent.subscribe, agent.getState, agent.getState)
  const { send, ask, approve, decline, stop, retry, reset } = agent
  return { ...state, send, ask, approve, decline, stop, retry, reset }
}
