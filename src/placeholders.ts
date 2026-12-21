import { JSONContent } from "@tiptap/react"
import { OCDocument } from "./models"
import { isSpace, PageField, setIn } from "./pageFields"
import { getRunTexts, PageStream } from "./pageText"
import type { PreviewPage } from "./typstClient"

/**
 * Empty fields have no text on the page, so there is nothing to click on.
 * Like in Word's templates, the preview shows a gray text in their place. It
 * only exists in the copy of the document that is drawn, and is never saved,
 * exported or sent anywhere.
 */

export interface Placeholder {
  key: string
  // The letters of the text, without spaces.
  letters: string
}

/** The place of a placeholder in the stream, up to and without `end`. */
export interface PlaceholderPlace {
  key: string
  start: number
  end: number
}

const TITLE_TEXT = "כותרת המסמך"
const GENERAL_TEXT = "הקלידו כאן"
// Longer labels usually repeat a question that the page already shows.
const MAX_LABEL_LENGTH = 16

// Many fields show the same text, so an invisible number tells which is which.
const ZERO = "\u200c"
const ONE = "\u200d"
const PREFIX = ONE + ONE + ONE + ZERO
const BITS = 10
const MARK = new RegExp(`${PREFIX}([${ZERO}${ONE}]{${BITS}})`, "g")

// An empty paragraph takes no place on the page. The one with the caret gets a
// space, so that the caret is exactly where the next letter will be.
const CARET_LINE = ONE.repeat(5) + ZERO + "\u00a0"

const mark = (index: number) =>
  PREFIX +
  [...index.toString(2).padStart(BITS, "0")]
    .map((bit) => (bit === "1" ? ONE : ZERO))
    .join("")

const isRichTextEmpty = (node: JSONContent): boolean =>
  node.type !== "image" &&
  (node.text ?? "").trim() === "" &&
  (node.content ?? []).every(isRichTextEmpty)

const parse = (value: string): JSONContent | undefined => {
  try {
    const content = JSON.parse(value)
    return content && typeof content === "object" ? content : undefined
  } catch (ignored) {
    return undefined
  }
}

export const isFieldEmpty = (field: PageField) => {
  if (field.kind !== "parameter") {
    return field.blocks.length === 0
  }
  const value: string = field.value ?? ""
  const content = field.parameter?.isTypst ? parse(value) : undefined
  return content ? isRichTextEmpty(content) : value.trim() === ""
}

/** Fields that are typed on the page, and aren't chosen or uploaded. */
export const isTyped = ({ kind, parameter }: PageField) =>
  kind === "title" || (kind === "parameter" && !parameter?.isImage)

const getText = ({ kind, parameter }: PageField) =>
  kind === "title"
    ? TITLE_TEXT
    : parameter!.label.length <= MAX_LABEL_LENGTH
      ? parameter!.label
      : GENERAL_TEXT

/** Puts the text in the first empty paragraph, so that lists stay lists. */
const fillRichText = (value: string, text: string) => {
  const node = { type: "text", text }
  let filled = false
  const fill = (content: JSONContent): JSONContent => {
    if (filled) {
      return content
    }
    if (content.type === "paragraph") {
      filled = true
      return { ...content, content: [node] }
    }
    return content.content
      ? { ...content, content: content.content.map(fill) }
      : content
  }
  const content = parse(value)
  const result = content && fill(content)
  return JSON.stringify(
    filled
      ? result
      : { type: "doc", content: [{ type: "paragraph", content: [node] }] },
  )
}

/** A paragraph of a field that has no text yet, by its number in the field. */
export interface EmptyLine {
  key: string
  index: number
}

const TEXT_BLOCKS = ["paragraph", "heading", "codeBlock"]

const fillLine = (value: string, index: number) => {
  let count = 0
  const fill = (content: JSONContent): JSONContent =>
    TEXT_BLOCKS.includes(content.type ?? "")
      ? count++ === index
        ? { ...content, content: [{ type: "text", text: CARET_LINE }] }
        : content
      : content.content
        ? { ...content, content: content.content.map(fill) }
        : content
  const content = parse(value)
  return content ? JSON.stringify(fill(content)) : value
}

/** The run of letters on the pages that only shows where the caret is. */
export const findCaretLine = (pages: PreviewPage[]) => {
  for (let page = 0; page < pages.length; page++) {
    const run = getRunTexts(pages[page]).findIndex((text) =>
      text.includes(CARET_LINE),
    )
    if (run !== -1) {
      return { page, run }
    }
  }
  return undefined
}

/**
 * @param shown which of the empty fields get a placeholder
 * @returns the document to draw, which is the same one when nothing is empty
 */
export const fillPlaceholders = (
  document: OCDocument,
  fields: PageField[],
  shown: (field: PageField) => boolean,
  emptyLine?: EmptyLine,
) => {
  const placeholders: Placeholder[] = []
  let filled = document
  for (const field of fields) {
    if (
      field.key === emptyLine?.key &&
      field.parameter?.isTypst &&
      !isFieldEmpty(field)
    ) {
      filled = {
        ...filled,
        parameters: setIn(
          filled.parameters,
          field.path,
          fillLine(field.value, emptyLine.index),
        ),
      }
      continue
    }
    if (
      placeholders.length >= 1 << BITS ||
      !isTyped(field) ||
      field.parameter?.isData ||
      !isFieldEmpty(field) ||
      !shown(field)
    ) {
      continue
    }
    const text = getText(field)
    const marked = mark(placeholders.length) + text
    placeholders.push({
      key: field.key,
      letters: [...text].filter((c) => !isSpace(c)).join(""),
    })
    filled =
      field.kind === "title"
        ? { ...filled, title: marked }
        : {
            ...filled,
            parameters: setIn(
              filled.parameters,
              field.path,
              field.parameter!.isTypst
                ? fillRichText(field.value ?? "", marked)
                : marked,
            ),
          }
  }
  return { document: filled, placeholders }
}

/** Finds the placeholders on the pages. Some templates repeat a field. */
export const findPlaceholders = (
  pages: PreviewPage[],
  stream: PageStream,
  placeholders: Placeholder[],
): PlaceholderPlace[] => {
  if (placeholders.length === 0) {
    return []
  }
  const places: PlaceholderPlace[] = []
  pages.forEach((page, index) => {
    const text = getRunTexts(page).join("")
    let letters = 0
    let read = 0
    for (const match of text.matchAll(MARK)) {
      for (; read < match.index; read++) {
        if (!isSpace(text[read])) {
          letters++
        }
      }
      const number = [...match[1]].reduce(
        (sum, bit) => sum * 2 + (bit === ONE ? 1 : 0),
        0,
      )
      const placeholder = placeholders[number]
      if (!placeholder) {
        continue
      }
      // A template may show only a part of it, like a first name.
      const start = stream.pageStarts[index] + letters
      let length = 0
      while (
        length < placeholder.letters.length &&
        stream.text[start + length] === placeholder.letters[length]
      ) {
        length++
      }
      if (length > 0) {
        places.push({ key: placeholder.key, start, end: start + length })
      }
    }
  })
  return places
}
