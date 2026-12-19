import { describe, expect, it } from "vitest"

import {
  cardNumberMaxLength,
  cardNumberStatus,
  checkIban,
  currencyDigits,
  detectCardBrand,
  expiryStatus,
  formatCardNumber,
  formatExpiry,
  formatIban,
  formatMoney,
  fromMinorUnits,
  toMinorUnits,
  isExpiryPrefix,
  isIbanPrefix,
  luhnCheck,
  maskCardNumber,
  parseExpiry,
  reformatInput,
  sumMoney,
} from "./payment-format"

describe("formatMoney", () => {
  it("formats exactly, in the currency's own precision", () => {
    expect(formatMoney("-1234.5", "USD")).toBe("-$1,234.50")
    expect(formatMoney("1280", "JPY")).toBe("¥1,280")
    expect(formatMoney("1.25", "BHD")).toBe("BHD 1.250")
    expect(formatMoney("98765432109876543.21", "EUR")).toBe("€98,765,432,109,876,543.21")
  })

  it("cuts extra digits instead of rounding", () => {
    expect(formatMoney("0.999", "USD")).toBe("$0.99")
    expect(formatMoney("12.5", "JPY")).toBe("¥12")
  })

  it("signs money in only when asked, and never signs zero", () => {
    expect(formatMoney("42.5", "GBP", { sign: "always" })).toBe("+£42.50")
    expect(formatMoney("-0.5", "USD")).toBe("-$0.50")
    expect(formatMoney("-0.001", "USD")).toBe("$0.00")
    expect(formatMoney("0", "USD", { sign: "always" })).toBe("$0.00")
    expect(formatMoney("-42.5", "USD", { sign: "never" })).toBe("$42.50")
  })

  it("follows the locale's symbol, grouping and decimal mark", () => {
    expect(formatMoney("1234.5", "EUR", { locale: "fr-FR" })).toBe("1 234,50 €")
    expect(formatMoney("-1234.5", "EUR", { locale: "de-DE" })).toBe("-1.234,50 €")
    expect(formatMoney("-0.5", "EUR", { locale: "de-DE" })).toBe("-0,50 €")
  })
})

describe("money helpers", () => {
  it("knows each currency's minor units", () => {
    expect(currencyDigits("USD")).toBe(2)
    expect(currencyDigits("JPY")).toBe(0)
    expect(currencyDigits("KWD")).toBe(3)
  })

  it("turns minor units into decimal strings", () => {
    expect(fromMinorUnits(4250, "USD")).toBe("42.50")
    expect(fromMinorUnits(-5, "EUR")).toBe("-0.05")
    expect(toMinorUnits("42.5", "EUR")).toBe(BigInt(4250))
    expect(toMinorUnits("1280", "JPY")).toBe(BigInt(1280))
    expect(toMinorUnits("1.2345", "BHD")).toBe(BigInt(1234))
    expect(toMinorUnits("-.05", "USD")).toBe(BigInt(-5))
    expect(toMinorUnits("", "USD")).toBe(BigInt(0))
    expect(fromMinorUnits(1280, "JPY")).toBe("1280")
    expect(fromMinorUnits(BigInt("123456789012345678901"), "USD")).toBe("1234567890123456789.01")
  })

  it("adds amounts without float error", () => {
    expect(sumMoney(["0.10", "0.20"])).toBe("0.30")
    expect(sumMoney(["-42.50", "1250", "-0.05"])).toBe("1207.45")
    expect(sumMoney([])).toBe("0")
  })
})

const digits = (text: string) => text.replace(/\D/g, "").slice(0, 16)
const card = (clean: string) => formatCardNumber(clean)
const expiryDigits = (text: string) => text.replace(/\D/g, "").slice(0, 6)

describe("reformatInput", () => {
  it("keeps the caret after the character just typed", () => {
    // "4242| 4242" → type 9 → "42429 4242" regroups to "4242 9424 2"
    const result = reformatInput({ previous: "4242 4242", next: "42429 4242", caret: 5 }, digits, card)
    expect(result.value).toBe("4242 9424 2")
    expect(result.caret).toBe(6)
  })

  it("moves the caret past a space that appears", () => {
    const result = reformatInput({ previous: "4242", next: "42424", caret: 5 }, digits, card)
    expect(result.value).toBe("4242 4")
    expect(result.caret).toBe(6)
  })

  it("deletes the digit before a space when backspacing over it", () => {
    // "4242 |4242" → backspace removes the space
    const result = reformatInput(
      { previous: "4242 4242", next: "42424242", caret: 4, deletion: "backward" },
      digits,
      card
    )
    expect(result.value).toBe("4244 242")
    expect(result.caret).toBe(3)
  })

  it("deletes the digit after a space when deleting forwards", () => {
    const result = reformatInput(
      { previous: "4242 4242", next: "42424242", caret: 4, deletion: "forward" },
      digits,
      card
    )
    expect(result.value).toBe("4242 242")
    expect(result.caret).toBe(4)
  })

  it("puts the caret after separators the format adds at the end", () => {
    expect(reformatInput({ previous: "1", next: "12", caret: 2 }, expiryDigits, formatExpiry)).toEqual({
      value: "12 / ",
      clean: "12",
      caret: 5,
    })
    // A lone 4 can only be April.
    expect(reformatInput({ previous: "", next: "4", caret: 1 }, expiryDigits, formatExpiry)).toEqual({
      value: "04 / ",
      clean: "04",
      caret: 5,
    })
  })

  it("puts the caret after pasted text", () => {
    const result = reformatInput({ previous: "", next: "4242-4242-4242-4242", caret: 19 }, digits, card)
    expect(result.value).toBe("4242 4242 4242 4242")
    expect(result.caret).toBe(19)
  })
})

describe("card numbers", () => {
  it("detects the brand from the first digits that settle it", () => {
    expect(detectCardBrand("4")).toBe("visa")
    expect(detectCardBrand("5")).toBeUndefined()
    expect(detectCardBrand("51")).toBe("mastercard")
    expect(detectCardBrand("2")).toBe("mastercard")
    expect(detectCardBrand("2223 0031")).toBe("mastercard")
    expect(detectCardBrand("3")).toBeUndefined()
    expect(detectCardBrand("34")).toBe("amex")
    expect(detectCardBrand("37")).toBe("amex")
    expect(detectCardBrand("36")).toBe("diners")
    expect(detectCardBrand("35")).toBe("jcb")
    expect(detectCardBrand("3527")).toBeUndefined()
    expect(detectCardBrand("6011")).toBe("discover")
    expect(detectCardBrand("62")).toBe("unionpay")
    expect(detectCardBrand("6759")).toBe("maestro")
    expect(detectCardBrand("")).toBeUndefined()
  })

  it("groups numbers the way each brand prints them", () => {
    expect(formatCardNumber("4242424242424242")).toBe("4242 4242 4242 4242")
    expect(formatCardNumber("378282246310005")).toBe("3782 822463 10005")
    expect(formatCardNumber("36227206271667")).toBe("3622 720627 1667")
    expect(formatCardNumber("3056930009020004")).toBe("3056 9300 0902 0004")
    expect(formatCardNumber("4242424242424242424")).toBe("4242 4242 4242 4242 424")
  })

  it("checks the Luhn digit", () => {
    expect(luhnCheck("4242 4242 4242 4242")).toBe(true)
    expect(luhnCheck("4242 4242 4242 4241")).toBe(false)
    expect(luhnCheck("")).toBe(false)
  })

  it("says where a number stands", () => {
    expect(cardNumberStatus("")).toBe("empty")
    expect(cardNumberStatus("4242 4242")).toBe("incomplete")
    expect(cardNumberStatus("4242 4242 4242 4242")).toBe("complete")
    expect(cardNumberStatus("4242 4242 4242 4241")).toBe("invalid")
    expect(cardNumberStatus("3782 822463 10005")).toBe("complete")
    expect(cardNumberStatus("5555 5555 5555 4444")).toBe("complete")
    expect(cardNumberStatus("6011 1111 1111 1117")).toBe("complete")
  })

  it("caps the length at the brand's longest number", () => {
    expect(cardNumberMaxLength("amex")).toBe(15)
    expect(cardNumberMaxLength("visa")).toBe(19)
    expect(cardNumberMaxLength(undefined)).toBe(19)
  })

  it("masks all but the last four digits", () => {
    expect(maskCardNumber("4242424242424242")).toBe("•••• •••• •••• 4242")
    expect(maskCardNumber("0005", "amex")).toBe("•••• •••••• •0005")
    expect(maskCardNumber("4444")).toBe("•••• •••• •••• 4444")
  })
})

describe("expiry dates", () => {
  const now = new Date(2026, 11, 14)

  it("reads the usual shapes", () => {
    expect(parseExpiry("12/27")).toEqual({ month: 12, year: 2027 })
    expect(parseExpiry("12 / 2027")).toEqual({ month: 12, year: 2027 })
    expect(parseExpiry("1/27")).toEqual({ month: 1, year: 2027 })
    expect(parseExpiry("1/2027")).toEqual({ month: 1, year: 2027 })
    expect(parseExpiry("13/27")).toBeUndefined()
    expect(parseExpiry("12")).toBeUndefined()
  })

  it("lays typed digits out as MM / YY", () => {
    expect(formatExpiry("")).toBe("")
    expect(formatExpiry("1")).toBe("1")
    expect(formatExpiry("4")).toBe("04 / ")
    expect(formatExpiry("1227")).toBe("12 / 27")
    expect(formatExpiry("122027")).toBe("12 / 2027")
  })

  it("refuses digits that can't make a month", () => {
    expect(isExpiryPrefix("1")).toBe(true)
    expect(isExpiryPrefix("12")).toBe(true)
    expect(isExpiryPrefix("13")).toBe(false)
    expect(isExpiryPrefix("00")).toBe(false)
    expect(isExpiryPrefix("12202")).toBe(true)
    expect(isExpiryPrefix("12272")).toBe(false)
  })

  it("knows a card works through the last day of its month", () => {
    expect(expiryStatus("12 / 26", now)).toBe("complete")
    expect(expiryStatus("11 / 26", now)).toBe("past")
    expect(expiryStatus("12 / 2", now)).toBe("incomplete")
    expect(expiryStatus("12 / 20", now)).toBe("incomplete")
    expect(expiryStatus("12 / 2030", now)).toBe("complete")
    expect(expiryStatus("12 / 2099", now)).toBe("invalid")
    expect(expiryStatus("", now)).toBe("empty")
  })
})

describe("IBANs", () => {
  it("accepts real IBANs in any spacing or case", () => {
    expect(checkIban("DE89 3704 0044 0532 0130 00")).toEqual({ status: "complete", country: "DE", length: 22 })
    expect(checkIban("gb29nwbk60161331926819").status).toBe("complete")
    expect(checkIban("FR76-3000-6000-0112-3456-7890-189").status).toBe("complete")
    expect(checkIban("NO9386011117947").status).toBe("complete")
    expect(checkIban("MT84MALT011000012345MTLCAST001S").status).toBe("complete")
    expect(checkIban("LC55HEMM000100010012001200023015").status).toBe("complete")
  })

  it("catches a mistyped character", () => {
    expect(checkIban("DE89 3704 0044 0532 0130 01").status).toBe("invalid")
    expect(checkIban("DE98 3704 0044 0532 0130 00").status).toBe("invalid")
  })

  it("says what is missing", () => {
    expect(checkIban("").status).toBe("empty")
    expect(checkIban("F").status).toBe("incomplete")
    expect(checkIban("FR76 3000")).toEqual({ status: "incomplete", country: "FR", length: 27 })
    expect(checkIban("XX12 3456").status).toBe("unknown-country")
    expect(checkIban("DE89 3704 0044 0532 0130 0000").status).toBe("too-long")
  })

  it("groups in fours", () => {
    expect(formatIban("fr7630006000011234567890189")).toBe("FR76 3000 6000 0112 3456 7890 189")
  })

  it("refuses characters that can't start an IBAN", () => {
    expect(isIbanPrefix("F")).toBe(true)
    expect(isIbanPrefix("FR7")).toBe(true)
    expect(isIbanPrefix("FR76 30A")).toBe(true)
    expect(isIbanPrefix("7")).toBe(false)
    expect(isIbanPrefix("FRA")).toBe(false)
    expect(isIbanPrefix("FR7A")).toBe(false)
  })
})
