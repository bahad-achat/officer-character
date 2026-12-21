import JSZip from "jszip"
import type { OCDocument } from "../models"
import { readOriginal } from "./original"

/**
 * Writes into a Word file what the library that reads it ignores, in a way that
 * it does pass on: which paragraphs are inside an item of a list, which are on
 * the left, and how wide the pictures are.
 */

// The styles of paragraphs that are added around what an item of a list holds
// besides its own text, with the level of the item.
export const ITEM_CONTENT_START = "oc-item-start-"
export const ITEM_CONTENT_END = "oc-item-end"
// Between two lists that are one after the other, and each has its own numbers.
export const LIST_BREAK = "oc-list-break"
export const LEFT_ALIGNED = "oc-left"
// Instead of the description of a picture: its width, in percents of the text's.
export const WIDTH_MARK = "oc-width:"
export const MAX_LEVELS = 9

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
const DRAWING =
  "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
const EMU_PER_TWIP = 635
// A4 with margins of an inch, when the file doesn't say.
const DEFAULT_TEXT_WIDTH = 9026
const MAX_STYLE_DEPTH = 20

const child = (element: Element | undefined, name: string) =>
  element &&
  [...element.children].find(
    (child) => child.namespaceURI === W && child.localName === name,
  )

const attribute = (element: Element | undefined, name: string) =>
  element?.getAttributeNS(W, name) ?? undefined

const isOn = (element: Element) =>
  !["0", "false", "off"].includes(attribute(element, "val") ?? "")

interface ParagraphProperties {
  isBidi?: boolean
  alignment?: string
  indent?: number
  // "0" is how a paragraph says that it isn't in the list of its style.
  list?: string
  level?: number
}

const readProperties = (properties: Element | undefined) => {
  const bidi = child(properties, "bidi")
  const indent = child(properties, "ind")
  const numbering = child(properties, "numPr")
  const start = attribute(indent, "start") ?? attribute(indent, "left")
  const level = attribute(child(numbering, "ilvl"), "val")
  const result: ParagraphProperties = {
    isBidi: bidi && isOn(bidi),
    alignment: attribute(child(properties, "jc"), "val"),
    indent: start === undefined ? undefined : Number(start),
    list: attribute(child(numbering, "numId"), "val"),
    level: level === undefined ? undefined : Number(level),
  }
  // Only what the paragraph says itself replaces what its style says.
  return Object.fromEntries(
    Object.entries(result).filter(([, value]) => value !== undefined),
  ) as ParagraphProperties
}

const parse = async (zip: JSZip, path: string) => {
  const text = await zip.file(path)?.async("string")
  return text === undefined
    ? undefined
    : new DOMParser().parseFromString(text, "application/xml")
}

const getElements = (parent: Document | Element | undefined, name: string) =>
  parent ? [...parent.getElementsByTagNameNS(W, name)] : []

/** Reads what the styles say about their paragraphs, with what they inherit. */
const readStyles = (styles: Document | undefined) => {
  const byId = new Map<
    string,
    { properties: ParagraphProperties; parent?: string }
  >()
  let defaultStyle: string | undefined
  for (const style of getElements(styles, "style")) {
    const id = attribute(style, "styleId")
    if (attribute(style, "type") !== "paragraph" || id === undefined) {
      continue
    }
    byId.set(id, {
      properties: readProperties(child(style, "pPr")),
      parent: attribute(child(style, "basedOn"), "val"),
    })
    if (["1", "true"].includes(attribute(style, "default") ?? "")) {
      defaultStyle = id
    }
  }
  return (id = defaultStyle): ParagraphProperties => {
    let result: ParagraphProperties = {}
    for (let depth = 0; id !== undefined && depth < MAX_STYLE_DEPTH; depth++) {
      const style = byId.get(id)
      result = { ...style?.properties, ...result }
      id = style?.parent
    }
    return result
  }
}

/** What the file says about the numbers of its lists. */
const readNumbering = (numbering: Document | undefined) => {
  const places = new Map<string, number[]>()
  const starts = new Map<string, string | undefined>()
  for (const list of getElements(numbering, "abstractNum")) {
    starts.set(
      attribute(list, "abstractNumId") ?? "",
      attribute(getElements(list, "start")[0], "val"),
    )
    places.set(
      attribute(list, "abstractNumId") ?? "",
      getElements(list, "lvl").map((level) => {
        const indent = child(child(level, "pPr"), "ind")
        const start = attribute(indent, "start") ?? attribute(indent, "left")
        return Number(start ?? 0) - Number(attribute(indent, "hanging") ?? 0)
      }),
    )
  }
  const lists = new Map(
    getElements(numbering, "num").map((list) => [
      attribute(list, "numId") ?? "",
      {
        definition: attribute(child(list, "abstractNumId"), "val") ?? "",
        start: attribute(getElements(list, "startOverride")[0], "val"),
      },
    ]),
  )
  return {
    /** The first number of the list, as a text. */
    getStart: (list: string) =>
      lists.get(list)?.start ??
      starts.get(lists.get(list)?.definition ?? "") ??
      "1",
    /** Where the number of an item is. */
    getNumberPlace: (list: string, level: number) =>
      places.get(lists.get(list)?.definition ?? "")?.[level] ?? 0,
    /** Lists with one definition go on counting together, unless one says no. */
    countsAlone: (list: string, previous: string) =>
      lists.get(list)?.start !== undefined ||
      lists.get(list)?.definition !== lists.get(previous)?.definition,
  }
}

type Numbering = ReturnType<typeof readNumbering>

interface Block {
  element: Element
  // Only of paragraphs.
  properties?: ParagraphProperties
  // Only of tables.
  tableIndent?: number
}

interface ItemContent {
  from: number
  to: number
  level: number
}

const isInList = ({ properties }: Block) =>
  properties?.list !== undefined && properties.list !== "0"

/**
 * Finds what is between two items of the same list, and what follows the last
 * one further in than its number. In Word the next item continues the numbers
 * after any of it, and here that only happens to what is inside of an item.
 */
const findItemContents = (
  blocks: Block[],
  getNumberPlace: (list: string, level: number) => number,
) => {
  const contents: ItemContent[] = []
  // The deepest of the levels whose number the block is further in than.
  const getLevel = (
    { properties }: Block,
    list: string,
    min: number,
    max: number,
  ) => {
    if (!properties) {
      // A table belongs to the item that it comes after.
      return max
    }
    for (let level = max; level > min; level--) {
      if ((properties.indent ?? 0) > getNumberPlace(list, level)) {
        return level
      }
    }
    return min
  }

  // The last item of every list that may still go on.
  const lastItems = new Map<string, { index: number; level: number }>()
  blocks.forEach((block, index) => {
    if (!isInList(block)) {
      return
    }
    const { list = "", level = 0 } = block.properties!
    const last = lastItems.get(list)
    if (last) {
      // Lists that started since are inside of the last item, and end with it.
      for (const [other, item] of lastItems) {
        if (item.index > last.index) {
          lastItems.delete(other)
        }
      }
      if (index > last.index + 1) {
        contents.push({
          from: last.index + 1,
          to: index - 1,
          level: getLevel(
            blocks[last.index + 1],
            list,
            Math.min(level, last.level),
            last.level,
          ),
        })
      }
    }
    lastItems.set(list, { index, level })
  })

  for (const [list, { index, level }] of lastItems) {
    let to = index
    const isInside = (block: Block | undefined) =>
      !!block &&
      !isInList(block) &&
      (block.properties?.indent ?? block.tableIndent ?? 0) >
        getNumberPlace(list, 0)
    while (isInside(blocks[to + 1])) {
      to++
    }
    if (to > index) {
      contents.push({
        from: index + 1,
        to,
        level: getLevel(blocks[index + 1], list, 0, level),
      })
    }
  }
  return contents
}

const HEBREW = /[\u0590-\u06ff]/
const LATIN = /[a-z]/i

const isOnTheLeft = (
  { isBidi, alignment }: ParagraphProperties,
  text: string,
) =>
  isBidi
    ? // Word names the sides of these paragraphs by where they would be in
      // English.
      alignment === "right" || alignment === "end"
    : // Without knowing the direction for sure, only what is clearly English.
      [undefined, "left", "start"].includes(alignment) &&
      LATIN.test(text) &&
      !HEBREW.test(text)

const prepareDocument = (
  document: Document,
  getStyle: (id?: string) => ParagraphProperties,
  { getNumberPlace, countsAlone, getStart }: Numbering,
) => {
  const createMarker = (style: string, text = "-") => {
    const create = (name: string) => document.createElementNS(W, `w:${name}`)
    const paragraph = create("p")
    const properties = paragraph.appendChild(create("pPr"))
    properties.appendChild(create("pStyle")).setAttributeNS(W, "w:val", style)
    // An empty paragraph would be left out.
    paragraph.appendChild(create("r")).appendChild(create("t")).textContent =
      text
    return paragraph
  }

  const read = (paragraph: Element) => {
    const own = child(paragraph, "pPr")
    const style = attribute(child(own, "pStyle"), "val")
    return { ...getStyle(style), ...readProperties(own) }
  }

  for (const paragraph of getElements(document, "p")) {
    if (isOnTheLeft(read(paragraph), paragraph.textContent ?? "")) {
      const properties =
        child(paragraph, "pPr") ??
        paragraph.insertBefore(
          document.createElementNS(W, "w:pPr"),
          paragraph.firstChild,
        )
      const alignment =
        child(properties, "jc") ??
        properties.appendChild(document.createElementNS(W, "w:jc"))
      alignment.setAttributeNS(W, "w:val", LEFT_ALIGNED)
    }
  }

  // The text itself, and every cell of a table, have lists of their own.
  const containers = [
    ...getElements(document, "body"),
    ...getElements(document, "tc"),
  ]
  for (const container of containers) {
    const blocks: Block[] = [...container.children]
      .filter(
        ({ namespaceURI, localName }) =>
          namespaceURI === W && localName !== "sectPr" && localName !== "tcPr",
      )
      .map((element) => ({
        element,
        properties: element.localName === "p" ? read(element) : undefined,
        tableIndent:
          element.localName === "tbl"
            ? Number(attribute(child(child(element, "tblPr"), "tblInd"), "w"))
            : undefined,
      }))
    const contents = findItemContents(blocks, getNumberPlace)
    // The reader makes one list of items that follow each other. A list that
    // is inside of an item is already apart.
    const nested = new Set(contents.map(({ from }) => from))
    const seen = new Set<string>()
    blocks.forEach((block, index) => {
      const list = isInList(block) ? block.properties!.list! : undefined
      const previous = blocks[index - 1]
      if (
        list !== undefined &&
        !seen.has(list) &&
        !nested.has(index) &&
        previous &&
        isInList(previous) &&
        countsAlone(list, previous.properties!.list!)
      ) {
        // Its text is the number that the list starts with.
        block.element.before(createMarker(LIST_BREAK, getStart(list)))
      }
      if (list !== undefined) {
        seen.add(list)
      }
    })
    // Those that are inside of others come after them, and get the closer place.
    for (const { from, to, level } of contents.sort(
      (a, b) => a.from - b.from,
    )) {
      const start = Math.min(level + 1, MAX_LEVELS)
      blocks[from].element.before(createMarker(ITEM_CONTENT_START + start))
      blocks[to].element.after(createMarker(ITEM_CONTENT_END))
    }
  }

  const [section] = getElements(document, "sectPr").slice(-1)
  const page = Number(attribute(child(section, "pgSz"), "w"))
  const margins = child(section, "pgMar")
  const textWidth =
    page -
    Number(attribute(margins, "left")) -
    Number(attribute(margins, "right"))
  for (const name of ["inline", "anchor"]) {
    for (const drawing of document.getElementsByTagNameNS(DRAWING, name)) {
      const [extent] = drawing.getElementsByTagNameNS(DRAWING, "extent")
      const [details] = drawing.getElementsByTagNameNS(DRAWING, "docPr")
      const width =
        Number(extent?.getAttribute("cx")) /
        EMU_PER_TWIP /
        (textWidth > 0 ? textWidth : DEFAULT_TEXT_WIDTH)
      if (details && width > 0) {
        details.setAttribute(
          "descr",
          WIDTH_MARK + Math.max(5, Math.min(100, Math.round(width * 100))),
        )
      }
    }
  }
}

export interface PreparedFile {
  file: ArrayBuffer
  // The document that the site made the file from, if it's still the same.
  original?: OCDocument
}

/** @returns the same file when it isn't built as expected */
export const prepareWordFile = async (
  file: ArrayBuffer,
): Promise<PreparedFile> => {
  try {
    const zip = await JSZip.loadAsync(file)
    const original = await readOriginal(zip).catch(() => undefined)
    const path = "word/document.xml"
    const document = await parse(zip, path)
    if (!document || document.getElementsByTagName("parsererror").length > 0) {
      return { file, original }
    }
    prepareDocument(
      document,
      readStyles(await parse(zip, "word/styles.xml")),
      readNumbering(await parse(zip, "word/numbering.xml")),
    )
    zip.file(path, new XMLSerializer().serializeToString(document))
    return { file: await zip.generateAsync({ type: "arraybuffer" }), original }
  } catch (e) {
    console.warn("Failed to prepare a Word file", e)
    return { file }
  }
}
