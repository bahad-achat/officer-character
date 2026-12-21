import { convertWordLists } from "./word/paste"
import { Plugin, Selection } from "@tiptap/pm/state"
import type { Editor } from "@tiptap/react"
import {
  embedImages,
  getImageFiles,
  insertImages,
  getFileName,
  getLinkedImages,
} from "./images"
import { Link } from "@mantine/tiptap"
import Highlight from "@tiptap/extension-highlight"
import Image from "@tiptap/extension-image"
import Placeholder from "@tiptap/extension-placeholder"
import Table from "@tiptap/extension-table"
import TableCell from "@tiptap/extension-table-cell"
import TableHeader from "@tiptap/extension-table-header"
import TableRow from "@tiptap/extension-table-row"
import TextAlign from "@tiptap/extension-text-align"
import Underline from "@tiptap/extension-underline"
import StarterKit from "@tiptap/starter-kit"

const DocumentImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      alt: {
        default: null,
        parseHTML: (element) =>
          getFileName(element.getAttribute("src") ?? "") ??
          element.getAttribute("alt"),
      },
      // In percents of the text's width. Without one it has its own size.
      width: {
        default: null,
        parseHTML: (element) =>
          parseFloat(element.getAttribute("data-width") ?? "") || null,
        renderHTML: ({ width }) =>
          width
            ? { "data-width": width, style: `width: ${Number(width)}%` }
            : {},
      },
    }
  },
  addProseMirrorPlugins() {
    const { editor } = this
    const insert = (event: Event, data: DataTransfer | null) => {
      const files = getImageFiles(data)
      if (files.length === 0) {
        return false
      }
      event.preventDefault()
      insertImages(editor as Editor, files)
      return true
    }
    return [
      new Plugin({
        props: {
          transformPastedHTML: convertWordLists,
          handlePaste: (view, event, slice) => {
            if (insert(event, event.clipboardData)) {
              return true
            }
            // Older pictures of the document aren't touched.
            const before = getLinkedImages(view.state.doc)
            const added = new Set(
              [...getLinkedImages(slice.content)].filter(
                (src) => !before.has(src),
              ),
            )
            if (added.size > 0) {
              setTimeout(() => embedImages(editor as Editor, added))
            }
            return false
          },
          handleDrop: (view, event) => {
            if (getImageFiles(event.dataTransfer).length === 0) {
              return false
            }
            const at = view.posAtCoords({
              left: event.clientX,
              top: event.clientY,
            })
            if (at) {
              const { tr } = view.state
              view.dispatch(
                tr.setSelection(Selection.near(tr.doc.resolve(at.pos))),
              )
            }
            return insert(event, event.dataTransfer)
          },
        },
      }),
    ]
  },
})

/** @param history whether the editor undoes its own changes */
export const editorExtensions = (placeholder?: string, history = true) => [
  StarterKit.configure(history ? {} : { history: false }),
  Underline,
  Highlight,
  Table.configure({ resizable: false }),
  TableRow,
  TableCell,
  TableHeader,
  Link,
  // Pictures are embedded in the document.
  DocumentImage.configure({ allowBase64: true }),
  Placeholder.configure({ placeholder }),
  TextAlign.configure({ types: ["paragraph", "image"] }),
]
