import { Editor, JSONContent } from "@tiptap/react"
import mammoth from "mammoth/mammoth.browser.js"
import { editorExtensions } from "../editorExtensions"
import { TYPE_TO_EXTENSION } from "../typst"

const MAX_IMAGE_SIZE = 1000 // pixels
const MAX_IMAGE_LENGTH = 200_000 // characters

const CENTERED = "oc-centered"

// Documents are kept in the local storage, which is limited to about 5MB.
const shrinkImage = async (src: string): Promise<string> => {
  const image = new Image()
  image.src = src
  await image.decode()
  const scale = Math.min(
    1,
    MAX_IMAGE_SIZE / Math.max(image.naturalWidth, image.naturalHeight),
  )
  if (scale === 1 && src.length <= MAX_IMAGE_LENGTH) {
    return src
  }

  const canvas = window.document.createElement("canvas")
  canvas.width = Math.round(image.naturalWidth * scale)
  canvas.height = Math.round(image.naturalHeight * scale)
  const context = canvas.getContext("2d")!
  context.fillStyle = "white"
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const result = canvas.toDataURL("image/jpeg", 0.8)
  return result.length < src.length ? result : src
}

export interface WordImport {
  html: string
  skippedImages: number
}

/** Converts a .docx file to HTML that only uses what our editor supports. */
export const importFromWord = async (file: File): Promise<WordImport> => {
  const { value } = await mammoth.convertToHtml(
    { arrayBuffer: await file.arrayBuffer() },
    {
      styleMap: [
        "u => u",
        "highlight => mark",
        `p[style-name='${CENTERED}'] => p.${CENTERED}:fresh`,
      ],
      // Mammoth ignores alignment, so centered paragraphs get a marker style.
      transformDocument: (mammoth as any).transforms.paragraph(
        (paragraph: any) =>
          paragraph.alignment === "center" &&
          !paragraph.numbering &&
          !/^heading/i.test(paragraph.styleName ?? "")
            ? { ...paragraph, styleId: CENTERED, styleName: CENTERED }
            : paragraph,
      ),
    } as any,
  )

  const body = new DOMParser().parseFromString(value, "text/html").body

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
