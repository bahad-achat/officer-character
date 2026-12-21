import type { Fragment, Node } from "@tiptap/pm/model"
import type { Editor, JSONContent } from "@tiptap/react"
import { showFailureMessage } from "./ui-utilities"

/**
 * Pictures inside of documents. They're kept in the document itself, so they
 * don't depend on another site, and small enough for the browser's storage.
 */

const MAX_SIZE = 1200 // pixels
const MAX_LENGTH = 250_000 // characters
// The width of the text of a page, in pixels of a regular screen.
const TEXT_WIDTH = 605

export const IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/svg+xml": "svg",
}

const load = async (src: string) => {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

/** Makes a picture small enough to be kept in the document. */
export const shrinkImage = async (src: string): Promise<string> => {
  const image = await load(src)
  const type = /^data:([^;,]+)/.exec(src)?.[1] ?? ""
  const width = image.naturalWidth || 600
  const height = image.naturalHeight || 400
  let scale = Math.min(1, MAX_SIZE / Math.max(width, height))
  if (scale === 1 && src.length <= MAX_LENGTH && IMAGE_TYPES[type]) {
    return src
  }

  const canvas = window.document.createElement("canvas")
  const draw = (background: string | undefined, format: string) => {
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    const context = canvas.getContext("2d")!
    if (background) {
      context.fillStyle = background
      context.fillRect(0, 0, canvas.width, canvas.height)
    }
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL(format, 0.85)
  }
  // Screenshots and drawings are sharper, and often smaller, as PNG.
  const png = draw(undefined, "image/png")
  if (png.length <= MAX_LENGTH) {
    return png
  }
  let result = draw("white", "image/jpeg")
  while (result.length > MAX_LENGTH && scale > 0.1) {
    scale *= 0.8
    result = draw("white", "image/jpeg")
  }
  return result
}

const hash = (text: string) => {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36)
}

/**
 * A file name of its own for a picture that is inside the document. The old site
 * only shows pictures that have one, as their alternative text.
 */
export const getFileName = (src: string) => {
  const extension = IMAGE_TYPES[/^data:([^;,]+)/.exec(src)?.[1] ?? ""]
  return extension && `image-${hash(src)}.${extension}`
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

export const isImageFile = (file: File) => file.type.startsWith("image/")

const createNode = async (blob: Blob): Promise<JSONContent> => {
  const original = await toDataUrl(blob)
  const { naturalWidth } = await load(original)
  // As large as it looked on the screen that it was copied from.
  const shown = (naturalWidth || 600) / (window.devicePixelRatio || 1)
  const src = await shrinkImage(original)
  return {
    type: "image",
    attrs: {
      src,
      alt: getFileName(src),
      width: Math.max(
        10,
        Math.min(100, Math.round((shown / TEXT_WIDTH) * 100)),
      ),
    },
  }
}

/** Adds pictures where the caret is, and goes on writing after them. */
export const insertImages = async (editor: Editor, files: Blob[]) => {
  const nodes: JSONContent[] = []
  let failed = 0
  for (const file of files) {
    try {
      nodes.push(await createNode(file))
    } catch (e) {
      console.error("Failed to read an image", e)
      failed++
    }
  }
  if (failed > 0) {
    showFailureMessage(
      failed === 1
        ? "אי אפשר לקרוא את התמונה. נסו לשמור אותה כ-PNG או JPG."
        : `אי אפשר לקרוא ${failed} תמונות. נסו לשמור אותן כ-PNG או JPG.`,
    )
  }
  if (nodes.length === 0 || editor.isDestroyed) {
    return
  }

  const { schema, state } = editor
  const { tr } = state
  const images = nodes.map((node) => schema.nodeFromJSON(node))
  const { $from, empty } = state.selection
  // An empty line is replaced, and a picture goes after the text around it.
  const isEmptyLine =
    empty && $from.parent.isTextblock && $from.parent.content.size === 0
  const isFirstInItem =
    $from.depth > 1 &&
    $from.node(-1).type.name === "listItem" &&
    $from.index(-1) === 0
  let at: number
  if (!$from.parent.isTextblock) {
    at = state.selection.to
  } else if (isEmptyLine && !isFirstInItem) {
    at = $from.before()
    tr.delete(at, $from.after())
  } else if (
    $from.parentOffset > 0 &&
    $from.parentOffset < $from.parent.content.size
  ) {
    tr.deleteSelection()
    tr.split(tr.selection.from)
    at = tr.selection.$from.before()
  } else {
    tr.deleteSelection()
    const { $from } = tr.selection
    at =
      $from.parentOffset === 0 &&
      $from.parent.content.size > 0 &&
      !isFirstInItem
        ? $from.before()
        : $from.after()
  }
  tr.insert(at, images)
  const after = at + images.reduce((size, node) => size + node.nodeSize, 0)
  if (!tr.doc.resolve(after).nodeAfter?.isTextblock) {
    tr.insert(after, schema.nodes.paragraph.create())
  }
  const { TextSelection } = await import("@tiptap/pm/state")
  tr.setSelection(TextSelection.create(tr.doc, after + 1))
  editor.view.dispatch(tr.scrollIntoView())
  editor.view.focus()
}

/** Pictures that are only an address in another site. */
export const getLinkedImages = (content: Node | Fragment) => {
  const sources = new Set<string>()
  content.descendants((node) => {
    if (node.type.name === "image" && !node.attrs.src?.startsWith("data:")) {
      sources.add(node.attrs.src ?? "")
    }
  })
  return sources
}

/**
 * Pictures that were pasted together with text may still be on another site,
 * so they're brought into the document. Those that can't be are removed.
 *
 * @param sources the pictures that were just added
 */
export const embedImages = async (editor: Editor, sources: Set<string>) => {
  let removed = 0
  for (const source of sources) {
    let src: string | undefined
    try {
      const response = await fetch(source)
      const blob = await response.blob()
      if (response.ok && blob.type.startsWith("image/")) {
        src = await shrinkImage(await toDataUrl(blob))
      }
    } catch (ignored) {
      // Most sites don't let other sites read their pictures.
    }
    if (editor.isDestroyed) {
      return removed
    }
    const { tr } = editor.state
    const found: number[] = []
    tr.doc.descendants((node, pos) => {
      if (node.type.name === "image" && (node.attrs.src ?? "") === source) {
        found.push(pos)
      }
    })
    for (const pos of found.reverse()) {
      if (src) {
        tr.setNodeAttribute(pos, "src", src)
        tr.setNodeAttribute(pos, "alt", getFileName(src))
      } else {
        tr.delete(pos, pos + 1)
        removed++
      }
    }
    if (found.length > 0) {
      editor.view.dispatch(tr)
    }
  }
  if (removed > 0) {
    showFailureMessage(
      `${removed === 1 ? "תמונה אחת לא הודבקה" : `${removed} תמונות לא הודבקו`}, כי אי אפשר לקרוא אותן ישירות. העתיקו כל תמונה לבד, או שמרו אותה והוסיפו אותה מהמחשב.`,
    )
  }
  return removed
}

/**
 * The pictures of something that was copied or dragged. A browser that copies
 * a picture also adds HTML with a link to it, which isn't needed.
 */
export const getImageFiles = (data: DataTransfer | null) => {
  const files = [...(data?.files ?? [])].filter(isImageFile)
  if (files.length === 0) {
    return []
  }
  const html = data!.getData("text/html")
  const text = new DOMParser().parseFromString(html, "text/html").body
    .textContent
  return text?.trim() ? [] : files
}

// ---- For the compiler

const names = new Map<string, string>()
const failures = new Map<string, number>()
const RETRY_MS = 15_000

/** The name of a picture's file in the compiler, once it was given to it. */
export const getImageName = (src: string) => names.get(src)

/** Gives a picture to the compiler. One that can't be read is left out. */
export const prepareImage = async (
  src: string,
  add: (path: string, data: Uint8Array) => void,
) => {
  if (names.has(src) || Date.now() - (failures.get(src) ?? 0) < RETRY_MS) {
    return
  }
  try {
    const response = await fetch(src)
    const blob = await response.blob()
    const extension = IMAGE_TYPES[blob.type.split(";")[0]]
    if (!response.ok || !extension) {
      throw new Error(`Not an image: ${response.status} ${blob.type}`)
    }
    // The compiler fails on a broken picture, and so would the whole document.
    const url = URL.createObjectURL(blob)
    try {
      await load(url)
    } finally {
      URL.revokeObjectURL(url)
    }
    const name = `image-${hash(src)}.${extension}`
    add("/" + name, new Uint8Array(await blob.arrayBuffer()))
    names.set(src, name)
  } catch (e) {
    console.warn("An image of the document can't be shown", e)
    failures.set(src, Date.now())
  }
}
