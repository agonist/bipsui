import type { ComponentType } from "react"

import AmountInputError from "./amount-input-error"
import AmountInputMinimal from "./amount-input-minimal"
import ApproveButtonStates from "./approve-button-states"
import CardInputBrands from "./card-input-brands"
import CodeInputBackup from "./code-input-backup"
import HealthFactorLevels from "./health-factor-levels"
import IbanInputCountries from "./iban-input-countries"
import LeverageSliderRange from "./leverage-slider-range"
import MiniChartOptions from "./mini-chart-options"
import NetworkSelectCompact from "./network-select-compact"
import PaymentCardLight from "./payment-card-light"
import RollingNumberLocale from "./rolling-number-locale"
import SlippageSettingsStablecoins from "./slippage-settings-stablecoins"
import TokenBalancesStates from "./token-balances-states"
import TokenSelectEmpty from "./token-select-empty"
import TransactionListStates from "./transaction-list-states"
import TxStatusStates from "./tx-status-states"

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
}
