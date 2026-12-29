import type { ComponentType } from "react"

import AddressInputStates from "./address-input-states"
import AllocationBarSavings from "./allocation-bar-savings"
import AllocationBarStates from "./allocation-bar-states"
import AmountInputError from "./amount-input-error"
import AmountInputMinimal from "./amount-input-minimal"
import ApproveButtonStates from "./approve-button-states"
import CardInputBrands from "./card-input-brands"
import CashFlowChartStates from "./cash-flow-chart-states"
import CashFlowChartYear from "./cash-flow-chart-year"
import ChatActivityFailed from "./chat-activity-failed"
import ChatInputStates from "./chat-input-states"
import ChatMessageContent from "./chat-message-content"
import ChatSuggestionsAnswers from "./chat-suggestions-answers"
import ChatThreadHistory from "./chat-thread-history"
import CodeInputBackup from "./code-input-backup"
import ConfirmCardKinds from "./confirm-card-kinds"
import ConfirmCardStates from "./confirm-card-states"
import CurrencyConverterSimple from "./currency-converter-simple"
import CurrencySelectShort from "./currency-select-short"
import FlowDialogSingle from "./flow-dialog-single"
import HealthFactorLevels from "./health-factor-levels"
import HoldButtonDanger from "./hold-button-danger"
import IbanInputCountries from "./iban-input-countries"
import LeverageSliderRange from "./leverage-slider-range"
import MiniChartOptions from "./mini-chart-options"
import MoneyInputLocales from "./money-input-locales"
import NetworkSelectCompact from "./network-select-compact"
import OrderBookMemecoin from "./order-book-memecoin"
import OrderBookStates from "./order-book-states"
import PaymentCardLight from "./payment-card-light"
import PaymentCardLogo from "./payment-card-logo"
import PaymentMethodSelectForm from "./payment-method-select-form"
import PaymentSummaryTransfer from "./payment-summary-transfer"
import PositionCardStates from "./position-card-states"
import PriceChartBaseline from "./price-chart-baseline"
import PriceChartStates from "./price-chart-states"
import ReceiveCardBare from "./receive-card-bare"
import ReceiveCardRequest from "./receive-card-request"
import RollingNumberLocale from "./rolling-number-locale"
import SegmentedControlOptions from "./segmented-control-options"
import SlippageSettingsStablecoins from "./slippage-settings-stablecoins"
import SpendingLimitStates from "./spending-limit-states"
import SpendingLimitWeekly from "./spending-limit-weekly"
import SwapWidgetSlots from "./swap-widget-slots"
import SwapWidgetStates from "./swap-widget-states"
import TokenBalancesStates from "./token-balances-states"
import TokenSelectEmpty from "./token-select-empty"
import TransactionListStates from "./transaction-list-states"
import TransferTrackerStates from "./transfer-tracker-states"
import TxStatusStates from "./tx-status-states"
import VestingScheduleLinear from "./vesting-schedule-linear"
import VestingScheduleStates from "./vesting-schedule-states"
import WalletPickerStates from "./wallet-picker-states"

export interface Example {
  /** Anchor on the page, unique within it. */
  id: string
  title: string
  description: string
  component: ComponentType
  file: string
}

/** More examples for a docs page, shown under Usage: the states and options the main demo doesn't show. */
export const EXAMPLES: Record<string, Example[]> = {
  "chat-thread": [
    {
      id: "history",
      title: "A conversation from before",
      description: "Opened later, it is at its end and nothing comes in: only what is added from then on does.",
      component: ChatThreadHistory,
      file: "demos/examples/chat-thread-history.tsx",
    },
  ],
  "chat-message": [
    {
      id: "content",
      title: "More than text",
      description: "Anything can be an answer. Here a Cash Flow Chart, then a sentence about it.",
      component: ChatMessageContent,
      file: "demos/examples/chat-message-content.tsx",
    },
  ],
  "chat-input": [
    {
      id: "states",
      title: "States",
      description: "Empty, an answer on its way, held while a payment goes through, and several lines.",
      component: ChatInputStates,
      file: "demos/examples/chat-input-states.tsx",
    },
  ],
  "chat-suggestions": [
    {
      id: "answers",
      title: "Answers to a question",
      description: "With a mark in front of each, for people, accounts or tokens to pick from.",
      component: ChatSuggestionsAnswers,
      file: "demos/examples/chat-suggestions-answers.tsx",
    },
  ],
  "chat-activity": [
    {
      id: "failed",
      title: "When it fails",
      description: "A line for what couldn't be done, and one with a way to try again.",
      component: ChatActivityFailed,
      file: "demos/examples/chat-activity-failed.tsx",
    },
  ],
  "confirm-card": [
    {
      id: "kinds",
      title: "Other things to ask",
      description: "A swap, a first payment to someone, and something that can't be undone.",
      component: ConfirmCardKinds,
      file: "demos/examples/confirm-card-kinds.tsx",
    },
    {
      id: "states",
      title: "States",
      description: "On its way, done with a receipt, refused, uncertain, and left unanswered.",
      component: ConfirmCardStates,
      file: "demos/examples/confirm-card-states.tsx",
    },
  ],
  "swap-widget": [
    {
      id: "states",
      title: "States",
      description: "A price that costs too much, more than the wallet holds, and no price at all.",
      component: SwapWidgetStates,
      file: "demos/examples/swap-widget-states.tsx",
    },
    {
      id: "slots",
      title: "Your own settings and button",
      description: "A button that opens SlippageSettings in the corner, and Connect wallet until there is one.",
      component: SwapWidgetSlots,
      file: "demos/examples/swap-widget-slots.tsx",
    },
  ],
  "address-input": [
    {
      id: "states",
      title: "Your own address, and one you refuse",
      description: "It says when the address is the sender's own. A problem your app finds takes the message's place.",
      component: AddressInputStates,
      file: "demos/examples/address-input-states.tsx",
    },
  ],
  "money-input": [
    {
      id: "locales",
      title: "Other countries",
      description:
        "Grouping, the decimal mark and the side of the symbol follow the locale; the decimals follow the currency.",
      component: MoneyInputLocales,
      file: "demos/examples/money-input-locales.tsx",
    },
  ],
  "currency-select": [
    {
      id: "short",
      title: "A short list",
      description:
        "Up to seven currencies there is no search box, and without icons the symbols stand in. Press a letter to jump.",
      component: CurrencySelectShort,
      file: "demos/examples/currency-select-short.tsx",
    },
  ],
  "currency-converter": [
    {
      id: "simple",
      title: "Only a rate",
      description:
        "Without a fee, an expiry or onContinue it is a plain calculator. When there is no rate, it offers to try again.",
      component: CurrencyConverterSimple,
      file: "demos/examples/currency-converter-simple.tsx",
    },
  ],
  "flow-dialog": [
    {
      id: "single",
      title: "One view",
      description: "Without steps it is as tall as what is in it: the details of a payment, opened from its row.",
      component: FlowDialogSingle,
      file: "demos/examples/flow-dialog-single.tsx",
    },
  ],
  "payment-method-select": [
    {
      id: "form",
      title: "In a form",
      description: "With a name, the picked id is submitted like any radio button, and required asks for one.",
      component: PaymentMethodSelectForm,
      file: "demos/examples/payment-method-select-form.tsx",
    },
  ],
  "tx-status": [
    {
      id: "states",
      title: "Every state",
      description: "Waiting on confirmations, confirmed, and failed with the reason.",
      component: TxStatusStates,
      file: "demos/examples/tx-status-states.tsx",
    },
  ],
  "health-factor": [
    {
      id: "levels",
      title: "From no debt to liquidation",
      description: "The bar, the colour and the sentence follow the risk. With nothing borrowed it reads ∞.",
      component: HealthFactorLevels,
      file: "demos/examples/health-factor-levels.tsx",
    },
  ],
  "amount-input": [
    {
      id: "minimal",
      title: "No price, no balance",
      description: "Only a symbol and decimals: the field drops the USD value and the Max button.",
      component: AmountInputMinimal,
      file: "demos/examples/amount-input-minimal.tsx",
    },
    {
      id: "error",
      title: "Your own limit",
      description: "A balance that isn't the wallet's, with its own label, and a problem your app found.",
      component: AmountInputError,
      file: "demos/examples/amount-input-error.tsx",
    },
  ],
  "code-input": [
    {
      id: "backup-code",
      title: "Letters and digits",
      description: "An 8-character backup code in two groups. Lowercase is turned into capitals as it is typed.",
      component: CodeInputBackup,
      file: "demos/examples/code-input-backup.tsx",
    },
  ],
  "card-input": [
    {
      id: "brands",
      title: "Only some networks",
      description: "With brands set, any other card is refused before it is sent.",
      component: CardInputBrands,
      file: "demos/examples/card-input-brands.tsx",
    },
  ],
  "mini-chart": [
    {
      id: "options",
      title: "Options",
      description: "The area under the line, a dot on the latest value, and a dashed baseline to compare with.",
      component: MiniChartOptions,
      file: "demos/examples/mini-chart-options.tsx",
    },
  ],
  "rolling-number": [
    {
      id: "locale",
      title: "Other number formats",
      description:
        "Any format function works. Pass the decimal mark it uses, so the digits after it roll as they should.",
      component: RollingNumberLocale,
      file: "demos/examples/rolling-number-locale.tsx",
    },
  ],
  "token-balances": [
    {
      id: "states",
      title: "Loading and empty",
      description: "Placeholder rows hold the layout while balances load; an empty wallet says so.",
      component: TokenBalancesStates,
      file: "demos/examples/token-balances-states.tsx",
    },
  ],
  "transaction-list": [
    {
      id: "states",
      title: "Loading and empty",
      description: "Placeholder rows while the first page loads, and your own message when there is nothing yet.",
      component: TransactionListStates,
      file: "demos/examples/transaction-list-states.tsx",
    },
  ],
  "payment-card": [
    {
      id: "light",
      title: "A light card",
      description: "Dark text on a light colour, and no reveal button when only the last four digits are known.",
      component: PaymentCardLight,
      file: "demos/examples/payment-card-light.tsx",
    },
    {
      id: "logo",
      title: "Your own logo",
      description: "For a card without a network, such as a store card or one for a demo.",
      component: PaymentCardLogo,
      file: "demos/examples/payment-card-logo.tsx",
    },
  ],
  "network-select": [
    {
      id: "compact",
      title: "Compact",
      description: "Only the network's icon in the trigger, for a crowded header.",
      component: NetworkSelectCompact,
      file: "demos/examples/network-select-compact.tsx",
    },
  ],
  "approve-button": [
    {
      id: "states",
      title: "Approved already, or not ready",
      description: "When the allowance covers the amount there is one step. Disabled, it says what is missing.",
      component: ApproveButtonStates,
      file: "demos/examples/approve-button-states.tsx",
    },
  ],
  "iban-input": [
    {
      id: "countries",
      title: "Only some countries",
      description: "A valid IBAN from a country you don't pay is refused by name.",
      component: IbanInputCountries,
      file: "demos/examples/iban-input-countries.tsx",
    },
  ],
  "slippage-settings": [
    {
      id: "stablecoins",
      title: "Stablecoin presets",
      description: "Your own quick picks and a lower ceiling. Without autoValue there is no Auto.",
      component: SlippageSettingsStablecoins,
      file: "demos/examples/slippage-settings-stablecoins.tsx",
    },
  ],
  "leverage-slider": [
    {
      id: "range",
      title: "A smaller range",
      description: "Up to 10× in half steps, with your own marks under the track.",
      component: LeverageSliderRange,
      file: "demos/examples/leverage-slider-range.tsx",
    },
  ],
  "token-select": [
    {
      id: "empty",
      title: "Nothing picked yet",
      description: "A placeholder in the trigger, and your own quick picks at the top of the list.",
      component: TokenSelectEmpty,
      file: "demos/examples/token-select-empty.tsx",
    },
  ],
  "receive-card": [
    {
      id: "bare",
      title: "Just the address",
      description: "No network, name or logo: a plain code with lighter error correction, so it stays small.",
      component: ReceiveCardBare,
      file: "demos/examples/receive-card-bare.tsx",
    },
    {
      id: "request",
      title: "A payment request",
      description:
        "The code holds an EIP-681 link for an amount of USDC on Base; the address shown and copied stays the same.",
      component: ReceiveCardRequest,
      file: "demos/examples/receive-card-request.tsx",
    },
  ],
  "allocation-bar": [
    {
      id: "states",
      title: "Many holdings, one, or none",
      description:
        "Twelve airdrops fold into Other, a single holding fills the bar, and an empty wallet shows a quiet track.",
      component: AllocationBarStates,
      file: "demos/examples/allocation-bar-states.tsx",
    },
    {
      id: "savings",
      title: "No total, euros, your own colours",
      description: "showTotal off, a format for euros, and a colour passed in for each holding.",
      component: AllocationBarSavings,
      file: "demos/examples/allocation-bar-savings.tsx",
    },
  ],
  "order-book": [
    {
      id: "states",
      title: "A thin book, and loading",
      description:
        "Three asks keep the book's height with empty rows above them, and placeholder rows hold it while loading. Without onPriceClick the rows are plain text.",
      component: OrderBookStates,
      file: "demos/examples/order-book-states.tsx",
    },
    {
      id: "memecoin",
      title: "Tiny prices, huge sizes",
      description:
        "PEPE at eight decimals with a controlled step; sizes in the billions shorten to 1.28B and stay exact underneath.",
      component: OrderBookMemecoin,
      file: "demos/examples/order-book-memecoin.tsx",
    },
  ],
  "vesting-schedule": [
    {
      id: "linear",
      title: "Unlocking every second",
      description:
        "A linear grant with no cliff: the claimable amount ticks up live, and Claim takes what has vested so far.",
      component: VestingScheduleLinear,
      file: "demos/examples/vesting-schedule-linear.tsx",
    },
    {
      id: "states",
      title: "Before the cliff, and fully vested",
      description:
        "Time passes before the cliff but nothing unlocks yet; then a quarterly grant, fully vested, with two quarters still to claim.",
      component: VestingScheduleStates,
      file: "demos/examples/vesting-schedule-states.tsx",
    },
  ],
  "spending-limit": [
    {
      id: "states",
      title: "Reached and over",
      description:
        "Exactly at the limit, past it, and taken past it by a pending hotel hold. Over the limit the bar is full, not overflowing.",
      component: SpendingLimitStates,
      file: "demos/examples/spending-limit-states.tsx",
    },
    {
      id: "weekly",
      title: "A weekly budget in yen, with Edit",
      description: "No decimals, warnAt at 0.9, a reset every Monday, and an Edit button that picks a new budget.",
      component: SpendingLimitWeekly,
      file: "demos/examples/spending-limit-weekly.tsx",
    },
  ],
  "price-chart": [
    {
      id: "states",
      title: "Loading, refreshing, empty",
      description:
        "A placeholder holds the height on the first load. Later loads keep the old line, faded, until the new prices are in.",
      component: PriceChartStates,
      file: "demos/examples/price-chart-states.tsx",
    },
    {
      id: "baseline",
      title: "Against yesterday's close, in euros",
      description:
        "A baseline sets what the change is measured from. onScrub hands over the point being read, here to value twelve shares.",
      component: PriceChartBaseline,
      file: "demos/examples/price-chart-baseline.tsx",
    },
  ],
  "position-card": [
    {
      id: "states",
      title: "A short near liquidation, and no leverage",
      description:
        "A short loses as the price rises, and its bar turns red as liquidation gets close. Without a liquidation price there is no bar; without onClose, no button.",
      component: PositionCardStates,
      file: "demos/examples/position-card-states.tsx",
    },
  ],
  "wallet-picker": [
    {
      id: "states",
      title: "When it doesn't work",
      description:
        "A request already waiting in the wallet, and one that never answers. Each says so on its own row, ready to try again.",
      component: WalletPickerStates,
      file: "demos/examples/wallet-picker-states.tsx",
    },
  ],
  "cash-flow-chart": [
    {
      id: "year",
      title: "A year in yen",
      description:
        "Twelve months, controlled from outside, with a month nothing came in. Where a column is too narrow for a month's name, its short form stands in.",
      component: CashFlowChartYear,
      file: "demos/examples/cash-flow-chart-year.tsx",
    },
    {
      id: "states",
      title: "Loading, a new account, empty",
      description: "The bars grow from the line only when they replace the placeholder.",
      component: CashFlowChartStates,
      file: "demos/examples/cash-flow-chart-states.tsx",
    },
  ],
  "payment-summary": [
    {
      id: "transfer",
      title: "A transfer in yen",
      description: "A fee and a discount that cancel out, in a currency without cents.",
      component: PaymentSummaryTransfer,
      file: "demos/examples/payment-summary-transfer.tsx",
    },
  ],
  "transfer-tracker": [
    {
      id: "states",
      title: "Stopped, and arrived",
      description:
        "A transfer that can't go on says why and what happens to the money. One that arrived is all checks.",
      component: TransferTrackerStates,
      file: "demos/examples/transfer-tracker-states.tsx",
    },
  ],
  "hold-button": [
    {
      id: "danger",
      title: "Something that can't be undone",
      description: "The danger tone with a longer hold, and a button that can't be used yet.",
      component: HoldButtonDanger,
      file: "demos/examples/hold-button-danger.tsx",
    },
  ],
  "segmented-control": [
    {
      id: "options",
      title: "Five in a row, one that's off, and right to left",
      description:
        "Five short labels fit at the small size. An option that can't be picked stays in view, and is skipped by the arrow keys.",
      component: SegmentedControlOptions,
      file: "demos/examples/segmented-control-options.tsx",
    },
  ],
}
