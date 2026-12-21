import { JSONContent } from "@tiptap/react"
import { getDateParts } from "./dates"
import { OCDocument } from "./models"
import { TemplateParameter } from "./typst"

/**
 * Finds which of the document's fields a piece of text on the page came from,
 * so that it can be edited there. Templates lay text out in any way they want,
 * so the text itself is what tells, with all of its spaces ignored.
 */

export interface PageField {
  key: string
  label: string
  kind: "title" | "secretness" | "date" | "to" | "da" | "parameter"
  // Only for parameters, which may be nested: ["sections", 0, "description"].
  path: (string | number)[]
  parameter?: TemplateParameter
  value?: any
  // The field's paragraphs, without spaces.
  blocks: string[]
}

export interface FieldMatch {
  field: PageField
  // The field's place on the page, as a range in the page's text.
  start: number
  end: number
  // How many letters of the field come before the place that was pointed at.
  offset: number
}

const SPACE = /[\s\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/
export const isSpace = (c: string) => SPACE.test(c)
export const withoutSpaces = (s: string) =>
  s.replace(new RegExp(SPACE, "g"), "")

// Long documents are slow to read, and usually only one field changes at once.
const blocksCache = new Map<string, string[]>()

const getRichTextBlocks = (value: string) => {
  let blocks = blocksCache.get(value)
  if (!blocks) {
    if (blocksCache.size > 100) {
      blocksCache.clear()
    }
    blocks = readRichTextBlocks(value).map(withoutSpaces)
    blocksCache.set(value, blocks)
  }
  return blocks
}

const readRichTextBlocks = (value: string) => {
  let content: JSONContent
  try {
    content = JSON.parse(value)
  } catch (ignored) {
    return [value]
  }
  const blocks: string[] = []
  const visit = (node: JSONContent) => {
    if (node.content?.some((child) => child.type === "text")) {
      blocks.push(node.content.map((child) => child.text ?? "").join(""))
    } else {
      node.content?.forEach(visit)
    }
  }
  if (content && typeof content === "object") {
    visit(content)
  }
  return blocks
}

export const getPageFields = (
  document: OCDocument,
  parameters: TemplateParameter[],
): PageField[] => {
  const fields: PageField[] = []
  const add = (field: Omit<PageField, "blocks">, texts: string[]) =>
    fields.push({
      ...field,
      blocks: texts.map(withoutSpaces).filter((text) => text !== ""),
    })

  const dates = getDateParts(document)
  add({ key: "document/title", label: "הנדון", kind: "title", path: [] }, [
    document.title ?? "",
  ])
  add(
    { key: "document/to", label: "אל", kind: "to", path: [] },
    document.to ?? [],
  )
  add(
    { key: "document/da", label: "דע", kind: "da", path: [] },
    document.da ?? [],
  )
  add(
    { key: "document/date", label: "תאריך", kind: "date", path: [] },
    dates ? [dates.hebdate.join(""), dates.engdate.join("")] : [],
  )
  add(
    {
      key: "document/secretness",
      label: "רמת סיווג",
      kind: "secretness",
      path: [],
    },
    [document.secretness ?? 'בלמ"ס'],
  )

  const addParameters = (
    parameters: TemplateParameter[],
    values: Record<string, any>,
    path: (string | number)[],
    prefix: string,
  ) => {
    for (const parameter of parameters) {
      const value = values?.[parameter.name]
      const fieldPath = [...path, parameter.name]
      if (parameter.variadic) {
        if (Array.isArray(value)) {
          value.forEach((item, i) =>
            addParameters(
              parameter.children ?? [],
              item,
              [...fieldPath, i],
              `${prefix}${parameter.label} ${i + 1} - `,
            ),
          )
        }
        continue
      }
      const text = typeof value === "string" ? value : ""
      add(
        {
          key: "parameter/" + fieldPath.join("/"),
          label: prefix + parameter.label,
          kind: "parameter",
          path: fieldPath,
          parameter,
          value: text,
        },
        parameter.isTypst ? getRichTextBlocks(text) : text.split("\n"),
      )
    }
  }
  addParameters(parameters, document.parameters ?? {}, [], "")
  return fields
}

/** Returns a copy of `target` with a new value in the given path. */
export const setIn = (
  target: any,
  [key, ...rest]: (string | number)[],
  value: any,
): any => {
  const copy: any = Array.isArray(target)
    ? [...target]
    : !target && typeof key === "number"
      ? []
      : { ...target }
  copy[key] = rest.length === 0 ? value : setIn(copy[key], rest, value)
  return copy
}

// Part of a paragraph is enough when it's long, since it may continue on the
// next page. Short parts are probably the template's own text.
const MIN_PARTIAL_MATCH = 15
// What may come between paragraphs, like "א." or "(12)".
const MAX_NUMBERING = 6

const countOccurrences = (text: string, part: string, before: number) => {
  let count = 0
  for (
    let i = text.indexOf(part);
    i !== -1 && i < before;
    i = text.indexOf(part, i + part.length)
  ) {
    count++
  }
  return count
}

/**
 * @param page the page's text
 * @param previousPages the text of the pages before it
 * @param at the place in the page's text that was pointed at
 */
export const findField = (
  fields: PageField[],
  page: string,
  previousPages: () => string,
  at: number,
): FieldMatch | undefined => {
  let best: {
    field: PageField
    block: number
    start: number
    length: number
  }[] = []
  for (const field of fields) {
    field.blocks.forEach((text, block) => {
      for (let i = text.indexOf(page[at]); i !== -1; ) {
        let left = 0
        while (
          left < i &&
          left < at &&
          text[i - left - 1] === page[at - left - 1]
        ) {
          left++
        }
        let right = 1
        while (
          i + right < text.length &&
          at + right < page.length &&
          text[i + right] === page[at + right]
        ) {
          right++
        }
        const length = left + right
        const accepted = length === text.length || length >= MIN_PARTIAL_MATCH
        if (accepted && length >= (best[0]?.length ?? 0)) {
          if (length > (best[0]?.length ?? 0)) {
            best = []
          }
          best.push({ field, block, start: i - left, length })
        }
        i = text.indexOf(page[at], i + right)
      }
    })
  }
  if (best.length === 0) {
    return
  }

  // When several fields have the same text, they appear in the same order.
  let match = best[0]
  if (best.length > 1) {
    const { field, block, start, length } = match
    const text = field.blocks[block].slice(start, start + length)
    const nth =
      countOccurrences(previousPages(), text, Infinity) +
      countOccurrences(page, text, at - length + 1)
    match = best[Math.min(nth, best.length - 1)]
  }

  const { field, block } = match
  const blockText = field.blocks[block]
  const at0 = (() => {
    // The pointed letter's place inside the matched part.
    const part = blockText.slice(match.start, match.start + match.length)
    for (let i = at; i > at - match.length && i >= 0; i--) {
      if (page.startsWith(part, i)) {
        return i
      }
    }
    return at
  })()

  let start = at0
  for (let i = block - 1; i >= 0; i--) {
    const text = field.blocks[i]
    const found = page.lastIndexOf(text, start - text.length)
    if (found === -1 || start - (found + text.length) > MAX_NUMBERING) {
      break
    }
    start = found
  }
  let end = at0 + match.length
  for (let i = block + 1; i < field.blocks.length; i++) {
    const text = field.blocks[i]
    const found = page.indexOf(text, end)
    if (found === -1 || found - end > MAX_NUMBERING) {
      break
    }
    end = found + text.length
  }

  return {
    field,
    start,
    end,
    offset:
      field.blocks.slice(0, block).join("").length + match.start + (at - at0),
  }
}
