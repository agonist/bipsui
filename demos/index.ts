import type { ComponentType } from "react"

import AddressInputDemo from "./address-input-demo"
import AgentDemo from "./agent-demo"
import AllocationBarDemo from "./allocation-bar-demo"
import AmountInputDemo from "./amount-input-demo"
import ApproveButtonDemo from "./approve-button-demo"
import CardBrandIconDemo from "./card-brand-icon-demo"
import CardInputDemo from "./card-input-demo"
import CashFlowChartDemo from "./cash-flow-chart-demo"
import ChatActivityDemo from "./chat-activity-demo"
import ChatCompletionsDemo from "./chat-completions-demo"
import ChatInputDemo from "./chat-input-demo"
import ChatMessageDemo from "./chat-message-demo"
import ChatSuggestionsDemo from "./chat-suggestions-demo"
import ChatThreadDemo from "./chat-thread-demo"
import CodeInputDemo from "./code-input-demo"
import ConfirmCardDemo from "./confirm-card-demo"
import CryptoFormatDemo from "./crypto-format-demo"
import CurrencyConverterDemo from "./currency-converter-demo"
import CurrencySelectDemo from "./currency-select-demo"
import FlowDialogDemo from "./flow-dialog-demo"
import GasSelectorDemo from "./gas-selector-demo"
import HealthFactorDemo from "./health-factor-demo"
import HoldButtonDemo from "./hold-button-demo"
import IbanInputDemo from "./iban-input-demo"
import LeverageSliderDemo from "./leverage-slider-demo"
import MiniChartDemo from "./mini-chart-demo"
import MoneyInputDemo from "./money-input-demo"
import NetworkSelectDemo from "./network-select-demo"
import OrderBookDemo from "./order-book-demo"
import PaymentCardDemo from "./payment-card-demo"
import PaymentFormatDemo from "./payment-format-demo"
import PaymentMethodSelectDemo from "./payment-method-select-demo"
import PaymentSummaryDemo from "./payment-summary-demo"
import PositionCardDemo from "./position-card-demo"
import PriceChartDemo from "./price-chart-demo"
import ReceiveCardDemo from "./receive-card-demo"
import RollingNumberDemo from "./rolling-number-demo"
import SegmentedControlDemo from "./segmented-control-demo"
import SlippageSettingsDemo from "./slippage-settings-demo"
import SpendingLimitDemo from "./spending-limit-demo"
import SwapWidgetDemo from "./swap-widget-demo"
import TokenBalancesDemo from "./token-balances-demo"
import TokenIconDemo from "./token-icon-demo"
import TokenSelectDemo from "./token-select-demo"
import TransactionListDemo from "./transaction-list-demo"
import TransferTrackerDemo from "./transfer-tracker-demo"
import TxStatusDemo from "./tx-status-demo"
import VestingScheduleDemo from "./vesting-schedule-demo"
import WalletAddressDemo from "./wallet-address-demo"
import WalletPickerDemo from "./wallet-picker-demo"

/** The live example for each docs page, and the file its Code tab shows. */
export const DEMOS: Record<string, { component: ComponentType; file: string }> = {
  "chat-thread": { component: ChatThreadDemo, file: "demos/chat-thread-demo.tsx" },
  "chat-message": { component: ChatMessageDemo, file: "demos/chat-message-demo.tsx" },
  "chat-completions": { component: ChatCompletionsDemo, file: "demos/chat-completions-demo.tsx" },
  "chat-input": { component: ChatInputDemo, file: "demos/chat-input-demo.tsx" },
  "chat-suggestions": { component: ChatSuggestionsDemo, file: "demos/chat-suggestions-demo.tsx" },
  "chat-activity": { component: ChatActivityDemo, file: "demos/chat-activity-demo.tsx" },
  "confirm-card": { component: ConfirmCardDemo, file: "demos/confirm-card-demo.tsx" },
  agent: { component: AgentDemo, file: "demos/agent-demo.tsx" },
  "swap-widget": { component: SwapWidgetDemo, file: "demos/swap-widget-demo.tsx" },
  "rolling-number": { component: RollingNumberDemo, file: "demos/rolling-number-demo.tsx" },
  "token-select": { component: TokenSelectDemo, file: "demos/token-select-demo.tsx" },
  "token-balances": { component: TokenBalancesDemo, file: "demos/token-balances-demo.tsx" },
  "network-select": { component: NetworkSelectDemo, file: "demos/network-select-demo.tsx" },
  "amount-input": { component: AmountInputDemo, file: "demos/amount-input-demo.tsx" },
  "approve-button": { component: ApproveButtonDemo, file: "demos/approve-button-demo.tsx" },
  "gas-selector": { component: GasSelectorDemo, file: "demos/gas-selector-demo.tsx" },
  "slippage-settings": { component: SlippageSettingsDemo, file: "demos/slippage-settings-demo.tsx" },
  "tx-status": { component: TxStatusDemo, file: "demos/tx-status-demo.tsx" },
  "wallet-address": { component: WalletAddressDemo, file: "demos/wallet-address-demo.tsx" },
  "mini-chart": { component: MiniChartDemo, file: "demos/mini-chart-demo.tsx" },
  "health-factor": { component: HealthFactorDemo, file: "demos/health-factor-demo.tsx" },
  "leverage-slider": { component: LeverageSliderDemo, file: "demos/leverage-slider-demo.tsx" },
  "token-icon": { component: TokenIconDemo, file: "demos/token-icon-demo.tsx" },
  "card-input": { component: CardInputDemo, file: "demos/card-input-demo.tsx" },
  "payment-card": { component: PaymentCardDemo, file: "demos/payment-card-demo.tsx" },
  "transaction-list": { component: TransactionListDemo, file: "demos/transaction-list-demo.tsx" },
  "iban-input": { component: IbanInputDemo, file: "demos/iban-input-demo.tsx" },
  "code-input": { component: CodeInputDemo, file: "demos/code-input-demo.tsx" },
  "card-brand-icon": { component: CardBrandIconDemo, file: "demos/card-brand-icon-demo.tsx" },
  "crypto-format": { component: CryptoFormatDemo, file: "demos/crypto-format-demo.tsx" },
  "payment-format": { component: PaymentFormatDemo, file: "demos/payment-format-demo.tsx" },
  "receive-card": { component: ReceiveCardDemo, file: "demos/receive-card-demo.tsx" },
  "allocation-bar": { component: AllocationBarDemo, file: "demos/allocation-bar-demo.tsx" },
  "order-book": { component: OrderBookDemo, file: "demos/order-book-demo.tsx" },
  "vesting-schedule": { component: VestingScheduleDemo, file: "demos/vesting-schedule-demo.tsx" },
  "spending-limit": { component: SpendingLimitDemo, file: "demos/spending-limit-demo.tsx" },
  "address-input": { component: AddressInputDemo, file: "demos/address-input-demo.tsx" },
  "currency-converter": { component: CurrencyConverterDemo, file: "demos/currency-converter-demo.tsx" },
  "currency-select": { component: CurrencySelectDemo, file: "demos/currency-select-demo.tsx" },
  "money-input": { component: MoneyInputDemo, file: "demos/money-input-demo.tsx" },
  "payment-method-select": { component: PaymentMethodSelectDemo, file: "demos/payment-method-select-demo.tsx" },
  "price-chart": { component: PriceChartDemo, file: "demos/price-chart-demo.tsx" },
  "position-card": { component: PositionCardDemo, file: "demos/position-card-demo.tsx" },
  "wallet-picker": { component: WalletPickerDemo, file: "demos/wallet-picker-demo.tsx" },
  "cash-flow-chart": { component: CashFlowChartDemo, file: "demos/cash-flow-chart-demo.tsx" },
  "payment-summary": { component: PaymentSummaryDemo, file: "demos/payment-summary-demo.tsx" },
  "transfer-tracker": { component: TransferTrackerDemo, file: "demos/transfer-tracker-demo.tsx" },
  "segmented-control": { component: SegmentedControlDemo, file: "demos/segmented-control-demo.tsx" },
  "flow-dialog": { component: FlowDialogDemo, file: "demos/flow-dialog-demo.tsx" },
  "hold-button": { component: HoldButtonDemo, file: "demos/hold-button-demo.tsx" },
}
