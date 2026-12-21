import { Editor, JSONContent } from "@tiptap/react"
import mammoth from "mammoth/mammoth.browser.js"
import { editorExtensions } from "../editorExtensions"
import { shrinkImage } from "../images"
import { LIST_INDENT, RECIPIENT_STYLE_NAME, SENDER_STYLE_NAME } from "./styles"
import { TYPE_TO_EXTENSION } from "../typst"

const CENTERED = "oc-centered"
const LETTERHEAD = "oc-letterhead"
// Paragraphs that continue an item of a list, by its level.
const IN_ITEM = "oc-in-item-"
const ITEM_LEVELS = [1, 2, 3, 4, 5, 6]
// The site adds these by itself, so only what's between them is the text.
const LETTERHEAD_STYLES = [
  SENDER_STYLE_NAME,
  RECIPIENT_STYLE_NAME,
  "title",
  "salutation",
  "closing",
  "signature",
]

export interface WordImport {
  html: string
  skippedImages: number
}

/** Converts a .docx file to HTML that only uses what our editor supports. */
export const importFromWord = async (file: File): Promise<WordImport> => {
  let isOurs = false
  const { value } = await mammoth.convertToHtml(
    { arrayBuffer: await file.arrayBuffer() },
    {
      styleMap: [
        "u => u",
        "highlight => mark",
        `p[style-name='${CENTERED}'] => p.${CENTERED}:fresh`,
        `p[style-name='${LETTERHEAD}'] => p.${LETTERHEAD}:fresh`,
        ...ITEM_LEVELS.map(
          (level) =>
            `p[style-name='${IN_ITEM}${level}'] => p.${IN_ITEM}${level}:fresh`,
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
          const style = paragraph.styleName ?? ""
          if (isOurs && LETTERHEAD_STYLES.includes(style.toLowerCase())) {
            return { ...paragraph, styleId: LETTERHEAD, styleName: LETTERHEAD }
          }
          const isHeading = /^heading/i.test(style)
          const level = Math.round(
            (Number(paragraph.indent?.start) || 0) / LIST_INDENT,
          )
          if (isOurs && !paragraph.numbering && level > 0) {
            const styleId = `${IN_ITEM}${Math.min(level, ITEM_LEVELS.length)}`
            return { ...paragraph, styleId, styleName: styleId }
          }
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
          // Mammoth ignores alignment, so centered paragraphs get a marker.
          return paragraph.alignment === "center" &&
            !paragraph.numbering &&
            !isHeading
            ? { ...paragraph, styleId: CENTERED, styleName: CENTERED }
            : paragraph
        })(document)
      },
    } as any,
  )

  const body = new DOMParser().parseFromString(value, "text/html").body

  // Word only indents them, and here they're a part of the item, which also
  // keeps the numbers of the items after them.
  for (const level of ITEM_LEVELS) {
    body.querySelectorAll(`p.${IN_ITEM}${level}`).forEach((paragraph) => {
      const list = paragraph.previousElementSibling
      paragraph.removeAttribute("class")
      if (!list?.matches("ol, ul")) {
        return
      }
      let item = list.lastElementChild!
      for (let i = 1; i < level; i++) {
        item =
          item.querySelector(":scope > ol:last-child, :scope > ul:last-child")
            ?.lastElementChild ?? item
      }
      const next = paragraph.nextElementSibling
      item.append(paragraph)
      if (next?.tagName === list.tagName) {
        list.append(...next.children)
        next.remove()
      }
    })
  }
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
  body.querySelectorAll<HTMLElement>(`p.${CENTERED}`).forEach((paragraph) => {
    paragraph.removeAttribute("class")
    paragraph.style.textAlign = "center"
  })
  // Bookmarks and footnote references lead nowhere outside of Word.
  body.querySelectorAll("a:not([href]), a[href^='#']").forEach((anchor) => {
    anchor.replaceWith(...anchor.childNodes)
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

  return { html: body.innerHTML, skippedImages }
}

export const htmlToEditorContent = (html: string): JSONContent => {
  const editor = new Editor({ extensions: editorExtensions(), content: html })
  const content = editor.getJSON()
  editor.destroy()
  return content
}
