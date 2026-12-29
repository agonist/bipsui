import { describe, expect, it } from "vitest"

import { plainChatText, readChatText } from "./chat-text"

const pieces = (text: string, open = false) => {
  const [block] = readChatText(text, { open })
  return block.type === "list" ? block.items : block.pieces
}

describe("readChatText", () => {
  it("reads paragraphs, headings and both kinds of list", () => {
    expect(readChatText("## Food\nTwo shops:\n\n- Tesco\n- Aldi\n\nThen:\n\n3. Pay\n4. Sleep")).toEqual([
      { type: "heading", pieces: [{ text: "Food" }] },
      { type: "paragraph", pieces: [{ text: "Two shops:" }] },
      { type: "list", ordered: false, start: 1, items: [[{ text: "Tesco" }], [{ text: "Aldi" }]] },
      { type: "paragraph", pieces: [{ text: "Then:" }] },
      { type: "list", ordered: true, start: 3, items: [[{ text: "Pay" }], [{ text: "Sleep" }]] },
    ])
  })

  it("keeps a list whole across empty lines, and an item's second line in it", () => {
    expect(readChatText("1. One\n\n2. Two\n   more\n\n3. Three")).toMatchObject([
      { type: "list", items: [[{ text: "One" }], [{ text: "Two\nmore" }], [{ text: "Three" }]] },
    ])
  })

  it("reads bold, italic, code and what is escaped", () => {
    expect(pieces("You have **€3,771.16** in `GB29`, *not* \\*less\\*")).toEqual([
      { text: "You have " },
      { text: "€3,771.16", bold: true },
      { text: " in " },
      { text: "GB29", code: true },
      { text: ", " },
      { text: "not", italic: true },
      { text: " *less*" },
    ])
  })

  it("never shows the slash of an escaped mark, wherever it is", () => {
    expect(plainChatText("You sent **\\$20** and *\\$5\\* more*, so \\$25.")).toBe("You sent $20 and $5* more, so $25.")
    expect(plainChatText("**Not closed, \\*escaped\\* star")).toBe("**Not closed, *escaped* star")
    expect(plainChatText("In `C:\\$tmp`")).toBe("In C:\\$tmp")
    const half = readChatText("You sent **\\", { open: true })
    expect(JSON.stringify(half)).not.toContain("\\\\")
    expect(readChatText("**\\$2", { open: true })[0]).toMatchObject({ pieces: [{ text: "$2", bold: true }] })
  })

  it("leaves sums and lone marks alone", () => {
    expect(pieces("5 * 3 * 2 = 30, and 2 ** 8")).toEqual([{ text: "5 * 3 * 2 = 30, and 2 ** 8" }])
  })

  it("shows where a link goes, in full", () => {
    expect(plainChatText("See [your bank](https://evil.example/login).")).toBe(
      "See your bank (https://evil.example/login)."
    )
    expect(plainChatText("[https://a.example](https://a.example)")).toBe("https://a.example")
  })

  it("never drops or changes markup, and never makes any", () => {
    expect(pieces('<img src=x onerror="alert(1)">')).toEqual([{ text: '<img src=x onerror="alert(1)">' }])
  })

  describe("while more is on its way", () => {
    it("counts a mark that hasn't closed", () => {
      expect(pieces("You have **€3,7", true)).toEqual([{ text: "You have " }, { text: "€3,7", bold: true }])
      expect(pieces("You have **€3,7", false)).toEqual([{ text: "You have **€3,7" }])
      expect(pieces("Use `GB2", true)).toEqual([{ text: "Use " }, { text: "GB2", code: true }])
    })

    it("waits for the dot of a number that may start a list", () => {
      const one = readChatText("1. One", { open: true })
      expect(readChatText("1. One\n2", { open: true })).toEqual(one)
      expect(readChatText("1. One\n2.", { open: true })).toEqual(one)
      expect(plainChatText("You have\n20")).toBe("You have\n20")
    })

    it("hides a mark that has only just begun", () => {
      expect(pieces("You have **", true)).toEqual([{ text: "You have " }])
      expect(pieces("You have **bold*", true)).toEqual([{ text: "You have " }, { text: "bold", bold: true }])
      expect(readChatText("Shops:\n\n- ", { open: true })).toHaveLength(1)
      expect(readChatText("Shops:\n\n1.", { open: true })).toHaveLength(1)
    })
  })

  it("has nothing to say about nothing", () => {
    expect(readChatText("")).toEqual([])
    expect(readChatText(" \n\n ")).toEqual([])
  })
})

describe("plainChatText", () => {
  it("gives the words without their marks", () => {
    expect(plainChatText("**Two** shops:\n\n- Tesco\n- Aldi\n\n1. Pay")).toBe("Two shops:\nTesco\nAldi\n1. Pay")
  })
})
