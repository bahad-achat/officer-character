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
  // Images that are imported from Word are embedded in the document.
  Image.configure({ allowBase64: true }),
  Placeholder.configure({ placeholder }),
  TextAlign.configure({ types: ["paragraph"] }),
]
