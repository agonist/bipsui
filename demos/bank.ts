import * as React from "react"

import {
  useAgent,
  type AgentAction,
  type AgentCheck,
  type AgentEvent,
  type AgentLookup,
  type AgentModel,
} from "@/registry/bips/lib/agent"
import { formatAmount, formatUnits, parseUnits } from "@/registry/bips/lib/crypto-format"
import { compareMoney, convertMoney, formatMoney, parseMoney, sumMoney } from "@/registry/bips/lib/payment-format"
import type { ConfirmCardProps } from "@/registry/bips/ui/confirm-card"
import type { Transaction } from "@/registry/bips/ui/transaction-list"

/**
 * A bank that isn't one, for the assistant's demos: five things to ask for, sample accounts, and a script
 * that answers in place of a language model. Nothing is sent anywhere.
 */

export const LOCALE = "en-GB"
export const euros = (amount: string) => formatMoney(amount, "EUR", { locale: LOCALE })

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

interface Bank {
  /** The current account, in euros. */
  balance: string
  eth: string
  usdc: string
  frozen: boolean
}

const START: Bank = { balance: "3791.16", eth: "0.84", usdc: "250", frozen: false }
const ETH_IN_USDC = "3412.55"

const CONTACTS = [
  { name: "Theo Lind", iban: "IE29 … 5678", paidBefore: true },
  { name: "Jo Lindqvist", iban: "SE45 … 0041", paidBefore: false },
]

/** What a card asks, and what yes then does. */
export interface Plan {
  picture: "theo" | "jo" | "swap" | "rent" | "card"
  card: Pick<ConfirmCardProps, "question" | "details" | "warning" | "yesLabel" | "runningLabel">
  /** What the bank is told to do. */
  order: { type: "send" | "swap" | "rent" | "card"; amount: string; to?: string }
}

export interface Receipt {
  /** For the card. */
  outcome: string
  /** For the conversation. */
  text: string
}

type Action = AgentAction<Plan, Receipt>
type Wish = Record<string, unknown>

/** The assistant's conversation, with this bank behind it. */
export function useBank() {
  const [bank, setBank] = React.useState(START)

  const spending: AgentLookup<Transaction[]> = {
    kind: "lookup",
    label: "Looking through your payments",
    doneLabel: "Looked through your payments",
    run: async () => {
      await wait(900)
      const food = groceries()
      const total = euros(sumMoney(food.map((payment) => payment.amount)).replace("-", ""))
      return {
        view: food,
        text: `You spent **${total}** on food in the last 30 days. Most of it was groceries, and it's **€31.20 less** than the month before.`,
      }
    },
  }

  /** An action that does what its plan says, after a moment, as a real bank would. */
  const action = (
    check: Action["check"],
    change: (order: Plan["order"]) => { bank: Bank; receipt: Receipt }
  ): Action => ({
    kind: "action",
    check,
    verify: ({ order }) =>
      order.type === "send" && compareMoney(order.amount, bank.balance) > 0
        ? "There isn't enough in your account any more."
        : undefined,
    run: async ({ order }) => {
      await wait(1300)
      const { bank: next, receipt } = change(order)
      setBank(next)
      return receipt
    },
    describe: (_, receipt) => receipt.text,
  })

  const send = action(
    (input): AgentCheck<Plan> => {
      const { amount, to } = input as Wish
      const contact = CONTACTS.find(({ name }) => name.toLowerCase().startsWith(String(to).toLowerCase()))
      if (!contact) {
        const choices = CONTACTS.map(({ name }) => first(name))
        return { ok: false, problem: "Who is it for? I can send to people in your contacts.", choices }
      }
      const name = first(contact.name)
      const exact = parseMoney(String(amount ?? ""), "EUR", LOCALE)
      if (!exact || compareMoney(exact, "0") <= 0) {
        return { ok: false, problem: `How much should I send to ${name}?`, choices: ["€10", "€20", "€50"] }
      }
      if (compareMoney(exact, bank.balance) > 0) {
        return {
          ok: false,
          problem: `That's more than you have. There is **${euros(bank.balance)}** in your account.`,
          choices: [`Send 20 to ${name}`],
        }
      }
      return {
        ok: true,
        plan: {
          picture: name === "Theo" ? "theo" : "jo",
          order: { type: "send", amount: exact, to: name },
          card: {
            question: `Send ${euros(exact)} to ${contact.name}?`,
            details: [
              { label: "To", value: contact.iban },
              { label: "Arrives", value: "In seconds" },
              { label: "You keep", value: euros(sumMoney([bank.balance, `-${exact}`])) },
            ],
            warning: contact.paidBefore ? undefined : `You haven't paid ${name} before. Check it's really them.`,
            yesLabel: "Yes, send",
            runningLabel: "Sending",
          },
        },
      }
    },
    ({ amount, to }) => {
      const balance = sumMoney([bank.balance, `-${amount}`])
      return {
        bank: { ...bank, balance },
        receipt: { outcome: "Sent just now", text: `${to} has it already. You have **${euros(balance)}** left.` },
      }
    }
  )

  const swap = action(
    (): AgentCheck<Plan> => {
      const amount = formatUnits(parseUnits(bank.eth, 18) / BigInt(2), 18)
      const worth = convertMoney(amount, ETH_IN_USDC, "USD")
      return {
        ok: true,
        plan: {
          picture: "swap",
          order: { type: "swap", amount },
          card: {
            question: `Swap ${formatAmount(amount)} ETH for ${formatAmount(worth)} USDC?`,
            details: [
              { label: "Rate", value: `1 ETH = ${formatAmount(ETH_IN_USDC)} USDC` },
              { label: "Network fee", value: "$0.04" },
              { label: "You keep", value: `${formatAmount(amount)} ETH` },
            ],
            yesLabel: "Yes, swap",
            runningLabel: "Swapping",
          },
        },
      }
    },
    ({ amount }) => {
      const eth = formatUnits(parseUnits(bank.eth, 18) - parseUnits(amount, 18), 18)
      const usdc = sumMoney([bank.usdc, convertMoney(amount, ETH_IN_USDC, "USD")])
      return {
        bank: { ...bank, eth, usdc },
        receipt: { outcome: "Swapped just now", text: `Done. You now have **${formatAmount(usdc)} USDC**.` },
      }
    }
  )

  const rent = action(
    (): AgentCheck<Plan> => ({
      ok: true,
      plan: {
        picture: "rent",
        order: { type: "rent", amount: "1150.00" },
        card: {
          question: `Pay ${euros("1150.00")} to Rosa Vidal every month?`,
          details: [
            { label: "First payment", value: nextFirst() },
            { label: "Then", value: "On the 1st of each month" },
            { label: "Ends", value: "When you stop it" },
          ],
          yesLabel: "Yes, set up",
          runningLabel: "Setting up",
        },
      },
    }),
    () => ({
      bank,
      receipt: {
        outcome: "Set up",
        text: `Your rent goes out on the 1st, starting ${nextFirst()}. I'll tell you the day before if there isn't enough in your account.`,
      },
    })
  )

  const card = action(
    (): AgentCheck<Plan> =>
      bank.frozen
        ? { ok: false, problem: "Your card is frozen already. You can unfreeze it from its page." }
        : {
            ok: true,
            plan: {
              picture: "card",
              order: { type: "card", amount: "0" },
              card: {
                question: "Freeze your card ending in 4444?",
                details: [
                  { label: "New payments", value: "Refused" },
                  { label: "Subscriptions", value: "Paused too" },
                  { label: "Unfreeze", value: "Any time" },
                ],
                yesLabel: "Yes, freeze",
                runningLabel: "Freezing",
              },
            },
          },
    () => ({
      bank: { ...bank, frozen: true },
      receipt: {
        outcome: "Frozen",
        text: "Nobody can pay with it now, you included. If it was stolen, I can order a new one.",
      },
    })
  )

  return useAgent<Plan, Receipt, Transaction[]>({
    model: script,
    tools: { spending, send, swap, rent, card },
  })
}

/** Things to ask for, for the buttons. */
export const IDEAS = [
  { label: "Send 20 to Theo", tool: "send" },
  { label: "What did I spend on food?", tool: "spending" },
  { label: "Swap half my ETH", tool: "swap" },
  { label: "Pay my rent every month", tool: "rent" },
  { label: "Freeze my card", tool: "card" },
] as const

/** Finds what was asked for by its words. A language model does this in a real app. */
const script: AgentModel = async function* (turns, { signal }) {
  const last = turns[turns.length - 1]
  await wait(700)
  if (signal.aborted) return
  if (last.from === "tools") {
    const [result] = last.results
    yield* speak(result.text.startsWith("The person said no") ? "No problem, I left it as it was." : result.text)
    return
  }
  const said = turns.flatMap((turn) => (turn.from === "person" ? [turn.text] : []))
  const text = said[said.length - 1].toLowerCase()
  const call = (name: string, input: Wish = {}): AgentEvent[] => [
    { type: "call", call: { id: `call-${turns.length}`, name, input } },
    { type: "end" },
  ]
  // "€20" or "Theo" answers what was asked just before.
  const asked = said[said.length - 2]?.toLowerCase() ?? ""
  const short = /^(€?[\d.,]+|theo|jo)$/.test(text) && /\b(send|pay|give)\b/.test(asked)
  const request = short ? `${asked} ${text}` : text

  if (/\b(spen[dt]|food|groceries)\b/.test(request)) yield* call("spending")
  else if (/\b(swap|exchange|convert|eth)\b/.test(request)) yield* call("swap")
  else if (/\brent\b/.test(request)) yield* call("rent")
  else if (/\b(freeze|frozen|lost|stolen|block)\b/.test(request)) yield* call("card")
  else if (/\b(send|pay|give)\b/.test(request)) {
    const amount = /\d[\d.,]*/.exec(request)?.[0].replace(/[.,]$/, "")
    yield* call("send", { amount, to: /\b(theo|jo)\b/.exec(request)?.[1] ?? "?" })
  } else {
    yield* speak(
      "I'm a script in a demo, so I only know a few things:\n\n- **Send** money to Theo or Jo\n- **Swap** some ETH\n- Look at what you **spent** on food\n- Pay your **rent** every month\n- **Freeze** your card"
    )
  }
}

/** Gives a sentence out in uneven bursts, as a language model behind a network does. */
async function* speak(text: string): AsyncIterable<AgentEvent> {
  let at = 0
  for (let burst = 0; at < text.length; burst++) {
    const size = [9, 4, 22, 7, 13][burst % 5]
    yield { type: "text", text: text.slice(at, at + size) }
    at += size
    await wait([60, 140, 30, 90][burst % 4])
  }
  yield { type: "end" }
}

const first = (name: string) => name.split(" ")[0]

/** The next 1st of a month, as "1 January". */
function nextFirst() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString(LOCALE, {
    day: "numeric",
    month: "long",
  })
}

function groceries(): Transaction[] {
  const ago = (days: number, hours: number, minutes: number) => {
    const date = new Date()
    date.setDate(date.getDate() - days)
    date.setHours(hours, minutes, 0, 0)
    return date
  }
  const base = { currency: "EUR" }
  return [
    {
      ...base,
      id: "f1",
      title: "Tesco",
      description: "Groceries",
      amount: "-86.12",
      date: ago(2, 18, 4),
      color: "#00539F",
    },
    {
      ...base,
      id: "f2",
      title: "Pret A Manger",
      description: "Eating out",
      amount: "-8.45",
      date: ago(2, 12, 21),
      color: "#8A1538",
    },
    {
      ...base,
      id: "f3",
      title: "Monoprix",
      description: "Groceries",
      amount: "-64.30",
      date: ago(9, 19, 40),
      color: "#E2231A",
    },
  ]
}
