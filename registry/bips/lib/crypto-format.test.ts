import { describe, expect, it } from "vitest"

import {
  compareAmounts,
  formatAmount,
  formatFiat,
  formatPercent,
  formatPrice,
  formatUnits,
  isZeroAmount,
  maxSpendable,
  parseUnits,
  sanitizeAmountInput,
  shortenAddress,
  toDecimalString,
  tryDecimalString,
} from "./crypto-format"

describe("formatUnits and parseUnits", () => {
  it("round-trips 18-decimal amounts exactly", () => {
    const wei = BigInt("1234567890123456789012")
    expect(formatUnits(wei, 18)).toBe("1234.567890123456789012")
    expect(parseUnits("1234.567890123456789012", 18)).toBe(wei)
  })

  it("handles whole numbers, negatives and zero decimals", () => {
    expect(formatUnits(BigInt("1500000"), 6)).toBe("1.5")
    expect(formatUnits(BigInt("-2000000"), 6)).toBe("-2")
    expect(formatUnits(BigInt(42), 0)).toBe("42")
    expect(parseUnits("-0.5", 6)).toBe(BigInt(-500000))
  })

  it("drops digits beyond the token's decimals instead of rounding", () => {
    expect(parseUnits("1.9999999", 6)).toBe(BigInt(1999999))
  })
})

describe("toDecimalString", () => {
  it("avoids exponent notation for tiny and huge numbers", () => {
    expect(toDecimalString(1e-7)).toBe("0.0000001")
    expect(toDecimalString(1e21)).toBe("1000000000000000000000")
  })

  it("accepts partial input", () => {
    expect(toDecimalString(".5")).toBe("0.5")
    expect(toDecimalString("12.")).toBe("12")
    expect(toDecimalString("")).toBe("0")
  })

  it("rejects text that is not an amount", () => {
    for (const text of ["abc", "1,000", "1e", "e5", "1.2.3", "++1", "1e999999999"]) {
      expect(() => toDecimalString(text)).toThrow("Not a decimal amount")
    }
  })

  it("writes out exponents, which String() gives for small numbers", () => {
    expect(toDecimalString("1.0799999999999999e-7")).toBe("0.00000010799999999999999")
    expect(toDecimalString(String(0.01 / 97210.4))).not.toContain("e")
    expect(toDecimalString("1e5")).toBe("100000")
    expect(toDecimalString("-1.25E+3")).toBe("-1250")
    expect(toDecimalString("12.345e1")).toBe("123.45")
    expect(toDecimalString("0.5e1")).toBe("5")
    expect(toDecimalString("0e-9")).toBe("0")
  })

  it("accepts a plus sign", () => {
    expect(toDecimalString("+42.50")).toBe("42.50")
  })
})

describe("tryDecimalString", () => {
  it("gives undefined for anything that isn't an amount", () => {
    expect(tryDecimalString("1.5")).toBe("1.5")
    for (const value of ["1,000", "n/a", undefined, null, NaN, Infinity])
      expect(tryDecimalString(value)).toBeUndefined()
  })
})

describe("formatAmount", () => {
  it("groups the whole part and cuts the fraction without rounding up", () => {
    expect(formatAmount("1234567.9999999")).toBe("1,234,567.999999")
    expect(formatAmount("0.1239", { maximumFractionDigits: 3 })).toBe("0.123")
  })

  it("keeps precision past what a float can hold", () => {
    expect(formatAmount("9007199254740993.5", { maximumFractionDigits: 1 })).toBe("9,007,199,254,740,993.5")
  })

  it("shows dust as a less-than amount instead of zero", () => {
    expect(formatAmount("0.0000000042")).toBe("<0.000001")
    expect(formatAmount("0.0000000042", { maximumFractionDigits: 2 })).toBe("<0.01")
  })

  it("pads to the minimum fraction digits", () => {
    expect(formatAmount("12", { minimumFractionDigits: 2 })).toBe("12.00")
    expect(formatAmount("-0.0000001", { maximumFractionDigits: 6, minimumFractionDigits: 2 })).toBe(">-0.000001")
  })

  it("uses the locale's separators", () => {
    expect(formatAmount("1234.5", { locale: "de-DE" })).toBe("1.234,5")
  })

  it("writes one number in one set of digits", () => {
    expect(formatAmount("9670.24", { locale: "ar-EG" })).toBe("٩٬٦٧٠٫٢٤")
    expect(formatAmount("0.0000000042", { locale: "ar-EG" })).toBe("<٠٫٠٠٠٠٠١")
  })

  it("compacts large amounts on request", () => {
    expect(formatAmount("1250000", { compact: true })).toBe("1.25M")
    expect(formatAmount("125000", { compact: true })).toBe("125,000")
    expect(formatAmount("1259999", { compact: true })).toBe("1.25M")
  })
})

describe("compareAmounts and isZeroAmount", () => {
  it("compares exactly across different scales", () => {
    expect(compareAmounts("1.10", "1.1")).toBe(0)
    expect(compareAmounts("0.30000000000000001", "0.3")).toBe(1)
    expect(compareAmounts("2", "10")).toBe(-1)
  })

  it("detects zero", () => {
    expect(isZeroAmount("0.000")).toBe(true)
    expect(isZeroAmount("")).toBe(true)
    expect(isZeroAmount("0.0001")).toBe(false)
  })
})

describe("formatFiat and formatPercent", () => {
  it("formats currency and flags sub-cent values", () => {
    expect(formatFiat(3412.5)).toBe("$3,412.50")
    expect(formatFiat(0.004)).toBe("<$0.01")
    expect(formatFiat(1_250_000, { compact: true })).toBe("$1.25M")
    expect(formatFiat(-0.004)).toBe(">-$0.01")
    expect(formatFiat(0.4, { currency: "JPY" })).toBe("<¥1")
  })

  it("shows a dash for a value that can't be worked out", () => {
    expect(formatFiat(NaN)).toBe("–")
    expect(formatPrice(0 / 0)).toBe("–")
    expect(formatPercent(1 / 0)).toBe("–")
  })

  it("signs percentages", () => {
    expect(formatPercent(1.234)).toBe("+1.23%")
    expect(formatPercent(-0.5)).toBe("-0.50%")
    expect(formatPercent(0)).toBe("0.00%")
  })
})

describe("formatPrice", () => {
  it("shows cents from a dollar up", () => {
    expect(formatPrice(3418.567)).toBe("$3,418.57")
    expect(formatPrice(1)).toBe("$1.00")
    expect(formatPrice(0)).toBe("$0.00")
  })

  it("keeps four significant digits below a dollar", () => {
    expect(formatPrice(0.0000187)).toBe("$0.00001870")
    expect(formatPrice(0.5)).toBe("$0.5000")
  })
})

describe("shortenAddress", () => {
  it("keeps the prefix and both ends", () => {
    expect(shortenAddress("0x71C7656EC7ab88b098defB751B7401B5f6d8976F")).toBe("0x71C7…976F")
    expect(shortenAddress("0x1234")).toBe("0x1234")
  })
})

describe("maxSpendable", () => {
  it("subtracts the reserve to the last wei", () => {
    expect(maxSpendable("2.481937402", "0.002", 18)).toBe("2.479937402")
    expect(maxSpendable("0.000000000000000003", "0.000000000000000001", 18)).toBe("0.000000000000000002")
  })

  it("is the whole balance without a reserve, and never below zero", () => {
    expect(maxSpendable("1250.5", undefined, 6)).toBe("1250.5")
    expect(maxSpendable("0.0015", "0.002", 18)).toBe("0")
  })
})

describe("sanitizeAmountInput", () => {
  it("accepts a comma as the decimal mark and adds a leading zero", () => {
    expect(sanitizeAmountInput("1,5", 18)).toBe("1.5")
    expect(sanitizeAmountInput(".", 18)).toBe("0.")
  })

  it("drops leading zeros", () => {
    expect(sanitizeAmountInput("007", 18)).toBe("7")
    expect(sanitizeAmountInput("00.5", 18)).toBe("0.5")
  })

  it("keeps the previous value for invalid keystrokes", () => {
    expect(sanitizeAmountInput("1.2.3", 18, "1.2")).toBe("1.2")
    expect(sanitizeAmountInput("12a", 18, "12")).toBe("12")
    expect(sanitizeAmountInput("1.1234567", 6, "1.123456")).toBe("1.123456")
  })

  it("refuses a decimal mark for a token without decimals", () => {
    expect(sanitizeAmountInput("1.", 0, "1")).toBe("1")
    expect(sanitizeAmountInput("12", 0, "1")).toBe("12")
  })

  it("lets go of an amount with more decimals than the field takes", () => {
    // 2.479937402 ETH, then the token changes to USDC: every key still works, and the next one cuts it.
    expect(sanitizeAmountInput("2.47993740", 6, "2.479937402")).toBe("2.479937")
    expect(sanitizeAmountInput("12.479937402", 6, "2.479937402")).toBe("12.479937")
    expect(sanitizeAmountInput("12.", 0, "12.5")).toBe("12")
  })

  it("takes the digits of other keyboards", () => {
    expect(sanitizeAmountInput("١٢٫٥", 18)).toBe("12.5")
    expect(sanitizeAmountInput("۱۲۳", 18)).toBe("123")
    expect(sanitizeAmountInput("１２．５", 18)).toBe("12.5")
  })

  it("never reads a typed mark as grouping", () => {
    // Typing a comma after 1.234 must not turn it into 1234.
    expect(sanitizeAmountInput("1.234,", 18, "1.234")).toBe("1.234")
  })
})

const paste = (text: string, decimals = 18, previous = "") =>
  sanitizeAmountInput(text, decimals, previous, { pasted: true })

describe("sanitizeAmountInput with pasted text", () => {
  it("reads grouped amounts in either convention", () => {
    expect(paste("1,234.56")).toBe("1234.56")
    expect(paste("1,234,567")).toBe("1234567")
    expect(paste("1.234.567,89")).toBe("1234567.89")
    expect(paste("1 234,56")).toBe("1234.56")
    expect(paste("1\u202f234,56")).toBe("1234.56")
    expect(paste("1'234.56")).toBe("1234.56")
  })

  it("keeps a single mark as the decimal mark, so an amount is never read 1,000 times larger", () => {
    expect(paste("1,234")).toBe("1.234")
    expect(paste("1.234")).toBe("1.234")
  })

  it("drops a currency sign or a token symbol around the number", () => {
    expect(paste("$1,234.56")).toBe("1234.56")
    expect(paste("2.5 ETH")).toBe("2.5")
    expect(paste("50 1INCH")).toBe("50")
    expect(paste("1,234.56 USDC.e")).toBe("1234.56")
    expect(paste("USDC 1 234,56")).toBe("1234.56")
    expect(paste("١٬٢٣٤٫٥٠")).toBe("1234.50")
    expect(paste("  0.75\n")).toBe("0.75")
  })

  it("cuts extra decimals instead of refusing the paste", () => {
    expect(paste("0.1234567", 6)).toBe("0.123456")
    expect(paste("12.7", 0)).toBe("12")
  })

  it("keeps the previous value for text that is not one amount", () => {
    expect(paste("1e18", 18, "5")).toBe("5")
    expect(paste("-5", 18, "5")).toBe("5")
    expect(paste("1.2.3", 18, "5")).toBe("5")
    expect(paste("0x8a3f1e7c29B04D6C5e0A91bf7d24C6E3A5F0B19d", 18, "5")).toBe("5")
  })
})
