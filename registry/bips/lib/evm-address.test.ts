import { describe, expect, test } from "vitest"

import { checkAddress, groupAddress, isLookalike, isSameAddress, toChecksumAddress } from "./evm-address"

// The examples in EIP-55 itself, then real tokens and a wallet.
const CHECKSUMMED = [
  "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed",
  "0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359",
  "0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB",
  "0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb",
  "0x52908400098527886E0F7030069857D2E4169EE7",
  "0x8617E340B3D01FA5F11F306F4090FD50E238070D",
  "0xde709f2102306220921060314715629080e2fb77",
  "0x27b1fdb04752bbc536007a920d24acb045561c26",
  "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
  "0x6B175474E89094C44Da98b954EedeAC495271d0F",
  "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
]

describe("toChecksumAddress", () => {
  test.each(CHECKSUMMED)("writes %s back from lowercase", (address) => {
    expect(toChecksumAddress(address.toLowerCase())).toBe(address)
  })

  test("refuses anything that isn't an address", () => {
    expect(() => toChecksumAddress("0x123")).toThrow("Not an address")
    expect(() => toChecksumAddress("mara.eth")).toThrow("Not an address")
  })
})

describe("checkAddress", () => {
  test("passes checksummed addresses, and ones in a single case", () => {
    for (const address of CHECKSUMMED) {
      expect(checkAddress(address)).toBe("valid")
      expect(checkAddress(address.toLowerCase())).toBe("valid")
      expect(checkAddress(`0x${address.slice(2).toUpperCase()}`)).toBe("valid")
    }
  })

  test("catches one wrong character, or one wrong capital", () => {
    expect(checkAddress("0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAee")).toBe("bad-checksum")
    expect(checkAddress("0x5AAeb6053F3E94C9b9A09f33669435E7Ef1BeAed")).toBe("bad-checksum")
  })

  test("tells an address being typed from something that can't be one", () => {
    expect(checkAddress("")).toBe("empty")
    expect(checkAddress("  ")).toBe("empty")
    expect(checkAddress("0")).toBe("incomplete")
    expect(checkAddress("0x")).toBe("incomplete")
    expect(checkAddress("0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAe")).toBe("incomplete")
    expect(checkAddress("0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAedd")).toBe("invalid")
    expect(checkAddress("0xzz")).toBe("invalid")
    expect(checkAddress("mara.eth")).toBe("invalid")
  })
})

describe("comparing addresses", () => {
  const known = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed"

  test("the same address in other capitals is the same", () => {
    expect(isSameAddress(known, known.toLowerCase())).toBe(true)
    expect(isLookalike(known, known.toLowerCase())).toBe(false)
  })

  test("another address with the same ends is a lookalike", () => {
    expect(isLookalike(`0x5aae${"1".repeat(32)}eaed`, known)).toBe(true)
    expect(isLookalike(`0x5aa${"0".repeat(34)}aed`, known)).toBe(true)
    expect(isLookalike(`0x5a0${"0".repeat(34)}aed`, known)).toBe(false)
    expect(isLookalike("0x5aa", known)).toBe(false)
  })

  test("groups in fours, with 0x on the first", () => {
    const groups = groupAddress(known)
    expect(groups).toHaveLength(10)
    expect(groups[0]).toBe("0x5aAe")
    expect(groups.at(-1)).toBe("eAed")
    expect(groups.join("")).toBe(known)
  })
})
