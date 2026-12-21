import { Link } from "@mantine/tiptap"
import { Extension } from "@tiptap/core"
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

/** Undoes changes that are kept outside of the editor. */
export interface OutsideHistory {
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean
}

const outsideHistory = (history: OutsideHistory) =>
  Extension.create({
    name: "outsideHistory",
    addCommands: () => ({
      undo:
        () =>
        ({ dispatch }) => {
          // The text is replaced only after this command is done.
          if (dispatch && history.canUndo()) {
            setTimeout(history.undo)
          }
          return history.canUndo()
        },
      redo:
        () =>
        ({ dispatch }) => {
          if (dispatch && history.canRedo()) {
            setTimeout(history.redo)
          }
          return history.canRedo()
        },
    }),
  })

export const editorExtensions = (
  placeholder?: string,
  history?: OutsideHistory,
) => [
  StarterKit.configure(history ? { history: false } : {}),
  ...(history ? [outsideHistory(history)] : []),
  Underline,
  Highlight,
  Table.configure({ resizable: false }),
  TableRow,
  TableCell,
  TableHeader,
  Link,
  // Images that are imported from Word are embedded in the document.
  Image.configure({ allowBase64: true }),
  Placeholder.configure({ placeholder }),
  TextAlign.configure({ types: ["paragraph"] }),
]
