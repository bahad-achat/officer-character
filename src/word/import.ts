import { Editor, JSONContent } from "@tiptap/react"
import mammoth from "mammoth/mammoth.browser.js"
import { editorExtensions } from "../editorExtensions"
import { shrinkImage } from "../images"
import { nestItemContents } from "./lists"
import {
  ITEM_CONTENT_END,
  ITEM_CONTENT_START,
  LEFT_ALIGNED,
  LIST_BREAK,
  MAX_LEVELS,
  prepareWordFile,
  WIDTH_MARK,
} from "./prepare"
import { RECIPIENT_STYLE_NAME, SENDER_STYLE_NAME } from "./styles"
import { TYPE_TO_EXTENSION } from "../typst"
import { ENGLISH_MONTHS } from "../utilities"
import type { OCDocument } from "../models"
import { getDateParts } from "../dates"

const CENTERED = "oc-centered"
const LETTERHEAD = "oc-letterhead"
const OWN_STYLE = /^oc-/
// The site adds these by itself, so only what's between them is the text.
const LETTERHEAD_STYLES = [
  SENDER_STYLE_NAME,
  RECIPIENT_STYLE_NAME,
  "title",
  "salutation",
  "closing",
  "signature",
]
// Paragraphs that keep a class of their own, by the name of their style.
const KEPT_STYLES = [
  CENTERED,
  LEFT_ALIGNED,
  LETTERHEAD,
  ITEM_CONTENT_END,
  LIST_BREAK,
  ...Array.from(
    { length: MAX_LEVELS },
    (_, level) => ITEM_CONTENT_START + (level + 1),
  ),
]

const TITLE = /^\s*הנדון\s*:\s*/
const RECIPIENT = /^\s*(אל|דע)\s*:\s*/
// The way that the site writes it: 5 בינואר 2027
const DATE = /^\s*(\d{1,2}) ב(\S+) (\d{4})\s*$/
const GREETING = /^\s*שלום רב,?\s*$/
// The title is at the top of a letter, after a few lines at most.
const MAX_LINES_BEFORE_TITLE = 30

/** What a letter says about itself, which has fields of its own here. */
export interface LetterProperties {
  title?: string
  to?: string[]
  da?: string[]
  date?: string
  afterSunset?: boolean
}

export interface WordImport {
  html: string
  skippedImages: number
  properties: LetterProperties
  // The document that the site made the file from, if it wasn't changed since.
  original?: OCDocument
}

/** Reads a date that the site wrote, with the Hebrew date that is next to it. */
const readDate = (text: string, texts: string[]) => {
  const [, day, month, year] = DATE.exec(text) ?? []
  const monthIndex = ENGLISH_MONTHS.indexOf(month)
  if (monthIndex === -1) {
    return undefined
  }
  const date = new Date(Number(year), monthIndex, Number(day)).toISOString()
  // After sunset the Hebrew date is already the one of the next day.
  const afterSunset = [true, false].find((afterSunset) =>
    texts.includes(getDateParts({ date, afterSunset })!.hebdate.join(" ")),
  )
  return { date, afterSunset: afterSunset || undefined }
}

/** Takes the title, the recipients and the date out of the text. */
const takeProperties = (body: HTMLElement): LetterProperties => {
  const lines = [...body.children].slice(0, MAX_LINES_BEFORE_TITLE)
  const getText = (line: Element) => line.textContent ?? ""
  const title = lines.find(
    (line) => line.tagName === "P" && TITLE.test(getText(line)),
  )
  if (!title) {
    return {}
  }
  const recipients: Record<string, string[]> = { אל: [], דע: [] }
  const before = lines.slice(0, lines.indexOf(title))
  // The two dates may be two lines of one paragraph.
  const getLines = (line: Element) => {
    const copy = line.cloneNode(true) as Element
    copy.querySelectorAll("br").forEach((br) => br.replaceWith("\n"))
    return getText(copy)
      .split("\n")
      .map((text) => text.trim())
  }
  const texts = before.flatMap(getLines)
  let date: ReturnType<typeof readDate>
  for (const line of before) {
    const text = getText(line)
    const lineDate = getLines(line)
      .map((text) => readDate(text, texts))
      .find((date) => date)
    if (lineDate) {
      date = lineDate
      line.remove()
      continue
    }
    const kind = RECIPIENT.exec(text)?.[1]
    if (kind) {
      recipients[kind].push(text.replace(RECIPIENT, "").trim())
    }
    // The site writes the greeting as well.
    if (kind || GREETING.test(text)) {
      line.remove()
    }
  }
  title.remove()
  return {
    title: getText(title).replace(TITLE, "").trim(),
    to: recipients["אל"],
    da: recipients["דע"],
    ...date,
  }
}

/**
 * Converts a .docx file to HTML that only uses what our editor supports.
 *
 * @param asLetter whether the title and the recipients go to their own fields
 */
export const importFromWord = async (
  file: File,
  { asLetter = false } = {},
): Promise<WordImport> => {
  let isOurs = false
  const prepared = await prepareWordFile(await file.arrayBuffer())
  const { value } = await mammoth.convertToHtml(
    { arrayBuffer: prepared.file },
    {
      styleMap: [
        "u => u",
        "highlight => mark",
        ...KEPT_STYLES.map(
          (style) => `p[style-name='${style}'] => p.${style}:fresh`,
        ),
      ],
      transformDocument: (document: any) => {
        const { transforms } = mammoth as any
        // Only our own files have this style.
        transforms.paragraph((paragraph: any) => {
          isOurs ||= paragraph.styleName === SENDER_STYLE_NAME
          return paragraph
        })(document)
        return transforms.paragraph((paragraph: any) => {
          const withStyle = (style: string) => ({
            ...paragraph,
            styleId: style,
            styleName: style,
          })
          const style = paragraph.styleName ?? ""
          if (OWN_STYLE.test(paragraph.styleId ?? "")) {
            // The file has no such style, so it has no name.
            return withStyle(paragraph.styleId)
          }
          if (isOurs && LETTERHEAD_STYLES.includes(style.toLowerCase())) {
            return withStyle(LETTERHEAD)
          }
          const isHeading = /^heading/i.test(style)
          if (isHeading && paragraph.numbering) {
            // It's an item of a list, and its style is what makes it bold.
            return {
              ...transforms.run((run: any) => ({ ...run, isBold: true }))(
                paragraph,
              ),
              styleId: null,
              styleName: null,
            }
          }
          // The alignment isn't passed on, so these paragraphs get a mark.
          const isPlain = !paragraph.numbering && !isHeading
          return isPlain && paragraph.alignment === "center"
            ? withStyle(CENTERED)
            : isPlain && paragraph.alignment === LEFT_ALIGNED
              ? withStyle(LEFT_ALIGNED)
              : paragraph
        })(document)
      },
    } as any,
  )

  const body = new DOMParser().parseFromString(value, "text/html").body

  nestItemContents(body)
  body.querySelectorAll(`p.${LIST_BREAK}`).forEach((mark) => {
    const list = mark.nextElementSibling
    const start = Number(mark.textContent)
    if (list?.tagName === "OL" && start > 1) {
      list.setAttribute("start", String(start))
    }
    mark.remove()
  })
  const properties = asLetter ? takeProperties(body) : {}
  body.querySelectorAll(`p.${LETTERHEAD}`).forEach((p) => p.remove())

  // The documents have no headings or header cells, only bold text.
  body.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((heading) => {
    const paragraph = window.document.createElement("p")
    const strong = window.document.createElement("strong")
    strong.append(...heading.childNodes)
    paragraph.append(strong)
    heading.replaceWith(paragraph)
  })
  body.querySelectorAll("th").forEach((header) => {
    const cell = window.document.createElement("td")
    for (const name of ["colspan", "rowspan"]) {
      const value = header.getAttribute(name)
      if (value) {
        cell.setAttribute(name, value)
      }
    }
    cell.append(...header.childNodes)
    header.replaceWith(cell)
  })
  for (const [style, alignment] of [
    [CENTERED, "center"],
    [LEFT_ALIGNED, "left"],
  ]) {
    body.querySelectorAll<HTMLElement>(`p.${style}`).forEach((paragraph) => {
      paragraph.removeAttribute("class")
      paragraph.style.textAlign = alignment
    })
  }
  // Bookmarks and the ways back from footnotes lead nowhere outside of Word.
  body.querySelectorAll("a:not([href]), a[href^='#']").forEach((anchor) => {
    if (anchor.textContent?.trim() === "↑") {
      anchor.remove()
    } else {
      anchor.replaceWith(...anchor.childNodes)
    }
  })

  let skippedImages = 0
  await Promise.all(
    Array.from(body.querySelectorAll("img")).map(async (image) => {
      try {
        const src = await shrinkImage(image.src)
        const type = /^data:([^;]+)/.exec(src)?.[1] ?? ""
        if (!TYPE_TO_EXTENSION[type]) {
          throw new Error(`Unsupported image type ${type}`)
        }
        image.src = src
        if (image.alt.startsWith(WIDTH_MARK)) {
          image.dataset.width = image.alt.slice(WIDTH_MARK.length)
        }
        // The alt text is used as the image's file name when compiling.
        image.alt = `word-${crypto.randomUUID()}.${TYPE_TO_EXTENSION[type]}`
      } catch (e) {
        // For example EMF and WMF drawings, which browsers can't display.
        console.warn("Skipping an image from Word", e)
        skippedImages++
        image.remove()
      }
    }),
  )

  // Word keeps images inside paragraphs, but in our editor they're separate
  // blocks, and it drops any image that it finds inside a paragraph.
  body.querySelectorAll("p").forEach((paragraph) => {
    const images = Array.from(paragraph.querySelectorAll("img"))
    paragraph.after(...images)
    if (
      images.length > 0 &&
      paragraph.textContent?.trim() === "" &&
      // List items have to start with a paragraph.
      paragraph.parentElement?.tagName !== "LI"
    ) {
      paragraph.remove()
    }
  })

  return {
    html: body.innerHTML,
    skippedImages,
    properties,
    original: prepared.original,
  }
}

export const htmlToEditorContent = (html: string): JSONContent => {
  const editor = new Editor({ extensions: editorExtensions(), content: html })
  const content = editor.getJSON()
  editor.destroy()
  return content
}
