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

export interface MarkedField {
  key: string
  // The letters of the gray text, when the field is empty.
  letters?: string
}

/** Where a field starts in the stream, and where its gray text ends. */
export interface FieldPlace {
  key: string
  start: number
  end?: number
}

const TITLE_TEXT = "כותרת המסמך"
const GENERAL_TEXT = "הקלידו כאן"
// Longer labels usually repeat a question that the page already shows.
const MAX_LABEL_LENGTH = 16

// The same text may be in many fields, and in the template as well, so in the
// preview every field starts with an invisible number that tells which it is.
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

export const isRichTextEmpty = (node: JSONContent): boolean =>
  node.type !== "image" &&
  (node.text ?? "").trim() === "" &&
  (node.content ?? []).every(isRichTextEmpty)

export const parseRichText = (value: string): JSONContent | undefined => {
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
  const content = field.parameter?.isTypst ? parseRichText(value) : undefined
  return content ? isRichTextEmpty(content) : value.trim() === ""
}

/** Whether there are no letters to click on, even if there are pictures. */
export const isFieldBlank = (field: PageField) =>
  field.blocks.length === 0 &&
  (isFieldEmpty(field) || !!parseRichText(field.value ?? ""))

/** Fields that are typed on the page, and aren't chosen or uploaded. */
export const isTyped = ({ kind, parameter }: PageField) =>
  kind === "title" ||
  (kind === "parameter" && !parameter?.isImage && !parameter?.options)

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
  const content = parseRichText(value)
  const result = content && fill(content)
  const paragraph = { type: "paragraph", content: [node] }
  return JSON.stringify(
    filled
      ? result
      : { type: "doc", content: [...(content?.content ?? []), paragraph] },
  )
}

/** Adds the number to the first letters of a text. */
const markRichText = (value: string, number: string) => {
  let marked = false
  const visit = (content: JSONContent): JSONContent => {
    if (marked) {
      return content
    }
    if (content.type === "text" && (content.text ?? "").trim() !== "") {
      marked = true
      return { ...content, text: number + content.text }
    }
    return content.content
      ? { ...content, content: content.content.map(visit) }
      : content
  }
  const content = parseRichText(value)
  const result = content && visit(content)
  // Without a format it's written in the language of the compiler.
  return marked ? JSON.stringify(result) : undefined
}

/**
 * A paragraph of a field that has no text yet, by its number in the field. In
 * a text without a format it's a line.
 */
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
  const content = parseRichText(value)
  return content ? JSON.stringify(fill(content)) : value
}

/** The same for a text without a format, where the lines are counted. */
const fillTextLine = (value: string, index: number) =>
  value
    .split("\n")
    .map((line, i) => (i === index && line === "" ? CARET_LINE : line))
    .join("\n")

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
 * @returns the document to draw, and its fields by their numbers
 */
export const markFields = (
  document: OCDocument,
  fields: PageField[],
  shown: (field: PageField) => boolean,
  emptyLine?: EmptyLine,
) => {
  const marked: MarkedField[] = []
  let filled = document
  const setValue = (field: PageField, value: string) => {
    filled =
      field.kind === "title"
        ? { ...filled, title: value }
        : {
            ...filled,
            parameters: setIn(filled.parameters, field.path, value),
          }
  }
  for (const field of fields) {
    if (!isTyped(field) || field.parameter?.isData) {
      continue
    }
    const isEmpty = isFieldBlank(field)
    const isRich = field.parameter?.isTypst
    let value: string =
      field.kind === "title" ? (document.title ?? "") : (field.value ?? "")
    // In an empty field the first line shows what to type there.
    const hasCaretLine =
      field.key === emptyLine?.key && (!isEmpty || emptyLine.index > 0)
    if (hasCaretLine) {
      value = isRich
        ? fillLine(value, emptyLine.index)
        : fillTextLine(value, emptyLine.index)
      setValue(field, value)
    }
    if (marked.length >= 1 << BITS || (isEmpty && !shown(field))) {
      continue
    }
    const number = mark(marked.length)
    if (isEmpty) {
      const text = getText(field)
      setValue(
        field,
        isRich
          ? fillRichText(value, number + text)
          : number +
              text +
              (hasCaretLine ? value.slice(value.indexOf("\n")) : ""),
      )
      marked.push({
        key: field.key,
        letters: [...text].filter((c) => !isSpace(c)).join(""),
      })
      continue
    }
    const markedValue = isRich ? markRichText(value, number) : number + value
    if (markedValue !== undefined) {
      setValue(field, markedValue)
      marked.push({ key: field.key })
    }
  }
  return { document: filled, marked }
}

/** Finds the fields on the pages. Some templates repeat a field. */
export const findFields = (
  pages: PreviewPage[],
  stream: PageStream,
  marked: MarkedField[],
): FieldPlace[] => {
  if (marked.length === 0) {
    return []
  }
  const places: FieldPlace[] = []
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
      const field = marked[number]
      if (!field) {
        continue
      }
      const start = stream.pageStarts[index] + letters
      if (field.letters === undefined) {
        places.push({ key: field.key, start })
        continue
      }
      // A template may show only a part of it, like a first name.
      let length = 0
      while (
        length < field.letters.length &&
        stream.text[start + length] === field.letters[length]
      ) {
        length++
      }
      if (length > 0) {
        places.push({ key: field.key, start, end: start + length })
      }
    }
  })
  return places
}
