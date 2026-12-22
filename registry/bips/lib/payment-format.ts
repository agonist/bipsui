/**
 * Formatting and checks for everyday payments: money in any currency, card numbers,
 * expiry dates and IBANs.
 *
 * Money travels as decimal strings ("-42.50") and never goes through a float, so a
 * day's total adds up to the cent. Card and IBAN helpers work on the characters
 * people type, and `reformatInput` keeps the caret in place while a field regroups them.
 */

const DECIMAL_PATTERN = /^-?\d+(\.\d+)?$/

/** Normalizes a decimal string or number: "-.5" → "-0.5", "+42.50" → "42.50". Throws on anything else. */
function toDecimal(value: string | number): string {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "0"
    return value.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 20 })
  }
  const text = value
    .trim()
    .replace(/^\+/, "")
    .replace(/^(-?)\./, "$10.")
    .replace(/\.$/, "")
  if (text === "" || text === "-") return "0"
  if (!DECIMAL_PATTERN.test(text)) throw new Error(`Not a decimal amount: "${value}"`)
  return text
}

function toUnits(decimal: string, scale: number): bigint {
  const negative = decimal.startsWith("-")
  const [whole, fraction = ""] = decimal.replace("-", "").split(".")
  const units = BigInt(whole + fraction.slice(0, scale).padEnd(scale, "0"))
  return negative ? -units : units
}

function fromUnits(units: bigint, scale: number): string {
  const negative = units < BigInt(0)
  const digits = (negative ? -units : units).toString().padStart(scale + 1, "0")
  const whole = digits.slice(0, digits.length - scale)
  const fraction = scale > 0 ? digits.slice(-scale) : ""
  return `${negative ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`
}

// Where the digits 0 to 9 of other scripts start: Arabic, Persian, Devanagari, Bengali, Gurmukhi,
// Gujarati, Tamil, Telugu, Kannada, Malayalam, Thai, Lao, Burmese, Khmer, and full-width.
const ZEROS = [
  0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xbe6, 0xc66, 0xce6, 0xd66, 0xe50, 0xed0, 0x1040, 0x17e0, 0xff10,
]

/** Turns the digits other keyboards type into 0-9: "٤٢" and "４２" → "42". Everything else stays. */
export function toLatinDigits(text: string): string {
  return text.replace(/[^\p{ASCII}]/gu, (character) => {
    const code = character.charCodeAt(0)
    const zero = ZEROS.find((start) => code >= start && code < start + 10)
    return zero === undefined ? character : String(code - zero)
  })
}

// ─── Money ──────────────────────────────────────────────────────────────────

// Building an Intl formatter costs far more than using one, and a statement formats hundreds of rows.
const formatters = new Map<string, Intl.NumberFormat>()

function numberFormat(locale: string, options: Intl.NumberFormatOptions) {
  const key = `${locale}|${JSON.stringify(options)}`
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options)
    formatters.set(key, formatter)
  }
  return formatter
}

// The currencies whose minor unit isn't a hundredth, from ISO 4217. A table, since browsers disagree:
// Chrome gives forints no decimals and Safari two, which would make the same amount 100 times apart.
const CURRENCY_DIGITS: Record<string, number> = {
  ...every("BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX UYI VND VUV XAF XOF XPF", 0),
  ...every("BHD IQD JOD KWD LYD OMR TND", 3),
  ...every("CLF UYW", 4),
}

function every(currencies: string, digits: number) {
  return Object.fromEntries(currencies.split(" ").map((currency) => [currency, digits]))
}

/** Digits after the decimal mark for a currency, by ISO 4217: 2 for USD, 0 for JPY, 3 for BHD. */
export function currencyDigits(currency: string): number {
  return CURRENCY_DIGITS[currency.toUpperCase()] ?? 2
}

/** Turns minor units into a decimal string: `fromMinorUnits(4250, "USD")` → `"42.50"`. */
export function fromMinorUnits(minor: number | bigint | string, currency: string): string {
  const units = typeof minor === "bigint" ? minor : BigInt(typeof minor === "number" ? Math.trunc(minor) : minor)
  return fromUnits(units, currencyDigits(currency))
}

/**
 * Turns a decimal amount into minor units at the currency's precision: `toMinorUnits("42.5", "EUR")`
 * → `4250n`. Digits beyond that precision are cut, as formatMoney cuts them, so what is shown adds up.
 */
export function toMinorUnits(value: string | number, currency: string): bigint {
  return toUnits(toDecimal(value), currencyDigits(currency))
}

/** Adds decimal amounts exactly: `sumMoney(["0.10", "0.20"])` → `"0.30"`, not 0.30000000000000004. */
export function sumMoney(values: (string | number)[]): string {
  const decimals = values.map(toDecimal)
  const scale = Math.max(0, ...decimals.map((decimal) => decimal.split(".")[1]?.length ?? 0))
  let total = BigInt(0)
  for (const decimal of decimals) total += toUnits(decimal, scale)
  return fromUnits(total, scale)
}

export interface FormatMoneyOptions {
  /** BCP 47 locale for the symbol, grouping and decimal mark. Default "en-US". */
  locale?: string
  /** "auto" marks only money out (-$42.50), "always" marks money in too (+$42.50). Zero never gets a sign. Default "auto". */
  sign?: "auto" | "always" | "never"
}

/**
 * Formats money exactly, in the currency's own precision: `formatMoney("-1234.5", "USD")`
 * → "-$1,234.50", `formatMoney("1280", "JPY")` → "¥1,280". Digits beyond the currency's
 * precision are cut, never rounded.
 */
export function formatMoney(value: string | number, currency: string, options: FormatMoneyOptions = {}): string {
  const { locale = "en-US", sign = "auto" } = options
  const digits = currencyDigits(currency)
  const decimal = toDecimal(value)
  const negative = decimal.startsWith("-")
  const [whole, fraction = ""] = decimal.replace("-", "").split(".")
  const cents = fraction.slice(0, digits).padEnd(digits, "0")
  const zero = /^0+$/.test(whole) && /^0*$/.test(cents)

  const formatter = numberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
    signDisplay: zero || sign === "never" ? "never" : sign === "always" ? "always" : "auto",
  })
  // The whole part goes through Intl as a bigint, so it keeps every digit. Minus zero
  // doesn't exist as a bigint: format -1 for the sign and put the 0 back.
  const wholeUnits = BigInt(whole)
  const minusZero = negative && !zero && wholeUnits === BigInt(0)
  const parts = formatter.formatToParts(negative && !zero ? (minusZero ? BigInt(-1) : -wholeUnits) : wholeUnits)
  if (minusZero) {
    const integer = parts.find((part) => part.type === "integer")
    if (integer) integer.value = "0"
  }
  if (digits === 0) return parts.map((part) => part.value).join("")

  let lastInteger = -1
  parts.forEach((part, index) => {
    if (part.type === "integer") lastInteger = index
  })
  const mark = decimalMark(locale, currency)
  const localCents = localDigits(cents, locale)
  return parts.map((part, index) => (index === lastInteger ? `${part.value}${mark}${localCents}` : part.value)).join("")
}

/** Writes 0-9 in the digits a locale prints: Egyptian Arabic has its own, and one amount uses one set. */
function localDigits(text: string, locale: string) {
  const numerals = [...numberFormat(locale, { useGrouping: false }).format(9876543210)].reverse()
  return numerals[0] === "0" ? text : text.replace(/\d/g, (digit) => numerals[Number(digit)])
}

function decimalMark(locale: string, currency: string) {
  const parts = numberFormat(locale, { style: "currency", currency }).formatToParts(1.5)
  return parts.find((part) => part.type === "decimal")?.value ?? "."
}

// ─── Editing formatted fields ───────────────────────────────────────────────

export interface ReformatResult {
  /** What the field shows. */
  value: string
  /** The cleaned characters: digits for a card number, letters and digits for an IBAN. */
  clean: string
  /** Where the caret goes in `value`. */
  caret: number
}

/**
 * Regroups a field's text after an edit and works out where the caret goes, so it stays
 * after the same character instead of jumping to the end. Deleting a space deletes the
 * character beside it, as people expect: the space itself would only come back.
 *
 * `clean` keeps the characters that count ("4242 42" → "424242"); `format` lays them
 * out ("424242" → "4242 42"). Both run on whole strings and single characters.
 */
export function reformatInput(
  edit: { previous: string; next: string; caret: number; deletion?: "backward" | "forward" },
  clean: (text: string) => string,
  format: (clean: string) => string
): ReformatResult {
  const { previous, next, caret, deletion } = edit
  const cleanPrevious = clean(previous)
  let cleanNext = clean(next)
  let before = clean(next.slice(0, caret)).length

  if (deletion && cleanNext === cleanPrevious && next.length < previous.length) {
    if (deletion === "backward" && before > 0) {
      cleanNext = cleanPrevious.slice(0, before - 1) + cleanPrevious.slice(before)
      before -= 1
    } else if (deletion === "forward") {
      cleanNext = cleanPrevious.slice(0, before) + cleanPrevious.slice(before + 1)
    }
  }

  const value = format(cleanNext)
  // A format that pads ("4" → "04 / ") adds characters ahead of the caret.
  before += Math.max(0, clean(value).length - cleanNext.length)

  let position = before === 0 ? 0 : value.length
  if (before > 0) {
    let seen = 0
    for (let index = 0; index < value.length; index++) {
      if (clean(value[index]) === "") continue
      seen++
      if (seen === before) {
        position = index + 1
        break
      }
    }
  }
  // Separators the format adds at the end ("12 / ") go before the caret, not after it.
  if (value.slice(position).length > 0 && clean(value.slice(position)) === "") position = value.length
  return { value, clean: clean(value), caret: position }
}

// ─── Cards ──────────────────────────────────────────────────────────────────

export type CardBrand = "visa" | "mastercard" | "amex" | "discover" | "diners" | "jcb" | "unionpay" | "maestro"

export interface CardBrandInfo {
  brand: CardBrand
  /** The name people know it by. */
  name: string
  /** How long a number of this brand can be. */
  lengths: number[]
  /** Where a 16-digit-style number breaks into groups, in digits from the start. */
  gaps: number[]
  /** Digits in the security code. */
  cvcLength: number
}

type Prefix = number | [number, number]

const CARD_BRANDS: (CardBrandInfo & { prefixes: Prefix[] })[] = [
  { brand: "visa", name: "Visa", prefixes: [4], lengths: [16, 19], gaps: [4, 8, 12, 16], cvcLength: 3 },
  {
    brand: "mastercard",
    name: "Mastercard",
    prefixes: [
      [51, 55],
      [2221, 2720],
    ],
    lengths: [16],
    gaps: [4, 8, 12, 16],
    cvcLength: 3,
  },
  { brand: "amex", name: "American Express", prefixes: [34, 37], lengths: [15], gaps: [4, 10], cvcLength: 4 },
  {
    brand: "diners",
    name: "Diners Club",
    prefixes: [[300, 305], 36, 38, 39],
    lengths: [14, 16, 19],
    gaps: [4, 10],
    cvcLength: 3,
  },
  {
    brand: "discover",
    name: "Discover",
    prefixes: [6011, [644, 649], 65],
    lengths: [16, 19],
    gaps: [4, 8, 12, 16],
    cvcLength: 3,
  },
  {
    brand: "jcb",
    name: "JCB",
    prefixes: [[3528, 3589]],
    lengths: [16, 17, 18, 19],
    gaps: [4, 8, 12, 16],
    cvcLength: 3,
  },
  {
    brand: "unionpay",
    name: "UnionPay",
    prefixes: [62, 81],
    lengths: [16, 17, 18, 19],
    gaps: [4, 8, 12, 16],
    cvcLength: 3,
  },
  {
    brand: "maestro",
    name: "Maestro",
    prefixes: [[5000, 5059], [56, 58], 6304, 6390, 67],
    lengths: [12, 13, 14, 15, 16, 17, 18, 19],
    gaps: [4, 8, 12, 16],
    cvcLength: 3,
  },
]

// What a card number can be while its brand is unknown.
const ANY_LENGTH = [12, 13, 14, 15, 16, 17, 18, 19]
const IN_FOURS = [4, 8, 12, 16]

/**
 * Lengths, grouping and code size for a brand. A brand this file doesn't know ("unknown" from a
 * payment processor, say) gets the name "Card" and the usual layout.
 */
export function cardBrandInfo(brand: CardBrand): CardBrandInfo {
  const entry = CARD_BRANDS.find((candidate) => candidate.brand === brand)
  if (!entry) return { brand, name: "Card", lengths: ANY_LENGTH, gaps: IN_FOURS, cvcLength: 3 }
  return { brand, name: entry.name, lengths: entry.lengths, gaps: entry.gaps, cvcLength: entry.cvcLength }
}

/** Keeps the digits of a card number: "4242-4242 4242" → "424242424242". */
export function cardDigits(text: string): string {
  return toLatinDigits(text).replace(/\D/g, "")
}

/**
 * The brand of a card number, as soon as its first digits settle it: "4" is Visa, "34" is
 * American Express, but "5" could be Mastercard or Maestro and stays undefined.
 */
export function detectCardBrand(number: string): CardBrand | undefined {
  const digits = cardDigits(number)
  if (digits === "") return undefined
  const matches = CARD_BRANDS.filter((entry) => entry.prefixes.some((prefix) => prefixMatches(digits, prefix)))
  return matches.length === 1 ? matches[0].brand : undefined
}

function prefixMatches(digits: string, prefix: Prefix) {
  const [min, max] = typeof prefix === "number" ? [prefix, prefix] : prefix
  const size = String(min).length
  if (digits.length >= size) {
    const head = Number(digits.slice(0, size))
    return head >= min && head <= max
  }
  // Fewer digits than the prefix: they only have to start one of the numbers in range.
  const shift = 10 ** (size - digits.length)
  const head = Number(digits)
  return head >= Math.floor(min / shift) && head <= Math.floor(max / shift)
}

/** The longest number a brand allows, or 19 while the brand is unknown. */
export function cardNumberMaxLength(brand: CardBrand | undefined): number {
  return brand ? Math.max(...cardBrandInfo(brand).lengths) : 19
}

/** Groups a card number the way the brand prints it: "4242 4242 4242 4242", "3782 822463 10005". */
export function formatCardNumber(number: string, brand = detectCardBrand(number)): string {
  return groupCard(cardDigits(number), brand)
}

/** Puts the spaces in, for digits or for the dots of a masked number. */
function groupCard(characters: string, brand: CardBrand | undefined) {
  // A 16-digit Diners card prints in fours; only the 14-digit one uses 4-6-4.
  const gaps = brand && !(brand === "diners" && characters.length > 14) ? cardBrandInfo(brand).gaps : IN_FOURS
  let result = ""
  for (let index = 0; index < characters.length; index++) {
    if (index > 0 && gaps.includes(index)) result += " "
    result += characters[index]
  }
  return result
}

/** The Luhn checksum every card number carries. Catches a mistyped digit and most swaps. */
export function luhnCheck(number: string): boolean {
  const digits = cardDigits(number)
  if (digits.length === 0) return false
  let sum = 0
  for (let index = 0; index < digits.length; index++) {
    let digit = Number(digits[digits.length - 1 - index])
    if (index % 2 === 1) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
  }
  return sum % 10 === 0
}

export type CardNumberStatus = "empty" | "incomplete" | "invalid" | "complete"

/**
 * Where a card number stands. "invalid" means it is long enough but fails the checksum;
 * a longer number may still follow for brands with several lengths.
 */
export function cardNumberStatus(number: string): CardNumberStatus {
  const digits = cardDigits(number)
  if (digits === "") return "empty"
  const brand = detectCardBrand(digits)
  const lengths = brand ? cardBrandInfo(brand).lengths : ANY_LENGTH
  if (digits.length < Math.min(...lengths)) return "incomplete"
  if (!lengths.includes(digits.length)) return digits.length >= Math.max(...lengths) ? "invalid" : "incomplete"
  return luhnCheck(digits) ? "complete" : "invalid"
}

/**
 * A card number as printed on a card face with only its last four digits shown:
 * "•••• •••• •••• 4242". Takes the full number or just the last four.
 */
export function maskCardNumber(number: string, brand = detectCardBrand(number)): string {
  const digits = cardDigits(number)
  const last4 = digits.slice(-4)
  const length = digits.length > 4 ? digits.length : brand === "amex" ? 15 : brand === "diners" ? 14 : 16
  return groupCard("•".repeat(Math.max(0, length - last4.length)) + last4, brand)
}

// ─── Expiry dates ───────────────────────────────────────────────────────────

export interface CardExpiry {
  /** 1 to 12. */
  month: number
  /** Four digits. */
  year: number
}

/** Reads an expiry date in any usual shape: "12/27", "12 / 2027", "1227", "122027". */
export function parseExpiry(text: string): CardExpiry | undefined {
  const digits = cardDigits(text)
  let month: number
  let year: number
  if (digits.length === 4) {
    month = Number(digits.slice(0, 2))
    year = 2000 + Number(digits.slice(2))
  } else if (digits.length === 6) {
    month = Number(digits.slice(0, 2))
    year = Number(digits.slice(2))
  } else if ((digits.length === 3 || digits.length === 5) && /^\s*\d\s*\//.test(text)) {
    // "1/27" or "1/2027": a single-digit month written with a slash.
    month = Number(digits.slice(0, 1))
    year = digits.length === 3 ? 2000 + Number(digits.slice(1)) : Number(digits.slice(1))
  } else {
    return undefined
  }
  if (month < 1 || month > 12) return undefined
  return { month, year }
}

/**
 * Lays out typed expiry digits as "MM / YY". A first digit that can't start a month
 * becomes "0X", and the separator appears as soon as the month is whole. A year typed
 * in full ("2027") is kept as typed.
 */
export function formatExpiry(digits: string): string {
  let clean = cardDigits(digits)
  if (/^[2-9]/.test(clean)) clean = `0${clean}`
  if (clean.length < 2) return clean
  return `${clean.slice(0, 2)} / ${clean.slice(2)}`
}

/** True while typed expiry digits can still become a real month: "1", "12", "0" yes; "13", "00" no. */
export function isExpiryPrefix(digits: string): boolean {
  const clean = cardDigits(digits)
  if (clean.length < 2) return true
  const month = Number(clean.slice(0, 2))
  if (month < 1 || month > 12) return false
  // Past the month: two year digits, or four that start with 20.
  return clean.length <= 4 || clean.slice(2, 4) === "20"
}

export type ExpiryStatus = "empty" | "incomplete" | "past" | "invalid" | "complete"

/**
 * Where an expiry field stands ("12 / 27", or its digits). A card works through the last day of its month.
 * Pass `null` for `now` to check only the shape.
 * "20" alone could be the start of "2027", so it stays incomplete until the field is left.
 */
export function expiryStatus(text: string, now: Date | null = new Date()): ExpiryStatus {
  const clean = cardDigits(text)
  if (clean === "") return "empty"
  if (clean.length < 4 || clean.length === 5) return "incomplete"
  const expiry = parseExpiry(clean)
  if (!expiry) return "invalid"
  // Without a date (on a server that can't know the viewer's), only the shape is checked.
  if (!now) return "complete"
  const thisMonth = now.getFullYear() * 12 + now.getMonth()
  const cardMonth = expiry.year * 12 + (expiry.month - 1)
  if (cardMonth < thisMonth) return clean.length === 4 && clean.slice(2) === "20" ? "incomplete" : "past"
  // No card is issued for more than 20 years.
  if (cardMonth > thisMonth + 20 * 12) return "invalid"
  return "complete"
}

// ─── IBANs ──────────────────────────────────────────────────────────────────

/** IBAN lengths by country, from the SWIFT IBAN registry. */
export const IBAN_LENGTHS: Record<string, number> = {
  AD: 24,
  AE: 23,
  AL: 28,
  AT: 20,
  AZ: 28,
  BA: 20,
  BE: 16,
  BG: 22,
  BH: 22,
  BI: 27,
  BR: 29,
  BY: 28,
  CH: 21,
  CR: 22,
  CY: 28,
  CZ: 24,
  DE: 22,
  DJ: 27,
  DK: 18,
  DO: 28,
  EE: 20,
  EG: 29,
  ES: 24,
  FI: 18,
  FK: 18,
  FO: 18,
  FR: 27,
  GB: 22,
  GE: 22,
  GI: 23,
  GL: 18,
  GR: 27,
  GT: 28,
  HN: 28,
  HR: 21,
  HU: 28,
  IE: 22,
  IL: 23,
  IQ: 23,
  IS: 26,
  IT: 27,
  JO: 30,
  KW: 30,
  KZ: 20,
  LB: 28,
  LC: 32,
  LI: 21,
  LT: 20,
  LU: 20,
  LV: 21,
  LY: 25,
  MC: 27,
  MD: 24,
  ME: 22,
  MK: 19,
  MN: 20,
  MR: 27,
  MT: 31,
  MU: 30,
  NI: 28,
  NL: 18,
  NO: 15,
  OM: 23,
  PK: 24,
  PL: 28,
  PS: 29,
  PT: 25,
  QA: 29,
  RO: 24,
  RS: 22,
  RU: 33,
  SA: 24,
  SC: 31,
  SD: 18,
  SE: 24,
  SI: 19,
  SK: 24,
  SM: 27,
  SO: 23,
  ST: 25,
  SV: 28,
  TL: 23,
  TN: 24,
  TR: 26,
  UA: 29,
  VA: 22,
  VG: 24,
  XK: 20,
  YE: 30,
}

/** Keeps the letters and digits of an IBAN, uppercased: "fr76 3000-6000" → "FR7630006000". */
export function normalizeIban(text: string): string {
  return toLatinDigits(text)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
}

/** Groups an IBAN in fours, the way banks print it. */
export function formatIban(iban: string): string {
  return normalizeIban(iban).replace(/(.{4})(?=.)/g, "$1 ")
}

/** True while the characters can still become an IBAN: two letters, two digits, then letters and digits. */
export function isIbanPrefix(iban: string): boolean {
  return /^([A-Z]([A-Z](\d(\d[A-Z0-9]*)?)?)?)?$/.test(normalizeIban(iban))
}

export type IbanStatus = "empty" | "incomplete" | "unknown-country" | "too-long" | "invalid" | "complete"

export interface IbanCheck {
  /** Where it stands: "incomplete" while more may follow, "complete" once it checks out. */
  status: IbanStatus
  /** Two-letter country code, once known. */
  country?: string
  /** Characters an IBAN from that country has. */
  length?: number
}

/**
 * Checks an IBAN: a country that uses them, the right length for it, and the mod-97
 * check digits, which catch any single mistyped character and most swaps.
 */
export function checkIban(text: string): IbanCheck {
  const iban = normalizeIban(text)
  if (iban === "") return { status: "empty" }
  if (iban.length < 2) return { status: "incomplete" }
  const country = iban.slice(0, 2)
  const length = IBAN_LENGTHS[country]
  if (!length) return { status: "unknown-country", country }
  if (iban.length < length) return { status: "incomplete", country, length }
  if (iban.length > length) return { status: "too-long", country, length }
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(iban)) return { status: "invalid", country, length }
  return { status: ibanRemainder(iban) === 1 ? "complete" : "invalid", country, length }
}

/**
 * Finds a valid IBAN in a longer text, such as an invoice line: "Pay Mara, FR76 3000 6000 0112
 * 3456 7890 189, by Friday". Undefined when none checks out.
 */
export function findIban(text: string): string | undefined {
  const latin = toLatinDigits(text).toUpperCase()
  for (const { 0: start, index } of latin.matchAll(/[A-Z]{2}\d{2}/g)) {
    // Not from the middle of a word or a longer reference.
    if (index > 0 && /[A-Z0-9]/.test(latin[index - 1])) continue
    const length = IBAN_LENGTHS[start.slice(0, 2)]
    if (!length) continue
    let end = index
    let iban = ""
    while (end < latin.length && iban.length < length) iban += normalizeIban(latin[end++])
    // Nor when more follows without a space: that is a longer IBAN with a mistake in it.
    if (/[A-Z0-9]/.test(latin[end] ?? "")) continue
    if (checkIban(iban).status === "complete") return iban
  }
  return undefined
}

function ibanRemainder(iban: string) {
  const rearranged = iban.slice(4) + iban.slice(0, 4)
  let remainder = 0
  for (const character of rearranged) {
    const value = /\d/.test(character) ? character : String(character.charCodeAt(0) - 55)
    for (const digit of value) remainder = (remainder * 10 + Number(digit)) % 97
  }
  return remainder
}

// ─── Typing money ───────────────────────────────────────────────────────────

/** A currency's name in a locale: `currencyName("GBP")` → "British Pound". */
export function currencyName(currency: string, locale = "en-US"): string {
  let names = currencyNames.get(locale)
  if (!names) {
    names = new Intl.DisplayNames([locale], { type: "currency" })
    currencyNames.set(locale, names)
  }
  return names.of(currency) ?? currency
}

const currencyNames = new Map<string, Intl.DisplayNames>()

export interface CurrencySymbol {
  /** "€", "$", "CHF". The short form, so Canadian dollars are "$" too: show the code next to it. */
  symbol: string
  /** Which side of the number the locale puts it: "$5", but "5 €" in French. */
  position: "before" | "after"
}

/** A currency's symbol, and the side of the number a locale writes it on. */
export function currencySymbol(currency: string, locale = "en-US"): CurrencySymbol {
  const parts = numberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol" }).formatToParts(1)
  const at = parts.findIndex((part) => part.type === "currency")
  return {
    symbol: parts[at]?.value ?? currency,
    position: at > parts.findIndex((part) => part.type === "integer") ? "after" : "before",
  }
}

/** The marks a locale writes numbers with: "." and "," in English, "," and "." in German. */
export function numberMarks(locale = "en-US"): { decimal: string; group: string } {
  const parts = numberFormat(locale, INPUT_NUMBER).formatToParts(-1234567.8)
  return {
    decimal: parts.find((part) => part.type === "decimal")?.value ?? ".",
    group: parts.find((part) => part.type === "group")?.value ?? ",",
  }
}

// Fields take the digits on the keyboard, in locales that print their own too.
const INPUT_NUMBER: Intl.NumberFormatOptions = { numberingSystem: "latn" }

/** The same locale, writing 0-9: for amounts shown beside a field, so both use one set of digits. */
export function withLatinDigits(locale: string): string {
  return new Intl.Locale(locale, { numberingSystem: "latn" }).toString()
}

/**
 * Lays out an amount while it is typed: grouped, with what comes after the decimal mark left as
 * typed. `formatMoneyInput("1234.5", "de-DE")` → "1.234,5", `formatMoneyInput("12.", "en-US")` → "12.".
 */
export function formatMoneyInput(value: string, locale = "en-US"): string {
  if (value === "") return ""
  const [whole, fraction] = value.split(".")
  const grouped = whole === "" ? "0" : numberFormat(locale, INPUT_NUMBER).format(BigInt(whole))
  return fraction === undefined ? grouped : `${grouped}${numberMarks(locale).decimal}${fraction}`
}

/**
 * Reads a pasted or received amount into a decimal string: "$1,234.50", "1.234,50 €", "1 234,50",
 * "CHF 1'234.50". When both marks are there the last one is the decimal mark, and a mark used twice
 * groups. A lone mark before exactly three digits ("1,234") follows the locale. Digits beyond the
 * currency's precision are cut. Returns undefined for text that isn't one positive amount.
 */
export function parseMoney(text: string, currency: string, locale = "en-US"): string | undefined {
  const digits = currencyDigits(currency)
  const bare = toLatinDigits(text)
    .replace(/[٫．]/g, ".")
    .replace(/[٬，]/g, ",")
    .replace(/[\s\u200E\u200F\u202A-\u202E\u2066-\u2069'’]/g, "")
    // The currency around it: a symbol, a code, or both ("US$12", "12 EUR").
    .replace(/^[^\d.,\-−(]+|[^\d.,]+$/g, "")
  if (!/^[\d.,]*\d[\d.,]*$/.test(bare)) return undefined

  const lastDot = bare.lastIndexOf(".")
  const lastComma = bare.lastIndexOf(",")
  const last = lastDot > lastComma ? "." : ","
  const at = Math.max(lastDot, lastComma)
  let mark = at === -1 ? undefined : last
  if (mark) {
    const once = bare.indexOf(mark) === at
    const mixed = lastDot !== -1 && lastComma !== -1
    const threeAfter = bare.length - at - 1 === 3 && at > 0 && at <= 3
    if (!once || (!mixed && threeAfter && (mark === numberMarks(locale).group || digits === 0))) mark = undefined
  }
  const [whole, fraction = ""] = mark ? [bare.slice(0, at), bare.slice(at + 1)] : [bare]
  const wholeDigits = whole.replace(/\D/g, "").replace(/^0+(?=\d)/, "") || "0"
  const kept = fraction.replace(/\D/g, "").slice(0, digits)
  return kept ? `${wholeDigits}.${kept}` : wholeDigits
}

/** Compares two decimal amounts exactly. Returns -1, 0 or 1. */
export function compareMoney(a: string | number, b: string | number): -1 | 0 | 1 {
  const difference = sumMoney([a, negate(toDecimal(b))])
  return /^-?0*(\.0*)?$/.test(difference) ? 0 : difference.startsWith("-") ? -1 : 1
}

function negate(decimal: string) {
  return decimal.startsWith("-") ? decimal.slice(1) : `-${decimal}`
}

/**
 * Converts money at an exchange rate, exactly, to the precision of the currency it becomes:
 * `convertMoney("995.88", "0.8421", "GBP")` → "838.63". What is left over is cut, never rounded up:
 * the amount shown is one the rate really gives.
 */
export function convertMoney(amount: string | number, rate: string | number, to: string): string {
  const [value, valueScale] = exact(amount)
  const [factor, factorScale] = exact(rate)
  const digits = currencyDigits(to)
  return fromUnits(
    (value * factor * BigInt(10) ** BigInt(digits)) / BigInt(10) ** BigInt(valueScale + factorScale),
    digits
  )
}

/**
 * The other way round: the least that has to be converted to give an amount. `amountToConvert("838.63",
 * "0.8421", "EUR")` → "995.88". Rounded up to the last digit, so converting it is never short.
 */
export function amountToConvert(wanted: string | number, rate: string | number, from: string): string {
  const [value, valueScale] = exact(wanted)
  const [factor, factorScale] = exact(rate)
  if (factor <= BigInt(0)) throw new Error(`Not an exchange rate: "${rate}"`)
  const digits = currencyDigits(from)
  const top = value * BigInt(10) ** BigInt(digits + factorScale)
  const bottom = factor * BigInt(10) ** BigInt(valueScale)
  return fromUnits((top + bottom - BigInt(1)) / bottom, digits)
}

function exact(value: string | number): [units: bigint, scale: number] {
  const decimal = toDecimal(value)
  const scale = decimal.split(".")[1]?.length ?? 0
  return [toUnits(decimal, scale), scale]
}
