import { describe, expect, it } from "vitest"
import { findMatches, findMatchFrom } from "./pageFind"
import { buildStream } from "./pageText"
import type { PreviewPage } from "./typstClient"

const run = (text: string) =>
  `<g class="typst-text"><use/><foreignObject><div class="tsel">${text}</div></foreignObject></g>`

/** Pages as they are drawn: every run of letters has its text. */
const pages = (...texts: string[][]) =>
  buildStream(
    texts.map(
      (runs) =>
        ({
          svg: runs.map(run).join(""),
          width: 596,
          height: 842,
        }) as PreviewPage,
    ),
  )

/** The letters that were found, as they are on the pages. */
const found = (stream: ReturnType<typeof pages>, query: string) =>
  findMatches(stream, query).map(({ start, length }) =>
    stream.text.slice(start, start + length),
  )

describe("findMatches", () => {
  it("finds every place of a word", () => {
    const stream = pages(["מנהיג הוא מי שמוביל, ומנהיג טוב מקשיב"])
    expect(found(stream, "מנהיג")).toEqual(["מנהיג", "מנהיג"])
  })

  it("finds nothing for nothing", () => {
    const stream = pages(["טקסט"])
    expect(findMatches(stream, "")).toEqual([])
    expect(findMatches(stream, "   ")).toEqual([])
  })

  it("finds words that have a space between them", () => {
    const stream = pages(["בית הספר לקצינים"])
    expect(found(stream, "הספר לקצינים")).toEqual(["הספרלקצינים"])
    expect(found(stream, "  הספר   לקצינים ")).toEqual(["הספרלקצינים"])
  })

  it("doesn't join two words into one", () => {
    const stream = pages(["גדול בית"])
    expect(found(stream, "לב")).toEqual([])
    expect(found(stream, "ל ב")).toEqual(["לב"])
  })

  it("doesn't split a word in two", () => {
    const stream = pages(["שלום"])
    expect(found(stream, "של ום")).toEqual([])
  })

  it("finds words over the end of a line", () => {
    const stream = pages(["מנהיג הוא ", "מי שמוביל"])
    expect(found(stream, "הוא מי")).toEqual(["הואמי"])
    expect(found(stream, "הואמי")).toEqual([])
  })

  it("finds a word that is partly bold, and words that are spread apart", () => {
    const stream = pages(["חצי ", "מו", "דגש", "בית", "הספר"])
    expect(found(stream, "מודגש")).toEqual(["מודגש"])
    expect(found(stream, "בית הספר")).toEqual(["ביתהספר"])
  })

  it("finds words over the end of a page", () => {
    const stream = pages(["סוף העמוד "], ["ותחילת הבא"])
    const [match] = findMatches(stream, "העמוד ותחילת")
    expect(match).toEqual({ start: 3, length: 11 })
  })

  it("doesn't care how quotes and capitals are typed", () => {
    const stream = pages(["בלמ״ס, לפי Bass ורס״ן"])
    expect(found(stream, 'בלמ"ס')).toEqual(["בלמ״ס"])
    expect(found(stream, "bass")).toEqual(["Bass"])
    expect(found(stream, "רס״ן")).toEqual(["רס״ן"])
  })

  it("skips the marks without a width", () => {
    const stream = pages(["\u200d\u200cכותרת\u200f ארוכה"])
    expect(found(stream, "כותרת ארוכה")).toEqual(["כותרתארוכה"])
    expect(found(stream, "כות")).toEqual(["כות"])
  })

  it("counts places that don't cover each other", () => {
    const stream = pages(["אאאא"])
    expect(findMatches(stream, "אא")).toHaveLength(2)
  })
})

describe("findMatchFrom", () => {
  const matches = [
    { start: 3, length: 2 },
    { start: 10, length: 2 },
  ]

  it("starts from where the reader is", () => {
    expect(findMatchFrom(matches, 0)).toBe(0)
    expect(findMatchFrom(matches, 4)).toBe(1)
    expect(findMatchFrom(matches, 10)).toBe(1)
  })

  it("goes back to the first one after the last", () => {
    expect(findMatchFrom(matches, 11)).toBe(0)
  })
})
