/** A stretch of text that looks the same all along. */
export interface ChatTextPiece {
  text: string
  bold?: boolean
  italic?: boolean
  code?: boolean
}

export type ChatTextBlock =
  | { type: "paragraph" | "heading"; pieces: ChatTextPiece[] }
  | { type: "list"; ordered: boolean; start: number; items: ChatTextPiece[][] }

const BULLET = /^\s*[-*•]\s+(.*)$/
const NUMBER = /^\s*(\d{1,4})[.)]\s+(.*)$/
const HEADING = /^#{1,6}\s+(.*?)\s*#*$/
// A list or a heading of which only the mark has arrived.
const BARE_MARK = /(?:^|\n)[ \t]*(?:[-*•]|\d{1,4}[.)]?|#{1,6})[ \t]*$/

// In order: an escaped mark, bold, code, a link, italic. Italic wants its stars against the words, so
// "5 * 3 * 2" stays a sum.
const MARKS =
  /\\([!-/:-@[-`{-~])|\*\*([^\s*](?:.*?[^\s])?)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*((?!\s)(?:\\[\s\S]|[^*\\])*?(?:\\\S|[^\s*\\]))\*/g

// "\\$20": the slash says the next mark is only itself.
const ESCAPED = /\\([!-/:-@[-`{-~])/g

/**
 * Reads the light marks language models write with: paragraphs, lists, headings, **bold**, *italic* and
 * `code`. It gives back text and never markup, so nothing a model says can become part of the page. A link
 * becomes its words and its address, in full and not to press: people see where it goes and decide.
 *
 * With `open`, more text is on its way, and a mark that has no end yet counts already.
 */
export function readChatText(text: string, { open = false }: { open?: boolean } = {}): ChatTextBlock[] {
  type Draft =
    | { type: "paragraph" | "heading"; text: string }
    | { type: "list"; ordered: boolean; start: number; items: string[] }
  const drafts: Draft[] = []
  let gap = true

  const whole = text.replace(/\r\n?/g, "\n")
  for (const line of (open ? whole.replace(BARE_MARK, "") : whole).split("\n")) {
    if (line.trim() === "") {
      gap = true
      continue
    }
    // The fence around a block of code. What is in it reads as text.
    if (/^\s*```/.test(line)) continue
    const last = drafts[drafts.length - 1]
    const heading = HEADING.exec(line)
    const number = NUMBER.exec(line)
    const bullet = number ? null : BULLET.exec(line)
    if (heading) {
      drafts.push({ type: "heading", text: heading[1] })
      gap = true
      continue
    }
    if (number || bullet) {
      const item = number ? number[2] : (bullet?.[1] ?? "")
      const ordered = number !== null
      // An empty line between two items doesn't end their list.
      if (last?.type === "list" && last.ordered === ordered) last.items.push(item)
      else drafts.push({ type: "list", ordered, start: number ? Number(number[1]) : 1, items: [item] })
    } else if (last?.type === "list" && (!gap || /^\s{2,}/.test(line))) {
      last.items[last.items.length - 1] += `\n${line.trim()}`
    } else if (last?.type === "paragraph" && !gap) {
      last.text += `\n${line.trim()}`
    } else {
      drafts.push({ type: "paragraph", text: line.trim() })
    }
    gap = false
  }

  return drafts.map((draft, index) => {
    const ends = open && index === drafts.length - 1
    if (draft.type !== "list") return { type: draft.type, pieces: readPieces(draft.text, ends) }
    const { ordered, start, items } = draft
    return {
      type: "list",
      ordered,
      start,
      items: items.map((item, at) => readPieces(item, ends && at === items.length - 1)),
    }
  })
}

/** The same text without its marks, on one line per block: to be read out or copied. */
export function plainChatText(text: string): string {
  return readChatText(text)
    .map((block) =>
      block.type === "list"
        ? block.items.map((item, at) => (block.ordered ? `${block.start + at}. ` : "") + join(item)).join("\n")
        : join(block.pieces)
    )
    .join("\n")
}

function join(pieces: ChatTextPiece[]) {
  return pieces.map((piece) => piece.text).join("")
}

function readPieces(text: string, open: boolean): ChatTextPiece[] {
  const pieces: ChatTextPiece[] = []
  const add = (words: string, look: Omit<ChatTextPiece, "text"> = {}) => {
    const plain = look.code ? words : words.replace(ESCAPED, "$1")
    if (plain) pieces.push({ text: plain, ...look })
  }
  // Of the two stars that end a bold, one has arrived: on its own it would make the words italic.
  const half = open && /[^*]\*$/.test(text) && text.split("**").length % 2 === 0
  const source = half ? text.slice(0, -1) : text
  let at = 0
  for (const match of source.matchAll(MARKS)) {
    const [all, escaped, bold, code, label, address, italic] = match
    // Left where it is: `add` takes the slash off.
    if (escaped) continue
    add(source.slice(at, match.index))
    at = match.index + all.length
    if (bold) add(bold, { bold: true })
    else if (code) add(code, { code: true })
    else if (label) add(label === address ? address : `${label} (${address})`)
    else add(italic, { italic: true })
  }
  const rest = source.slice(at)
  if (!open) {
    add(rest)
    return pieces
  }
  // A mark that opened and hasn't closed yet: its words already look the part, and it doesn't show itself.
  const opened = /^((?:\\[\s\S]|[^\\])*?)(\*\*|`)([^\s*`][\s\S]*)$/.exec(rest)
  if (opened) {
    add(opened[1])
    if (opened[2] === "`") add(opened[3], { code: true })
    else add(opened[3].replace(/[*\\]+$/, ""), { bold: true })
  } else {
    add(rest.replace(/[*`\\]+$/, ""))
  }
  return pieces
}
