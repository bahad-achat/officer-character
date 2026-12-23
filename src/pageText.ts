import { Node as ProseMirrorNode } from "@tiptap/pm/model"
import { isSpace } from "./pageFields"
import type { PreviewPage } from "./typstClient"

/**
 * Editing on the page itself: the page is the document as it is printed, so
 * the text is typed into an editor that isn't seen, and the caret and the
 * selection are drawn on the letters of the page.
 *
 * Text offsets count every character of a field, with one between paragraphs.
 */

// ---- The text of the pages

/** The text of every run of letters on a page, in the order they're drawn. */
const runTexts = new WeakMap<PreviewPage, string[]>()
const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
}

const decode = (text: string) =>
  text.includes("&")
    ? text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (all, name: string) =>
        name[0] !== "#"
          ? (ENTITIES[name] ?? all)
          : String.fromCodePoint(
              name[1] === "x" || name[1] === "X"
                ? parseInt(name.slice(2), 16)
                : parseInt(name.slice(1), 10),
            ),
      )
    : text

const RUN = 'class="typst-text"'
const RUN_TEXT = 'class="tsel"'

/**
 * Reads the texts from the page as it came from the compiler, which is much
 * faster than parsing it: every run has its text in a "tsel" element.
 */
export const getRunTexts = (page: PreviewPage) => {
  let texts = runTexts.get(page)
  if (!texts) {
    texts = []
    const { svg } = page
    let at = svg.indexOf(RUN)
    while (at !== -1) {
      const next = svg.indexOf(RUN, at + RUN.length)
      const text = svg.indexOf(RUN_TEXT, at)
      if (text !== -1 && (next === -1 || text < next)) {
        const start = svg.indexOf(">", text) + 1
        texts.push(decode(svg.slice(start, svg.indexOf("<", start))))
      } else {
        texts.push("")
      }
      at = next
    }
    runTexts.set(page, texts)
  }
  return texts
}

/** All the letters of all the pages, without spaces. */
export interface PageStream {
  text: string
  // Where every page starts in the text.
  pageStarts: number[]
  pages: PageLetters[]
}

/** The letters of a page, and the run of every letter and its place in it. */
interface PageLetters {
  text: string
  run: Int32Array
  char: Int32Array
  // What is between every letter and the one before it.
  gap: Uint8Array
}

/** Between two letters: nothing, a space, or the start of another run. */
export const JOINED = 0
export const SPACED = 1
// Runs of one word follow each other, and so do words that are spread apart.
export const NEW_RUN = 2

// Not the marks without a width, which are inside of words as well.
const WHITESPACE = /\s/

// Pages that didn't change keep their letters, so only a changed page is read.
const pageLetters = new WeakMap<PreviewPage, PageLetters>()
const getPageLetters = (page: PreviewPage) => {
  let letters = pageLetters.get(page)
  if (!letters) {
    let text = ""
    const run: number[] = []
    const char: number[] = []
    const gap: number[] = []
    // A space at the end of a run is before the first letter of the next one.
    let spaced = false
    getRunTexts(page).forEach((runText, runIndex) => {
      let first = true
      for (let i = 0; i < runText.length; i++) {
        if (isSpace(runText[i])) {
          spaced ||= WHITESPACE.test(runText[i])
          continue
        }
        text += runText[i]
        run.push(runIndex)
        char.push(i)
        gap.push(spaced ? SPACED : first ? NEW_RUN : JOINED)
        spaced = false
        first = false
      }
    })
    letters = {
      text,
      run: Int32Array.from(run),
      char: Int32Array.from(char),
      gap: Uint8Array.from(gap),
    }
    pageLetters.set(page, letters)
  }
  return letters
}

export const buildStream = (pages: PreviewPage[]): PageStream => {
  const letters = pages.map(getPageLetters)
  const pageStarts: number[] = []
  let length = 0
  for (const page of letters) {
    pageStarts.push(length)
    length += page.text.length
  }
  return {
    text: letters.map((page) => page.text).join(""),
    pageStarts,
    pages: letters,
  }
}

/** The page of a letter of the stream, its run, and its place in the run. */
export const locate = (stream: PageStream, place: number) => {
  let low = 0
  let high = stream.pageStarts.length - 1
  while (low < high) {
    const middle = (low + high + 1) >> 1
    if (stream.pageStarts[middle] <= place) {
      low = middle
    } else {
      high = middle - 1
    }
  }
  const index = place - stream.pageStarts[low]
  const page = stream.pages[low]
  return { page: low, run: page.run[index], char: page.char[index] }
}

// ---- Matching a field to the pages

/** The letters that are last in their paragraph. */
export const getParagraphEnds = (text: string, offsets: number[]) => {
  const ends = new Set<number>()
  offsets.forEach((offset, letter) => {
    const next = offsets[letter + 1]
    if (next === undefined || text.slice(offset, next).includes("\n")) {
      ends.add(letter)
    }
  })
  return ends
}

/** The places of the letters of a text that aren't spaces. */
export const letterOffsets = (text: string) => {
  const offsets: number[] = []
  for (let i = 0; i < text.length; i++) {
    if (!isSpace(text[i])) {
      offsets.push(i)
    }
  }
  return offsets
}

const RESYNC_AHEAD = 400
const RESYNC_LENGTH = 6
// Fewer letters than this may be anywhere, and tell nothing.
const MIN_PART_AHEAD = 3
const START_LENGTH = 5
const MAX_START_DISTANCE = 40

/**
 * Finds every letter of a field on the pages. The template may add its own
 * text between the field's paragraphs (like numbers), and pages break it with
 * their headers, so the field is followed letter by letter.
 *
 * @param letters the field's letters, without spaces
 * @param near where the field probably starts in the stream
 * @param paragraphEnds the letters that end a paragraph
 * @returns for every letter, its place in the stream, or -1
 */
export const alignField = (
  letters: string,
  stream: PageStream,
  near: number,
  paragraphEnds: Set<number> = new Set(),
): Int32Array => {
  const map = new Int32Array(letters.length).fill(-1)
  const text = stream.text
  if (letters.length === 0) {
    return map
  }

  // The start that is closest to where the field was before. Only a part of a
  // paragraph is looked for, since the template may put numbers between them.
  const getPart = (offset: number) => {
    let end = offset + 1
    while (
      end < letters.length &&
      end - offset < START_LENGTH &&
      !paragraphEnds.has(end - 1)
    ) {
      end++
    }
    return letters.slice(offset, end)
  }
  const findClosest = (offset: number) => {
    const part = getPart(offset)
    let closest = -1
    for (let i = text.indexOf(part); i !== -1; i = text.indexOf(part, i + 1)) {
      if (
        closest === -1 ||
        Math.abs(i - offset - near) < Math.abs(closest - near)
      ) {
        closest = i - offset
      }
    }
    return closest
  }
  let start = findClosest(0)
  // A short part may be anywhere, so if it isn't where it should be, a longer
  // one tells better.
  if (start === -1 || Math.abs(start - near) > MAX_START_DISTANCE) {
    for (let offset = 0; offset < letters.length; offset++) {
      if (getPart(offset).length === START_LENGTH) {
        const found = findClosest(offset)
        if (found !== -1) {
          start = found
          break
        }
      }
    }
  }
  if (start === -1) {
    return map
  }

  // What comes next in the field, in the same paragraph, since the template
  // may add text between the paragraphs as well.
  const getNext = (offset: number) => {
    let end = offset + 1
    while (
      end < letters.length &&
      end - offset < RESYNC_LENGTH &&
      !paragraphEnds.has(end - 1)
    ) {
      end++
    }
    return letters.slice(offset, end)
  }
  /** Where the next letters of the field are, a little ahead in the stream. */
  const findAhead = (part: string, from: number) => {
    const ahead = text
      .slice(from, from + RESYNC_AHEAD + part.length)
      .indexOf(part)
    return ahead === -1 ? -1 : from + ahead
  }

  let i = 0
  let j = Math.max(0, start)
  while (i < letters.length && j < text.length) {
    if (letters[i] === text[j]) {
      // The header of the next page may start with the letter that the text
      // goes on with there. When the next letter is another one, this is the
      // text only if the rest of it isn't closer from the place after it.
      const isAlone =
        i + 1 < letters.length &&
        letters[i + 1] !== text[j + 1] &&
        !paragraphEnds.has(i)
      const part = isAlone ? getNext(i) : ""
      const ahead = part.length >= MIN_PART_AHEAD ? findAhead(part, j + 1) : -1
      const rest = ahead === -1 ? -1 : findAhead(getNext(i + 1), j + 1)
      if (ahead !== -1 && (rest === -1 || ahead < rest)) {
        j = ahead
      } else {
        map[i++] = j++
      }
      continue
    }
    // Text that the template added, like a number or a page's header.
    const ahead = findAhead(getNext(i), j)
    if (ahead !== -1) {
      j = ahead
      continue
    }
    // A letter that isn't on the page.
    i++
  }
  return map
}

// ---- Letters on the screen

export interface Box {
  left: number
  right: number
  top: number
  bottom: number
  // Whether the text goes from right to left, as in Hebrew.
  rtl: boolean
}

const HEBREW = /[\u0590-\u05ff]/

/** The place of a letter on the screen, from the shapes of the page. */
// Letters without a shape of their own, like the ones that change the direction.
const SHAPELESS = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/
const ALL_SHAPELESS = new RegExp(SHAPELESS, "g")
export const isShapeless = (c: string) => SHAPELESS.test(c)

/** The shape of a letter, or undefined when the shapes aren't known. */
export const getGlyph = (run: Element, index: number) => {
  const text = run.querySelector(".tsel")?.textContent ?? ""
  const length = text.replace(ALL_SHAPELESS, "").length
  const before = text.slice(0, index).replace(ALL_SHAPELESS, "").length
  const glyphs = run.querySelectorAll<SVGUseElement>(":scope > use")
  if (length === 0 || glyphs.length !== length || before >= length) {
    return undefined
  }
  // The shapes are in the order they're drawn, from left to right.
  return { glyphs, glyph: HEBREW.test(text) ? length - 1 - before : before }
}

export const getCharBox = (run: Element, index: number): Box => {
  const text = run.querySelector(".tsel")?.textContent ?? ""
  const rtl = HEBREW.test(text)
  const line = (
    run.querySelector("foreignObject") ?? run
  ).getBoundingClientRect()
  const matrix = (run as SVGGraphicsElement).getScreenCTM()
  const shape = getGlyph(run, index)

  let left: number
  let right: number
  if (matrix && shape) {
    const { glyphs, glyph } = shape
    const x = (i: number) =>
      i < glyphs.length
        ? glyphs[i].x.baseVal.value
        : Number(run.querySelector("foreignObject")?.getAttribute("width")) * 16
    const a = matrix.a * x(glyph) + matrix.e
    const b = matrix.a * x(glyph + 1) + matrix.e
    left = Math.min(a, b)
    right = Math.max(a, b)
  } else {
    // The letters are spread evenly when their shapes aren't known.
    const width = line.width / Math.max(text.length, 1)
    const visual = rtl ? text.length - 1 - index : index
    left = line.left + visual * width
    right = left + width
  }
  return { left, right, top: line.top, bottom: line.bottom, rtl }
}

/** What's seen of the pages, between the bars that are over them on phones. */
export const getVisiblePart = (view: HTMLElement) => {
  const bounds = view.getBoundingClientRect()
  const ribbon = view.querySelector(".page-ribbon")?.getBoundingClientRect()
  const actions = window.document.querySelector(".editor-actions")
  const covered =
    actions && getComputedStyle(actions).position === "fixed"
      ? actions.getBoundingClientRect().top
      : Infinity
  return {
    top: Math.max(bounds.top, ribbon?.bottom ?? 0),
    bottom: Math.min(bounds.bottom, covered),
  }
}

/** Where a letter starts when it's read, which is on its right in Hebrew. */
export const leadingEdge = (box: Box) => (box.rtl ? box.right : box.left)
export const trailingEdge = (box: Box) => (box.rtl ? box.left : box.right)

// ---- The text of a rich text editor

/** The paragraphs of a document, in their order. */
const getTextblocks = (doc: ProseMirrorNode) => {
  const blocks: { node: ProseMirrorNode; pos: number }[] = []
  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      blocks.push({ node, pos })
      return false
    }
    return true
  })
  return blocks
}

const inlineText = (node: ProseMirrorNode) => {
  let text = ""
  node.forEach((child) => {
    text += child.isText
      ? child.text
      : child.type.name === "hardBreak"
        ? "\n"
        : ""
  })
  return text
}

export const getDocText = (doc: ProseMirrorNode) =>
  getTextblocks(doc)
    .map(({ node }) => inlineText(node))
    .join("\n")

export const offsetToPos = (doc: ProseMirrorNode, offset: number) => {
  const blocks = getTextblocks(doc)
  for (const { node, pos } of blocks) {
    const length = inlineText(node).length
    if (offset <= length) {
      let position = pos + 1
      let left = offset
      let result = position
      node.forEach((child) => {
        const size = child.isText
          ? child.text!.length
          : child.type.name === "hardBreak"
            ? 1
            : 0
        if (left >= 0 && left <= size) {
          result = position + Math.min(left, child.nodeSize)
          left = -1
        } else if (left > 0) {
          left -= size
        }
        position += child.nodeSize
      })
      return left === -1 ? result : position
    }
    offset -= length + 1
  }
  const last = blocks.at(-1)
  return last ? last.pos + last.node.nodeSize - 1 : 1
}

export const posToOffset = (doc: ProseMirrorNode, target: number) => {
  let offset = 0
  for (const { node, pos } of getTextblocks(doc)) {
    const end = pos + node.nodeSize - 1
    if (target <= end) {
      let position = pos + 1
      let result = offset
      node.forEach((child) => {
        const size = child.isText
          ? child.text!.length
          : child.type.name === "hardBreak"
            ? 1
            : 0
        if (target >= position + child.nodeSize) {
          result += size
        } else if (target > position) {
          result += Math.min(target - position, size)
        }
        position += child.nodeSize
      })
      return result
    }
    offset += inlineText(node).length + 1
  }
  return Math.max(0, offset - 1)
}
