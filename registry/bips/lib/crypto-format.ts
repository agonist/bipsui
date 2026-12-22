/**
 * Formatting for token amounts that never goes through a float.
 *
 * Amounts travel as decimal strings ("1.5") or base units (1500000000000000000n),
 * so an 18-decimal balance shows exactly what the chain holds. Plain numbers are
 * accepted for convenience, for prices and fiat values where float precision is fine.
 */

export type AmountLike = string | number | bigint

const DECIMAL_PATTERN = /^-?\d+(\.\d+)?$/
const EXPONENT_PATTERN = /^(-?)(\d+)(?:\.(\d+))?e([+-]?\d+)$/i
// Past any token's supply or decimals. It keeps "1e999999999" from becoming a gigabyte of zeros.
const MAX_EXPONENT = 400

/** Converts base units into a decimal string: `formatUnits(1500000000000000000n, 18)` → `"1.5"`. */
export function formatUnits(value: bigint, decimals: number): string {
  const negative = value < BigInt(0)
  const abs = negative ? -value : value
  const base = BigInt(10) ** BigInt(decimals)
  const whole = abs / base
  const fraction = decimals > 0 ? (abs % base).toString().padStart(decimals, "0").replace(/0+$/, "") : ""
  return `${negative ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`
}

/**
 * Converts a decimal string into base units: `parseUnits("1.5", 18)` → `1500000000000000000n`.
 * Digits beyond `decimals` are dropped, never rounded up.
 */
export function parseUnits(value: AmountLike, decimals: number): bigint {
  const normalized = toDecimalString(value)
  const negative = normalized.startsWith("-")
  const [whole, fraction = ""] = normalized.replace("-", "").split(".")
  const units = BigInt(whole + fraction.slice(0, decimals).padEnd(decimals, "0"))
  return negative ? -units : units
}

/**
 * Normalizes any amount into a plain decimal string: ".5" → "0.5", "+2" → "2", and "1.08e-7", which
 * `String()` gives for a small number, → "0.000000108". Throws on text that isn't an amount.
 */
export function toDecimalString(value: AmountLike): string {
  if (typeof value === "bigint") return value.toString()
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "0"
    return value.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 20 })
  }
  const trimmed = value.trim()
  if (trimmed === "" || trimmed === "-") return "0"
  const decimal = trimmed
    .replace(/^\+/, "")
    .replace(/^(-?)\./, "$10.")
    .replace(/\.$/, "")
  if (DECIMAL_PATTERN.test(decimal)) return decimal
  const expanded = expandExponent(decimal)
  if (expanded === undefined) throw new Error(`Not a decimal amount: "${value}"`)
  return expanded
}

/** Like toDecimalString, for text that may be anything: undefined instead of an error. */
export function tryDecimalString(value: AmountLike | null | undefined): string | undefined {
  if (value === undefined || value === null || (typeof value === "number" && !Number.isFinite(value))) return undefined
  try {
    return toDecimalString(value)
  } catch {
    return undefined
  }
}

/** Moves the decimal mark by the exponent, digit by digit: "1.08e-7" → "0.000000108". */
function expandExponent(text: string): string | undefined {
  const match = EXPONENT_PATTERN.exec(text)
  if (!match) return undefined
  const [, sign, whole, fraction = "", power] = match
  const exponent = Number(power)
  if (Math.abs(exponent) > MAX_EXPONENT) return undefined
  const digits = whole + fraction
  const mark = whole.length + exponent
  const wholePart =
    mark <= 0
      ? "0"
      : digits
          .slice(0, mark)
          .padEnd(mark, "0")
          .replace(/^0+(?=\d)/, "")
  const fractionPart = (mark <= 0 ? "0".repeat(-mark) + digits : digits.slice(mark)).replace(/0+$/, "")
  return `${sign}${wholePart}${fractionPart ? `.${fractionPart}` : ""}`
}

/** Compares two amounts exactly. Returns -1, 0 or 1. */
export function compareAmounts(a: AmountLike, b: AmountLike): -1 | 0 | 1 {
  const scale = Math.max(fractionLength(a), fractionLength(b))
  const left = parseUnits(a, scale)
  const right = parseUnits(b, scale)
  return left === right ? 0 : left > right ? 1 : -1
}

/**
 * What Max can spend: the balance less a reserve, exactly, never below zero.
 * `maxSpendable("2.481937402", "0.002", 18)` → `"2.479937402"`.
 */
export function maxSpendable(balance: AmountLike, reserve: AmountLike | undefined, decimals: number): string {
  const units = parseUnits(balance, decimals) - (reserve === undefined ? BigInt(0) : parseUnits(reserve, decimals))
  return units > BigInt(0) ? formatUnits(units, decimals) : "0"
}

/** True when the amount is zero or empty. */
export function isZeroAmount(value: AmountLike): boolean {
  return /^-?0*(\.0*)?$/.test(toDecimalString(value))
}

function fractionLength(value: AmountLike) {
  return toDecimalString(value).split(".")[1]?.length ?? 0
}

export interface FormatAmountOptions {
  /** Most fraction digits to show. Extra digits are cut off, never rounded up. Default 6. */
  maximumFractionDigits?: number
  /** Fewest fraction digits to show, padded with zeros. Default 0. */
  minimumFractionDigits?: number
  /** Shortens large amounts: 1,250,000 → 1.25M. Default false. */
  compact?: boolean
  /** BCP 47 locale for grouping and the decimal mark. Default "en-US". */
  locale?: string
}

/**
 * Formats a token amount for display, cutting off extra digits instead of rounding,
 * so a balance never shows more than the wallet holds. Amounts too small for the
 * digits shown read as "<0.000001" rather than a misleading "0".
 */
export function formatAmount(value: AmountLike, options: FormatAmountOptions = {}): string {
  const { maximumFractionDigits = 6, minimumFractionDigits = 0, compact = false, locale = "en-US" } = options
  const normalized = toDecimalString(value)
  const negative = normalized.startsWith("-")
  const [whole, fraction = ""] = normalized.replace("-", "").split(".")

  if (compact && whole.length > 6) {
    // `roundingMode` is typed only from ES2023, and the React Router and TanStack Start
    // templates stop at ES2022. Declaring it here keeps the file typechecking there too.
    const compactOptions: Intl.NumberFormatOptions & { roundingMode?: "trunc" } = {
      notation: "compact",
      maximumFractionDigits: 2,
      roundingMode: "trunc",
    }
    const formatter = new Intl.NumberFormat(locale, compactOptions)
    return `${negative ? "-" : ""}${formatter.format(Number(whole))}`
  }

  const cut = fraction.slice(0, maximumFractionDigits).replace(/0+$/, "").padEnd(minimumFractionDigits, "0")
  const separators = getSeparators(locale)

  if (BigInt(whole) === BigInt(0) && /^0*$/.test(cut) && /[1-9]/.test(fraction)) {
    const smallest = maximumFractionDigits > 0 ? `0.${"0".repeat(maximumFractionDigits - 1)}1` : "1"
    return `${negative ? ">-" : "<"}${localDigits(smallest, locale).replace(".", separators.decimal)}`
  }

  const groupedWhole = new Intl.NumberFormat(locale, { useGrouping: true }).format(BigInt(whole))
  const isZero = BigInt(whole) === BigInt(0) && /^0*$/.test(cut)
  return `${negative && !isZero ? "-" : ""}${groupedWhole}${cut ? `${separators.decimal}${localDigits(cut, locale)}` : ""}`
}

/** Writes 0-9 in the digits a locale prints: Egyptian Arabic has its own, and one number uses one set. */
function localDigits(text: string, locale: string) {
  const numerals = [...new Intl.NumberFormat(locale, { useGrouping: false }).format(9876543210)].reverse()
  return numerals[0] === "0" ? text : text.replace(/\d/g, (digit) => numerals[Number(digit)])
}

export interface FormatFiatOptions {
  /** ISO 4217 currency code. Default "USD". */
  currency?: string
  /** BCP 47 locale. Default "en-US". */
  locale?: string
  /** Shortens large values: $1.25M. Default false. */
  compact?: boolean
}

/**
 * Formats a fiat value. Values between zero and one cent read as "<$0.01", and one that can't be
 * worked out (`NaN`) as "–".
 */
export function formatFiat(value: number, options: FormatFiatOptions = {}): string {
  const { currency = "USD", locale = "en-US", compact = false } = options
  const formatter = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 2 : undefined,
  })
  if (!Number.isFinite(value)) return UNKNOWN
  const smallest = 10 ** -(formatter.resolvedOptions().maximumFractionDigits ?? 2)
  if (value > 0 && value < smallest) return `<${formatter.format(smallest)}`
  if (value < 0 && value > -smallest) return `>${formatter.format(-smallest)}`
  return formatter.format(value)
}

const UNKNOWN = "–"

/**
 * Formats a price: cents from a dollar up, four significant digits below, so a memecoin
 * reads $0.00001870 rather than <$0.01.
 */
export function formatPrice(value: number, options: Omit<FormatFiatOptions, "compact"> = {}): string {
  const { currency = "USD", locale = "en-US" } = options
  if (!Number.isFinite(value) || value === 0 || Math.abs(value) >= 1) return formatFiat(value, { currency, locale })
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumSignificantDigits: 4,
    maximumSignificantDigits: 4,
  }).format(value)
}

/** Formats a percentage given in percent units: `formatPercent(1.234)` → `"+1.23%"`. */
export function formatPercent(value: number, options: { signed?: boolean; locale?: string } = {}): string {
  const { signed = true, locale = "en-US" } = options
  if (!Number.isFinite(value)) return UNKNOWN
  return new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    signDisplay: signed ? "exceptZero" : "auto",
  }).format(value / 100)
}

/** Shortens a hex address or hash: `0x71C7656E…976F` → `0x71C7…976F`. */
export function shortenAddress(address: string, chars = 4): string {
  const prefix = address.startsWith("0x") ? 2 : 0
  if (address.length <= prefix + chars * 2 + 1) return address
  return `${address.slice(0, prefix + chars)}…${address.slice(-chars)}`
}

export interface SanitizeAmountOptions {
  /**
   * The text was pasted, not typed. Pasted text may be grouped ("1,234.56",
   * "1.234,56", "1 234,56") or carry a currency sign or symbol ("$12", "2.5 ETH"),
   * and extra decimals are cut off instead of refusing the paste.
   */
  pasted?: boolean
}

/**
 * Cleans what a person types into an amount field: keeps digits and one decimal
 * mark (a comma counts as one), drops leading zeros and caps the fraction at
 * `maxDecimals`. Returns the cleaned string, or the previous value when the
 * keystroke would make it invalid. Digits of other keyboards (Arabic, Persian,
 * full-width) become 0-9.
 */
export function sanitizeAmountInput(
  raw: string,
  maxDecimals: number,
  previous = "",
  options: SanitizeAmountOptions = {}
): string {
  const { pasted = false } = options
  let text = latinDigits(raw)
  // A symbol beside the number goes before the spaces do: "50 1INCH" is 50, not 501.
  if (pasted) text = text.trim().replace(/^\S*\p{L}\S*\s+|\s+\S*\p{L}\S*$/gu, "")
  text = text.replace(/\s/g, "")
  if (pasted) text = ungroup(text.replace(/['’]/g, "").replace(/^[^\d.,-]+|[^\d.,]+$/g, ""))
  text = text.replace(/,/g, ".")
  if (text === "") return ""
  if (!/^\d*\.?\d*$/.test(text)) return previous
  const [whole, fraction] = text.split(".")
  const cleanWhole = whole.replace(/^0+(?=\d)/, "") || (fraction !== undefined ? "0" : "")
  if (fraction === undefined) return cleanWhole
  if (fraction.length > maxDecimals || maxDecimals === 0) {
    // A value that already has too many (the token changed under it) is cut by the next edit
    // instead of refusing every key, backspace included.
    const overLong = (previous.split(".")[1]?.length ?? 0) > maxDecimals
    if (!pasted && !overLong) return previous
    const cut = fraction.slice(0, maxDecimals)
    return cut ? `${cleanWhole}.${cut}` : cleanWhole
  }
  return `${cleanWhole}.${fraction}`
}

/**
 * Removes grouping from pasted amounts. Only unambiguous grouping counts: two or more
 * groups, or a group followed by the other mark. A lone "1,234" stays a decimal, so a
 * pasted amount can be read smaller than meant but never 1,000 times larger.
 */
function ungroup(text: string): string {
  if (/^\d{1,3}(,\d{3})+\.\d*$/.test(text) || /^\d{1,3}(,\d{3}){2,}$/.test(text)) return text.replace(/,/g, "")
  if (/^\d{1,3}(\.\d{3})+,\d*$/.test(text) || /^\d{1,3}(\.\d{3}){2,}$/.test(text)) {
    return text.replace(/\./g, "").replace(",", ".")
  }
  return text
}

// Where the digits 0 to 9 of other scripts start: Arabic, Persian, Devanagari, Bengali, Gurmukhi,
// Gujarati, Tamil, Telugu, Kannada, Malayalam, Thai, Lao, Burmese, Khmer, and full-width.
const ZEROS = [
  0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xbe6, 0xc66, 0xce6, 0xd66, 0xe50, 0xed0, 0x1040, 0x17e0, 0xff10,
]

/** Turns the digits and marks other keyboards type into 0-9, "." and ",". */
function latinDigits(text: string) {
  return text
    .replace(/[^\p{ASCII}]/gu, (character) => {
      const code = character.charCodeAt(0)
      const zero = ZEROS.find((start) => code >= start && code < start + 10)
      return zero === undefined ? character : String(code - zero)
    })
    .replace(/[٫．。]/g, ".")
    .replace(/[٬，]/g, ",")
}

function getSeparators(locale: string) {
  const parts = new Intl.NumberFormat(locale).formatToParts(1000.1)
  return {
    group: parts.find((part) => part.type === "group")?.value ?? ",",
    decimal: parts.find((part) => part.type === "decimal")?.value ?? ".",
  }
}
