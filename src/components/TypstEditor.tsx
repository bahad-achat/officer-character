import { RichTextEditor } from "@mantine/tiptap"
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconColumnInsertLeft,
  IconColumnRemove,
  IconDots,
  IconFileTypeDocx,
  IconRowInsertBottom,
  IconRowRemove,
  IconTable,
} from "@tabler/icons-react"

import { Editor, JSONContent, useEditor, useEditorState } from "@tiptap/react"
import { Alert, Anchor, Button, FileButton, TextInput } from "@mantine/core"
import Icon from "./Icon"
import { canonicalize } from "../errorChecking"
import { useLocalStorage } from "../hooks"
import { modals } from "@mantine/modals"
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { defer, flushDeferred } from "../deferred"
import { isSpace } from "../pageFields"
import { HistoryControls } from "../pageHistory"
import { fetchImage } from "../typst"
import { editorExtensions } from "../editorExtensions"
import {
  loadWordImport,
  showSkippedImages,
  showWordImportFailure,
  WORD_EXTENSION,
} from "../word"

const InsertImageModal = ({ editor }: { editor: Editor }) => {
  const [url, setUrl] = useState("")
  const submit = async () => {
    const fname = await fetchImage(url)
    editor.chain().focus().setImage({ src: url, alt: fname }).run()
    modals.closeAll()
  }

  return (
    <>
      <TextInput
        data-autofocus
        value={url}
        onChange={(e) => setUrl(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault()
            submit()
          }
        }}
        label="כתובת התמונה"
        leftSection={<Icon icon="link" />}
        placeholder="https://i.imgur.com/XXXXXX.png"
      />
      <Alert mt="xs" color="yellow" icon={<Icon icon="exclamation" />}>
        לא כל הקישורים עובדים! אם הקישור לא עובד לכם, נסו להעלות את התמונה ל-
        <Anchor href="https://imgur.com">imgur</Anchor> ולהשתמש בקישור משם!
        (יכולים להיעזר{" "}
        <Anchor href="https://imgur-direct-links.vercel.app/">באתר הבא</Anchor>{" "}
        כדי לחלץ כתובת תמונה)
      </Alert>
      <Button
        fullWidth
        mt="xs"
        leftSection={<Icon icon="plus" />}
        onClick={submit}
      >
        הוספה
      </Button>
    </>
  )
}

// Reading the whole text is slow in long documents, so it waits for a moment.
const CHANGE_DELAY_MS = 200

const LABELS = {
  boldControlLabel: "מודגש",
  hrControlLabel: "קו אופקי",
  italicControlLabel: "נטוי",
  underlineControlLabel: "קו תחתון",
  strikeControlLabel: "קו חוצה",
  clearFormattingControlLabel: "איפוס עיצוב",
  linkControlLabel: "קישור",
  unlinkControlLabel: "הסרת קישור",
  bulletListControlLabel: "רשימת מנוקדת",
  orderedListControlLabel: "רשימה ממוספרת",
  highlightControlLabel: "הדגשה",
  undoControlLabel: "בטל",
  redoControlLabel: "בצע מחדש",
  linkEditorInputLabel: "כתובת קישור",
  linkEditorSave: "שמירה",
  alignLeftControlLabel: "יישור לשמאל",
  alignRightControlLabel: "יישור לימין",
  alignCenterControlLabel: "יישור למרכז",
  alignJustifyControlLabel: "יישור לשני הצדדים",
  linkEditorInputPlaceholder: "https://google.com",
}

const TRACKED = [
  "bold",
  "italic",
  "underline",
  "strike",
  "highlight",
  "bulletList",
  "orderedList",
  "link",
  "table",
]

/** Renders only when a button changes, and not on every key press. */
interface PageHistoryProps {
  history: HistoryControls
  canUndo: boolean
  canRedo: boolean
}

const EditorToolbar = memo(
  ({
    editor,
    importing,
    onImport,
    history,
    canUndo,
    canRedo,
  }: {
    editor: Editor | null
    importing: boolean
    onImport: (file: File | null) => void
    // The page has one history for all of its fields.
  } & Partial<PageHistoryProps>) => {
    useEditorState({
      editor,
      selector: ({ editor }) =>
        editor
          ? [
              ...TRACKED.map((name) => editor.isActive(name)),
              !history && editor.can().undo(),
              !history && editor.can().redo(),
            ].join()
          : "",
    })

    const toolbar = useRef<HTMLDivElement>(null)
    const [open, setOpen] = useState(false)
    const [overflowing, setOverflowing] = useState(false)

    // The tools that don't fit wait behind a button, like in Google Docs.
    const fit = useCallback(() => {
      const element = toolbar.current
      if (!element) {
        return
      }
      const groups = [
        ...element.querySelectorAll<HTMLElement>(
          ":scope > .mantine-RichTextEditor-controlsGroup:not(.toolbar-more)",
        ),
      ]
      groups.forEach((group) => group.removeAttribute("data-overflow"))
      const more = element.querySelector<HTMLElement>(".toolbar-more")
      // The room the toolbar may take, not the room it takes now.
      const container =
        element.closest(".ribbon-tools") ?? element.parentElement!
      const inside = (box: Element) => {
        const style = getComputedStyle(box)
        return (
          parseFloat(style.paddingLeft) +
          parseFloat(style.paddingRight) +
          parseFloat(style.borderLeftWidth) +
          parseFloat(style.borderRightWidth)
        )
      }
      const available =
        container.clientWidth - inside(container) - inside(element)
      let used = 0
      let hidden = false
      groups.forEach((group, index) => {
        used += group.offsetWidth
        const room =
          index === groups.length - 1
            ? available
            : available - (more?.offsetWidth || 36)
        if (hidden || used > room) {
          hidden = true
          group.setAttribute("data-overflow", "")
        }
      })
      setOverflowing(hidden)
    }, [])

    useLayoutEffect(fit)

    useEffect(() => {
      const element = toolbar.current
      if (!element) {
        return
      }
      const observer = new ResizeObserver(() => fit())
      observer.observe(
        element.closest(".ribbon-tools") ?? element.parentElement!,
      )
      return () => observer.disconnect()
    }, [fit])

    return (
      <RichTextEditor.Toolbar
        ref={toolbar}
        dir="ltr"
        className="editor-toolbar"
        data-open={open || undefined}
      >
        {history && (
          <RichTextEditor.ControlsGroup className="toolbar-history">
            <RichTextEditor.Control
              onMouseDown={(e) => e.preventDefault()}
              onClick={history.undo}
              disabled={!canUndo}
              aria-label={LABELS.undoControlLabel}
              title={LABELS.undoControlLabel}
            >
              <IconArrowBackUp size={16} stroke={1.5} />
            </RichTextEditor.Control>
            <RichTextEditor.Control
              onMouseDown={(e) => e.preventDefault()}
              onClick={history.redo}
              disabled={!canRedo}
              aria-label={LABELS.redoControlLabel}
              title={LABELS.redoControlLabel}
            >
              <IconArrowForwardUp size={16} stroke={1.5} />
            </RichTextEditor.Control>
          </RichTextEditor.ControlsGroup>
        )}
        <RichTextEditor.ControlsGroup>
          <RichTextEditor.Bold />
          <RichTextEditor.Italic />
          <RichTextEditor.Underline />
          <RichTextEditor.Strikethrough />
          <RichTextEditor.Highlight />
          <RichTextEditor.ClearFormatting />
        </RichTextEditor.ControlsGroup>
        <RichTextEditor.ControlsGroup>
          <RichTextEditor.BulletList />
          <RichTextEditor.OrderedList />
          <RichTextEditor.Control
            aria-label="הוספת תמונה"
            title="הוספת תמונה"
            onClick={() =>
              modals.open({
                title: "הוספת תמונה",
                children: <InsertImageModal editor={editor!} />,
              })
            }
          >
            <Icon icon="image" size={16} />
          </RichTextEditor.Control>
          <RichTextEditor.Control
            onClick={() =>
              editor
                ?.chain()
                .focus()
                .insertTable({ rows: 3, cols: 3, withHeaderRow: false })
                .run()
            }
            aria-label="הוספת טבלה"
            title="הוספת טבלה"
          >
            <IconTable size={16} stroke={1.5} />
          </RichTextEditor.Control>
        </RichTextEditor.ControlsGroup>
        {editor?.isActive("table") && (
          <RichTextEditor.ControlsGroup>
            <RichTextEditor.Control
              onClick={() => editor?.chain().focus().addRowAfter().run()}
              aria-label="הוספת שורה מתחת"
              title="הוספת שורה מתחת"
            >
              <IconRowInsertBottom size={16} stroke={1.5} />
            </RichTextEditor.Control>
            <RichTextEditor.Control
              onClick={() => editor?.chain().focus().addColumnAfter().run()}
              aria-label="הוספת עמודה משמאל"
              title="הוספת עמודה משמאל"
            >
              <IconColumnInsertLeft size={16} stroke={1.5} />
            </RichTextEditor.Control>
            <RichTextEditor.Control
              onClick={() => editor?.chain().focus().deleteRow().run()}
              aria-label="מחיקת שורה"
              title="מחיקת שורה"
            >
              <IconRowRemove size={16} stroke={1.5} />
            </RichTextEditor.Control>
            <RichTextEditor.Control
              onClick={() => editor?.chain().focus().deleteColumn().run()}
              aria-label="מחיקת עמודה"
              title="מחיקת עמודה"
            >
              <IconColumnRemove size={16} stroke={1.5} />
            </RichTextEditor.Control>
          </RichTextEditor.ControlsGroup>
        )}
        <RichTextEditor.ControlsGroup>
          <RichTextEditor.Link />
          <RichTextEditor.Unlink />
        </RichTextEditor.ControlsGroup>
        <RichTextEditor.ControlsGroup>
          <RichTextEditor.AlignLeft />
          <RichTextEditor.AlignCenter />
          <RichTextEditor.AlignRight />
        </RichTextEditor.ControlsGroup>
        <RichTextEditor.ControlsGroup>
          <FileButton accept={WORD_EXTENSION} onChange={onImport}>
            {(props) => (
              <RichTextEditor.Control
                {...props}
                disabled={importing}
                aria-label="ייבוא מ-Word"
                title="ייבוא מ-Word"
              >
                <IconFileTypeDocx size={16} stroke={1.5} />
              </RichTextEditor.Control>
            )}
          </FileButton>
        </RichTextEditor.ControlsGroup>
        {!history && (
          <RichTextEditor.ControlsGroup>
            <RichTextEditor.Undo />
            <RichTextEditor.Redo />
          </RichTextEditor.ControlsGroup>
        )}
        {overflowing && open && <div className="toolbar-break" />}
        {overflowing && (
          <RichTextEditor.ControlsGroup className="toolbar-more">
            <RichTextEditor.Control
              onClick={() => setOpen(!open)}
              active={open}
              aria-expanded={open}
              aria-label={open ? "פחות כלים" : "עוד כלים"}
              title={open ? "פחות כלים" : "עוד כלים"}
            >
              <IconDots size={16} stroke={1.5} />
            </RichTextEditor.Control>
          </RichTextEditor.ControlsGroup>
        )}
      </RichTextEditor.Toolbar>
    )
  },
)

/** Adds the text of a Word file to the editor. */
const useWordImport = (editor: Editor | null) => {
  const [importing, setImporting] = useState(false)

  const importWord = useCallback(
    async (file: File | null) => {
      if (!file || !editor) {
        return
      }
      setImporting(true)
      try {
        const { importFromWord } = await loadWordImport()
        const { html, skippedImages } = await importFromWord(file)
        if (editor.isEmpty) {
          editor.commands.setContent(html, true)
        } else {
          editor.chain().focus().insertContent(html).run()
        }
        showSkippedImages(skippedImages)
      } catch (e) {
        showWordImportFailure(e)
      } finally {
        setImporting(false)
      }
    },
    [editor],
  )

  return { importing, importWord }
}

/** The formatting buttons of whichever editor is being used, like in Word. */
export const EditorRibbon = ({
  editor,
  ...historyProps
}: { editor: Editor | null } & PageHistoryProps) => {
  const { importing, importWord } = useWordImport(editor)
  return (
    <RichTextEditor editor={editor} labels={LABELS}>
      <EditorToolbar
        editor={editor}
        importing={importing}
        onImport={importWord}
        {...historyProps}
      />
    </RichTextEditor>
  )
}

const parseContent = (value: string) => {
  try {
    const content = JSON.parse(value)
    // Plain text can also be valid JSON, like a number.
    return typeof content === "object" ? content : value
  } catch (ignored) {
    return value
  }
}

/** Changes only what is different, which is fast in long documents as well. */
const replaceContent = (editor: Editor, content: JSONContent | string) => {
  if (typeof content === "string") {
    editor.commands.setContent(content, false)
    return
  }
  const { doc, tr, schema } = editor.state
  const newDoc = schema.nodeFromJSON(content)
  const start = doc.content.findDiffStart(newDoc.content)
  const end = doc.content.findDiffEnd(newDoc.content)
  if (start === null || !end) {
    return
  }
  const overlap = Math.max(0, start - Math.min(end.a, end.b))
  editor.view.dispatch(
    tr
      .replace(start, end.a + overlap, newDoc.slice(start, end.b + overlap))
      .setMeta("preventUpdate", true)
      .setMeta("addToHistory", false),
  )
}

const getCaretPosition = (editor: Editor, letters: number) => {
  let position: number | "end" = "end"
  editor.state.doc.descendants((node, start) => {
    for (let i = 0; position === "end" && i < (node.text ?? "").length; i++) {
      if (!isSpace(node.text![i]) && letters-- === 0) {
        position = start + i
      }
    }
    return position === "end"
  })
  return position
}

const TypstEditor = ({
  label,
  value,
  onChange,
  defaultContent,
  placeholder,
  errorChecker,
  typstChecker,
  caret,
  caretPoint,
  toolbar = true,
  onEditor,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  defaultContent?: JSONContent
  placeholder?: string
  errorChecker?: (v: string) => string | undefined
  typstChecker?: (v: JSONContent) => string | undefined
  // Focuses the editor at the end, or after a number of letters.
  caret?: number | "end"
  // A place on the screen to put the caret in, when the text is under it.
  caretPoint?: { x: number; y: number }
  toolbar?: boolean
  onEditor?: (editor: Editor | null) => void
}) => {
  const [content] = useState(() => parseContent(value) || defaultContent)
  const extensions = useMemo(() => editorExtensions(placeholder), [placeholder])
  const editorProps = useMemo(
    () => ({ attributes: { "aria-label": label } }),
    [label],
  )
  const changeTask = "edit:" + useId()
  const latestOnChange = useRef(onChange)
  latestOnChange.current = onChange
  // The last value that this editor shows, to recognize changes from outside.
  const ownValue = useRef(value)

  const editor = useEditor({
    extensions,
    content,
    editorProps,
    shouldRerenderOnTransaction: false,
    onUpdate: ({ editor }) =>
      defer(
        changeTask,
        () => {
          const newValue = JSON.stringify(editor.getJSON())
          ownValue.current = newValue
          latestOnChange.current(newValue)
        },
        CHANGE_DELAY_MS,
      ),
    // Buttons, like exporting, use the document only after the editor is left.
    onBlur: () => flushDeferred(changeTask),
  })
  useEffect(() => () => flushDeferred(changeTask), [changeTask])

  // The same field can also be edited on the page. This has to run together
  // with the render, before this editor has a chance to send another change.
  useLayoutEffect(() => {
    if (editor && value !== ownValue.current && !editor.isFocused) {
      ownValue.current = value
      replaceContent(editor, parseContent(value) || defaultContent || "")
    }
  }, [editor, value])

  useEffect(() => {
    if (!editor) {
      return
    }
    if (caretPoint || caret !== undefined) {
      const atPoint =
        caretPoint &&
        editor.view.posAtCoords({ left: caretPoint.x, top: caretPoint.y })?.pos
      editor.commands.focus(
        atPoint ??
          (caret === undefined || caret === "end"
            ? "end"
            : getCaretPosition(editor, caret)),
        { scrollIntoView: false },
      )
    }
    onEditor?.(editor)
    return () => onEditor?.(null)
  }, [editor])

  const [isTutorial] = useLocalStorage<boolean>({
    key: "Is Tutorial",
    defaultValue: true,
  })

  const { importing, importWord } = useWordImport(editor)

  const error = useMemo(
    () =>
      editor && isTutorial
        ? (errorChecker?.(canonicalize(editor.getText())) ??
          typstChecker?.(editor.getJSON()))
        : undefined,
    [editor, isTutorial, value],
  )

  return (
    <>
      <RichTextEditor editor={editor} labels={LABELS}>
        {toolbar && (
          <EditorToolbar
            editor={editor}
            importing={importing}
            onImport={importWord}
          />
        )}
        <RichTextEditor.Content />
      </RichTextEditor>
      {error && (
        <Alert color="red" mt={8} icon={<Icon icon="exclamation" />}>
          {error}
        </Alert>
      )}
    </>
  )
}

export default TypstEditor
