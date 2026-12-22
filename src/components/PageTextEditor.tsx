import { NodeSelection, Selection, TextSelection } from "@tiptap/pm/state"
import { Editor, EditorContent, JSONContent, useEditor } from "@tiptap/react"
import {
  forwardRef,
  PointerEvent as ReactPointerEvent,
  ReactNode,
  RefObject,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { editorExtensions } from "../editorExtensions"
import { getImageFiles, insertImages } from "../images"
import { showFailureMessage } from "../ui-utilities"
import { HistoryControls, PageChange, TextSelectionRange } from "../pageHistory"
import {
  alignField,
  Box,
  getCharBox,
  getDocText,
  getParagraphEnds,
  leadingEdge,
  letterOffsets,
  locate,
  offsetToPos,
  PageStream,
  posToOffset,
  trailingEdge,
} from "../pageText"
import { isSpace, PageField } from "../pageFields"

// The part of an A4 page between its margins.
const TEXT_PART = 16 / 21
export const NO_IMAGES =
  "כאן אפשר לכתוב רק טקסט. לחצו על שדה של תוכן והדביקו בו את התמונה."

export type PointerMode = "set" | "extend" | "word" | "paragraph"

export interface PageTextEditorHandle {
  /** Puts the caret before or after a letter of the stream. */
  pointer: (letter: number, after: boolean, mode: PointerMode) => void
  isSelected: (letter: number) => boolean
  selectImage: (image: PageImage) => void
  /** Returns whether this field can have pictures. */
  insertImages: (files: File[]) => boolean
  /** Shows an older or a newer text, without reporting it as a change. */
  restore: (value: string, selection: TextSelectionRange) => void
}

/** A picture of a field: one of those in it that look the same. */
export interface PageImage {
  src: string
  index: number
}

/** Where the caret starts: on a letter, or in a place in the text. */
export type EditingStart = {
  // Where the field starts in the stream, if the pages show it already.
  near?: number
} & (
  | { letter: number; after: boolean }
  | { at: "start" | "end" }
  | { selection: TextSelectionRange }
  | { image: PageImage }
)

export type LeaveDirection = "up" | "down" | "next" | "previous"

interface Props {
  field: PageField
  rich: boolean
  value: string
  defaultContent?: JSONContent
  onChange: (value: string, change: Omit<PageChange, "key">) => void
  history: HistoryControls
  /** The picture's element on the page, if it's drawn. */
  findImage: (image: PageImage) => Element | undefined
  // Buttons next to the line of the caret, in the page's margin.
  tools?: ReactNode
  // Where the gray text of an empty field is.
  emptyPlace?: number
  // Where the paragraph of the caret is, when it has no text.
  caretLine?: { page: number; run: number }
  onEmptyLine: (index: number | undefined) => void
  stream: PageStream
  // Whether the pages show the latest text of the document.
  fresh: boolean
  container: RefObject<HTMLDivElement>
  scroller: RefObject<HTMLElement>
  start: EditingStart
  // Finds where the field starts, once the pages show it.
  findNear: (near?: number) => number | undefined
  // Changes when pages are drawn, or change their size.
  layoutVersion: number
  onEditor: (editor: Editor | null) => void
  // The field can't be found on the page, so it's edited elsewhere.
  onUnmapped: () => void
  // Moves to another field, unless there is none in that direction.
  onLeave: (
    direction: LeaveDirection,
    from: { x: number; top: number; bottom: number } | undefined,
    // Whether to stop also at fields that are still empty.
    withEmpty: boolean,
  ) => boolean
  onClose: () => void
}

interface Layout {
  // The text and its letters, as the pages show them.
  text: string
  offsets: number[]
  map: Int32Array
  // The letters that are on the page, by their place in the stream.
  places: Int32Array
  letters: Int32Array
}

interface Rect {
  left: number
  top: number
  width: number
  height: number
}

const parseContent = (value: string, defaultContent?: JSONContent) => {
  try {
    const content = JSON.parse(value)
    if (content && typeof content === "object") {
      return content
    }
  } catch (ignored) {}
  return value || defaultContent || ""
}

/** The edited field's letters on the screen, line by line. */
const getLines = (
  layout: Layout,
  stream: PageStream,
  box: (letter: number) => Box | undefined,
) => {
  const lines: {
    page: number
    top: number
    bottom: number
    letters: number[]
  }[] = []
  layout.map.forEach((place, letter) => {
    const b = place === -1 ? undefined : box(letter)
    if (!b) {
      return
    }
    const { page } = locate(stream, place)
    const line = lines.find(
      (line) =>
        line.page === page &&
        Math.abs((line.top + line.bottom) / 2 - (b.top + b.bottom) / 2) <
          (b.bottom - b.top) / 2,
    )
    if (line) {
      line.letters.push(letter)
    } else {
      lines.push({ page, top: b.top, bottom: b.bottom, letters: [letter] })
    }
  })
  return lines.sort((a, b) => a.page - b.page || a.top - b.top)
}

const readSelection = ({ state }: Editor): TextSelectionRange => [
  posToOffset(state.doc, state.selection.anchor),
  posToOffset(state.doc, state.selection.head),
]

/** The number of the paragraph with the caret, when it has no text. */
const findEmptyLine = ({ state }: Editor) => {
  const { empty, $head } = state.selection
  const { parent } = $head
  if (
    !empty ||
    !parent.isTextblock ||
    parent.textContent.trim() !== "" ||
    parent.childCount > (parent.firstChild?.isText ? 1 : 0)
  ) {
    return undefined
  }
  const start = $head.before()
  let index = 0
  state.doc.nodesBetween(0, start, (node) => {
    if (node.isTextblock) {
      index++
      return false
    }
    return true
  })
  return index
}

/** The same for a text without a format: the number of the empty line. */
const findEmptyTextLine = (
  text: string,
  [anchor, head]: TextSelectionRange,
) => {
  const isEmpty =
    anchor === head &&
    (head === 0 || text[head - 1] === "\n") &&
    (head === text.length || text[head] === "\n")
  return isEmpty ? text.slice(0, head).split("\n").length - 1 : undefined
}

// How far a new line is below the last one, in heights of a letter, until the
// page is drawn with it.
const PARAGRAPH_ADVANCE = 2.4
const LINE_ADVANCE = 1.65

const isKey = (event: KeyboardEvent, letter: string, hebrew: string) =>
  (event.ctrlKey || event.metaKey) &&
  !event.altKey &&
  [letter, hebrew].includes(event.key.toLowerCase())

/** Undo and redo, also when the keyboard is in Hebrew. */
export const getHistoryKey = (event: KeyboardEvent) =>
  isKey(event, "z", "ז")
    ? event.shiftKey
      ? "redo"
      : "undo"
    : isKey(event, "y", "ט")
      ? "redo"
      : undefined

/** The letter of the field at a place in the stream, if it's there. */
const letterAt = ({ places, letters }: Layout, place: number) => {
  let low = 0
  let high = places.length - 1
  while (low <= high) {
    const middle = (low + high) >> 1
    if (places[middle] === place) {
      return letters[middle]
    }
    if (places[middle] < place) {
      low = middle + 1
    } else {
      high = middle - 1
    }
  }
  return undefined
}

/** What's seen of the pages, between the bars that are over them on phones. */
const getVisiblePart = (view: HTMLElement) => {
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

const PageTextEditor = forwardRef<PageTextEditorHandle, Props>(
  (
    {
      field,
      rich,
      value,
      defaultContent,
      onChange,
      history,
      findImage,
      tools,
      emptyPlace,
      caretLine,
      onEmptyLine,
      stream,
      fresh,
      container,
      scroller,
      start,
      findNear,
      layoutVersion,
      onEditor,
      onUnmapped,
      onLeave,
      onClose,
    },
    ref,
  ) => {
    const textarea = useRef<HTMLTextAreaElement>(null)
    const latestOnChange = useRef(onChange)
    latestOnChange.current = onChange
    const latestOnEmptyLine = useRef(onEmptyLine)
    latestOnEmptyLine.current = onEmptyLine
    const latestHistory = useRef(history)
    latestHistory.current = history
    // The selection from before the last change, to go back to it.
    const lastSelection = useRef<TextSelectionRange>([0, 0])
    const selectionBefore = useRef<TextSelectionRange>([0, 0])
    // The text that this editor has, to notice changes made elsewhere.
    const ownValue = useRef(value)
    // Every change of the text or of the selection draws it again.
    const [version, setVersion] = useState(0)
    const changed = () => setVersion((v) => v + 1)
    const [focused, setFocused] = useState(false)
    const scrollToCaret = useRef(true)
    // Whether the caret was put where the editing starts.
    const started = useRef(false)

    const content = useMemo(
      () => (rich ? parseContent(value, defaultContent) : ""),
      [],
    )
    // The editor keeps the handler that it was created with.
    const keyHandler = useRef<(event: KeyboardEvent) => boolean>(() => false)
    const extensions = useMemo(() => editorExtensions(undefined, false), [])
    const report = (newValue: string, growth: number, composing: boolean) => {
      const before = ownValue.current
      ownValue.current = newValue
      latestOnChange.current(newValue, {
        before,
        after: newValue,
        selectionBefore: selectionBefore.current,
        selectionAfter: getSelection(),
        growth,
        composing,
        time: performance.now(),
      })
    }
    const editor = useEditor(
      rich
        ? {
            extensions,
            content,
            shouldRerenderOnTransaction: false,
            editorProps: {
              attributes: { "aria-label": field.label, dir: "rtl" },
              // The editor isn't seen, so the page is scrolled instead.
              handleScrollToSelection: () => true,
              handleKeyDown: (_, event) => keyHandler.current(event),
            },
            onTransaction: ({ editor, transaction }) => {
              if (transaction.docChanged) {
                selectionBefore.current = lastSelection.current
              }
              lastSelection.current = readSelection(editor)
              latestOnEmptyLine.current(findEmptyLine(editor))
            },
            onUpdate: ({ editor, transaction }) => {
              report(
                JSON.stringify(editor.getJSON()),
                editor.state.doc.content.size - transaction.before.content.size,
                editor.view.composing,
              )
              scrollToCaret.current = true
              changed()
            },
            onSelectionUpdate: () => {
              scrollToCaret.current = true
              changed()
            },
            onFocus: () => setFocused(true),
            onBlur: () => setFocused(false),
          }
        : { extensions },
      [],
    )

    // ---- The text and the selection, as offsets in the text

    const getText = () =>
      rich
        ? editor
          ? getDocText(editor.state.doc)
          : ""
        : (textarea.current?.value ?? value)

    const getSelection = (): TextSelectionRange => {
      if (rich) {
        return editor ? readSelection(editor) : [0, 0]
      }
      const t = textarea.current
      if (!t) {
        return [0, 0]
      }
      return t.selectionDirection === "backward"
        ? [t.selectionEnd, t.selectionStart]
        : [t.selectionStart, t.selectionEnd]
    }

    const getSelectedImage = (): PageImage | undefined => {
      const selection = rich && editor?.state.selection
      if (
        !(selection instanceof NodeSelection) ||
        selection.node.type.name !== "image"
      ) {
        return undefined
      }
      const { src } = selection.node.attrs
      let index = 0
      editor!.state.doc.nodesBetween(0, selection.from, (node, pos) => {
        if (pos < selection.from && node.attrs.src === src) {
          index++
        }
      })
      return { src, index }
    }

    const selectImage = ({ src, index }: PageImage) => {
      if (!editor) {
        return
      }
      let at: number | undefined
      let count = 0
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "image" && node.attrs.src === src) {
          if (count++ === index) {
            at = pos
          }
        }
      })
      if (at !== undefined) {
        editor.view.dispatch(
          editor.state.tr.setSelection(
            NodeSelection.create(editor.state.doc, at),
          ),
        )
        editor.view.focus()
        changed()
      }
    }

    const select = (anchor: number, head: number) => {
      scrollToCaret.current = true
      if (rich && editor) {
        const doc = editor.state.doc
        const selection = TextSelection.create(
          doc,
          offsetToPos(doc, anchor),
          offsetToPos(doc, head),
        )
        editor.view.dispatch(editor.state.tr.setSelection(selection))
        editor.view.focus()
      } else if (textarea.current) {
        textarea.current.focus({ preventScroll: true })
        textarea.current.setSelectionRange(
          Math.min(anchor, head),
          Math.max(anchor, head),
          head < anchor ? "backward" : "forward",
        )
      }
      changed()
    }

    const show = (newValue: string) => {
      ownValue.current = newValue
      if (rich && editor) {
        editor.commands.setContent(
          parseContent(newValue, defaultContent),
          false,
        )
      } else if (textarea.current) {
        textarea.current.value = newValue
        textLength.current = newValue.length
      }
      changed()
    }

    // The menus of the browser and of phones have an undo of their own.
    const textLength = useRef(value.length)
    useEffect(() => {
      const element = rich ? editor?.view.dom : textarea.current
      const onBeforeInput = (e: Event) => {
        const { inputType } = e as InputEvent
        if (inputType === "historyUndo" || inputType === "historyRedo") {
          e.preventDefault()
          latestHistory.current[inputType === "historyUndo" ? "undo" : "redo"]()
        } else if (!rich) {
          selectionBefore.current = getSelection()
        }
      }
      element?.addEventListener("beforeinput", onBeforeInput)
      return () => element?.removeEventListener("beforeinput", onBeforeInput)
    }, [])

    // ---- Where the text is on the pages

    const layout = useRef<Layout>()
    const near = useRef(start.near)
    const runCache = useRef(new Map<number, Element[]>())

    const getRuns = (page: number) => {
      let runs = runCache.current.get(page)
      if (!runs) {
        const sheet =
          container.current?.querySelectorAll(".preview-sheet")[page]
        const svg = sheet?.querySelector(".preview-page > svg")
        if (!svg) {
          return undefined
        }
        runs = [...svg.querySelectorAll(".typst-text")]
        runCache.current.set(page, runs)
      }
      return runs
    }

    const boxCache = useRef(new Map<number, Box>())
    const getBox = (letter: number) => {
      const place = layout.current?.map[letter] ?? -1
      return place === -1 ? undefined : getPlaceBox(place)
    }
    const getPlaceBox = (place: number) => {
      let box = boxCache.current.get(place)
      if (!box) {
        if (place >= stream.text.length) {
          return undefined
        }
        const where = locate(stream, place)
        const run = getRuns(where.page)?.[where.run]
        if (!run) {
          return undefined
        }
        box = getCharBox(run, where.char)
        boxCache.current.set(place, box)
      }
      return box
    }

    // A new page, or a page that was drawn or resized, moves every letter.
    useLayoutEffect(() => {
      runCache.current.clear()
      boxCache.current.clear()
    }, [stream, layoutVersion])

    // The boxes are where the letters are on the screen, so a scroll moves
    // them too.
    useEffect(() => {
      const view = scroller.current
      if (!view) {
        return
      }
      const onScroll = () => boxCache.current.clear()
      view.addEventListener("scroll", onScroll, { passive: true })
      return () => view.removeEventListener("scroll", onScroll)
    }, [])

    useLayoutEffect(() => {
      if (!fresh) {
        return
      }
      near.current = findNear(near.current) ?? near.current ?? 0
      const text = getText()
      const offsets = letterOffsets(text)
      const letters = offsets.map((offset) => text[offset]).join("")
      const map = alignField(
        letters,
        stream,
        near.current,
        getParagraphEnds(text, offsets),
      )
      let found = 0
      map.forEach((place) => {
        if (place !== -1) {
          found++
        }
      })
      const places = new Int32Array(found)
      const mapped = new Int32Array(found)
      let next = 0
      map.forEach((place, letter) => {
        if (place !== -1) {
          places[next] = place
          mapped[next++] = letter
        }
      })
      if (letters.length > 0 && found < letters.length / 2) {
        // Not enough of the field is on the page to edit it there.
        if (!layout.current) {
          onUnmapped()
        }
        return
      }
      const first = map.find((place) => place !== -1)
      if (first !== undefined) {
        near.current = first
      } else if (letters.length === 0 && emptyPlace !== undefined) {
        near.current = emptyPlace
      }
      layout.current = { text, offsets, map, places, letters: mapped }
      changed()
    }, [stream, fresh, emptyPlace])

    // ---- The caret and the selection

    const caretBox = (offset: number) => {
      const current = layout.current
      if (!current) {
        return undefined
      }
      const { text, offsets } = current
      // The page has a place for the line of the caret, even with no letters.
      const inEmptyLine =
        (offset === 0 || text[offset - 1] === "\n") &&
        (offset === text.length || text[offset] === "\n")
      if (caretLine && inEmptyLine && offset === getSelection()[1]) {
        const run = getRuns(caretLine.page)?.[caretLine.run]
        if (!run) {
          return undefined
        }
        const { left, right, top, bottom } = (
          run.querySelector("foreignObject") ?? run
        ).getBoundingClientRect()
        // The number of a list may be in the same run.
        const box = { left, right: left, top, bottom, rtl: true }
        return { x: right, box }
      }
      if (offsets.length === 0) {
        const box =
          emptyPlace === undefined ? undefined : getPlaceBox(emptyPlace)
        return box && { x: leadingEdge(box), box }
      }
      // A letter that is on a page that isn't drawn has no box, and then
      // the caret is off the screen anyway.
      const hidden = (letter: number) => current.map[letter] !== -1
      const next = offsets.findIndex((place) => place >= offset)
      // At the end of a word the caret stays next to it, and doesn't jump to
      // the next word, which may be in the next line.
      const last = next === -1 ? offsets.length - 1 : next - 1
      if (offsets[last] === offset - 1 && offsets[next] !== offset) {
        const box = getBox(last)
        if (box) {
          return { x: trailingEdge(box), box }
        }
      }
      // The letter after the caret, in the same paragraph.
      if (next !== -1 && !text.slice(offset, offsets[next]).includes("\n")) {
        const box = getBox(next)
        if (box) {
          return { x: leadingEdge(box), box }
        }
        if (hidden(next)) {
          return undefined
        }
      }
      // Otherwise the letter before it.
      for (let letter = last; letter >= 0; letter--) {
        const box = getBox(letter)
        if (!box) {
          if (hidden(letter)) {
            return undefined
          }
          continue
        }
        const between = text.slice(offsets[letter] + 1, offset)
        const lines = between.split("\n").length - 1
        const height = box.bottom - box.top
        if (lines === 0) {
          // Spaces after the last letter.
          const space = between.length * height * 0.28
          return {
            x: trailingEdge(box) + (box.rtl ? -space : space),
            box,
          }
        }
        // A new and empty paragraph: below, at the start of the line.
        const lineStart = getBox(
          offsets.findIndex(
            (place) => place > text.lastIndexOf("\n", offsets[letter]),
          ),
        )
        const shift = lines * height * (rich ? PARAGRAPH_ADVANCE : LINE_ADVANCE)
        return {
          x: lineStart ? leadingEdge(lineStart) : leadingEdge(box),
          box: { ...box, top: box.top + shift, bottom: box.bottom + shift },
        }
      }
      return undefined
    }

    const [drawing, setDrawing] = useState<{
      caret?: Rect
      selection: Rect[]
      image?: Rect
    }>({ selection: [] })
    const lastCaret = useRef<Rect>()

    useLayoutEffect(() => {
      const current = layout.current
      const element = container.current
      if (!current || !element) {
        return
      }
      const origin = element.getBoundingClientRect()
      const [anchor, head] = getSelection()
      // A letter that isn't drawn yet has no place. The caret waits for it and
      // moves with it, like in Word, and not once before it and once after.
      const isAhead = !fresh && getText() !== current.text
      // Until the caret is where the page was clicked, it's at the start of
      // the field, which may be pages away, and nothing should scroll there.
      const caret = isAhead || !started.current ? undefined : caretBox(head)
      let caretRect = lastCaret.current
      if (caret) {
        caretRect = {
          left: caret.x - origin.left,
          top: caret.box.top - origin.top,
          width: 2,
          height: caret.box.bottom - caret.box.top,
        }
        lastCaret.current = caretRect
      }

      const picture = getSelectedImage()
      const pictureBox = picture && findImage(picture)?.getBoundingClientRect()
      const image = pictureBox && {
        left: pictureBox.left - origin.left,
        top: pictureBox.top - origin.top,
        width: pictureBox.width,
        height: pictureBox.height,
      }
      if (image) {
        caretRect = { ...image, width: 2, height: 16 }
      }

      // The selection is drawn line by line.
      const selection: Rect[] = []
      if (anchor !== head && !picture) {
        const from = Math.min(anchor, head)
        const to = Math.max(anchor, head)
        for (const line of getLines(current, stream, getBox)) {
          const letters = line.letters.filter(
            (letter) =>
              current.offsets[letter] >= from && current.offsets[letter] < to,
          )
          if (letters.length === 0) {
            continue
          }
          const boxes = letters.map(getBox) as Box[]
          const left = Math.min(...boxes.map((box) => box.left))
          const right = Math.max(...boxes.map((box) => box.right))
          selection.push({
            left: left - origin.left,
            top: line.top - origin.top,
            width: right - left,
            height: line.bottom - line.top,
          })
        }
      }
      setDrawing({ caret: caretRect, selection, image })

      // Like any editor, the caret is kept on the screen.
      const view = scroller.current
      if (scrollToCaret.current && caret && view) {
        scrollToCaret.current = false
        const bounds = view.getBoundingClientRect()
        const margin = 48
        const { top, bottom } = getVisiblePart(view)
        if (caret.box.top < top + margin) {
          view.scrollTop -= top + margin - caret.box.top
        } else if (caret.box.bottom > bottom - margin) {
          view.scrollTop += caret.box.bottom - bottom + margin
        }
        // A page that is wider than the screen also moves sideways.
        const side = 6
        if (caret.x < bounds.left + side) {
          view.scrollLeft -= bounds.left + side - caret.x
        } else if (caret.x > bounds.right - side) {
          view.scrollLeft += caret.x - bounds.right + side
        }
      }
    }, [version, layoutVersion, caretLine])

    // ---- Moving between lines, like on the page

    // Going through a short line keeps the place in the longer ones.
    const goalX = useRef<number>()

    const handleKey = (event: KeyboardEvent): boolean => {
      if (event.key === "Escape") {
        onClose()
        return true
      }
      const historyKey = getHistoryKey(event)
      if (historyKey) {
        history[historyKey]()
        return true
      }
      const vertical = event.key === "ArrowUp" || event.key === "ArrowDown"
      if (!vertical && !["Shift", "Control", "Meta"].includes(event.key)) {
        goalX.current = undefined
      }
      const { shiftKey } = event
      const control = event.ctrlKey || event.metaKey || event.altKey

      if (event.key === "Tab" && !control) {
        if (rich && editor?.isActive("listItem")) {
          if (shiftKey) {
            editor.commands.liftListItem("listItem")
          } else {
            editor.commands.sinkListItem("listItem")
          }
        } else if (rich && editor?.isActive("table")) {
          if (shiftKey) {
            editor.commands.goToPreviousCell()
          } else if (!editor.commands.goToNextCell()) {
            editor.chain().addRowAfter().goToNextCell().run()
          }
        } else {
          onLeave(shiftKey ? "previous" : "next", undefined, true)
        }
        return true
      }

      if (event.key === "PageUp" || event.key === "PageDown") {
        const view = scroller.current
        view?.scrollBy({
          top: view.clientHeight * (event.key === "PageUp" ? -0.85 : 0.85),
        })
        return true
      }

      if (rich && editor && getSelectedImage() && /^Arrow/.test(event.key)) {
        const { doc, selection, tr } = editor.state
        const forward = event.key === "ArrowLeft" || event.key === "ArrowDown"
        editor.view.dispatch(
          tr.setSelection(
            forward
              ? Selection.near(doc.resolve(selection.to), 1)
              : Selection.near(doc.resolve(selection.from), -1),
          ),
        )
        return true
      }

      const [anchor, head] = getSelection()
      const sideways = event.key === "ArrowLeft" || event.key === "ArrowRight"
      if (sideways && !shiftKey && !control && anchor === head) {
        const forward = event.key === "ArrowLeft"
        return (
          head === (forward ? getText().length : 0) &&
          onLeave(forward ? "next" : "previous", undefined, false)
        )
      }

      const edge =
        (event.key === "Home" || event.key === "End") &&
        !event.ctrlKey &&
        !event.metaKey
      const current = layout.current
      if (!((vertical && !control) || edge) || !current) {
        return false
      }
      const caret = caretBox(head)
      const lines = getLines(current, stream, getBox)
      if (!caret) {
        return false
      }
      const x = vertical ? (goalX.current ??= caret.x) : caret.x
      const leave = () =>
        !shiftKey &&
        onLeave(
          event.key === "ArrowUp" ? "up" : "down",
          { x, top: caret.box.top, bottom: caret.box.bottom },
          true,
        )
      const text = getText()
      // Paragraphs without text are only in the text, so they're added to the
      // lines of the page, each one after the line that it follows.
      const rows: {
        letters?: number[]
        empty?: number
        bottom: number
        top: number
      }[] = [...lines]
      let paragraph = 0
      for (const part of text.split("\n")) {
        if (part.trim() === "") {
          const from = paragraph
          let previous = -1
          rows.forEach((row, i) => {
            if (
              row.empty !== undefined
                ? row.empty < from
                : row.letters!.some((letter) => current.offsets[letter] < from)
            ) {
              previous = i
            }
          })
          rows.splice(previous + 1, 0, { empty: from, top: 0, bottom: 0 })
        }
        paragraph += part.length + 1
      }
      const middle = (caret.box.top + caret.box.bottom) / 2
      let index = rows.findIndex(
        ({ empty }) =>
          empty !== undefined &&
          head >= empty &&
          text.slice(empty, head).trim() === "" &&
          !text.slice(empty, head).includes("\n"),
      )
      if (index === -1) {
        index = rows.findIndex(
          ({ empty, top, bottom }) =>
            empty === undefined && middle >= top - 1 && middle <= bottom + 1,
        )
      }
      if (index === -1) {
        return false
      }
      let offset: number
      if (edge) {
        const { letters, empty } = rows[index]
        offset =
          empty ??
          (event.key === "Home"
            ? current.offsets[Math.min(...letters!)]
            : current.offsets[Math.max(...letters!)] + 1)
      } else {
        const target = rows[index + (event.key === "ArrowUp" ? -1 : 1)]
        if (!target) {
          if (leave()) {
            return true
          }
          offset = event.key === "ArrowUp" ? 0 : text.length
        } else if (target.empty !== undefined) {
          offset = target.empty
        } else {
          // The place in the other line that is closest to the caret.
          let best = Infinity
          offset = head
          for (const letter of target.letters!) {
            const box = getBox(letter)!
            for (const [edgeX, after] of [
              [leadingEdge(box), 0],
              [trailingEdge(box), 1],
            ] as const) {
              if (Math.abs(edgeX - x) < best) {
                best = Math.abs(edgeX - x)
                offset = current.offsets[letter] + after
              }
            }
          }
        }
      }
      select(shiftKey ? anchor : offset, offset)
      return true
    }

    keyHandler.current = handleKey

    // ---- Pointing on the page

    useImperativeHandle(ref, () => ({
      selectImage,
      insertImages: (files) => {
        if (!rich || !editor) {
          return false
        }
        insertImages(editor, files)
        return true
      },
      isSelected: (place) => {
        const letter = layout.current && letterAt(layout.current, place)
        if (!layout.current || letter === undefined) {
          return false
        }
        const offset = layout.current.offsets[letter]
        const [anchor, head] = getSelection()
        return (
          offset >= Math.min(anchor, head) && offset < Math.max(anchor, head)
        )
      },
      restore: (newValue, [anchor, head]) => {
        show(newValue)
        select(anchor, head)
      },
      pointer: (place, after, mode) => {
        goalX.current = undefined
        const current = layout.current
        if (current?.offsets.length === 0) {
          select(0, 0)
          return
        }
        const letter = current && letterAt(current, place)
        if (!current || letter === undefined) {
          return
        }
        const text = getText()
        const offset = current.offsets[letter] + (after ? 1 : 0)
        const [anchor] = getSelection()
        if (mode === "extend") {
          select(anchor, offset)
        } else if (mode === "word") {
          let from = current.offsets[letter]
          let to = from + 1
          while (from > 0 && !isSpace(text[from - 1])) from--
          while (to < text.length && !isSpace(text[to])) to++
          select(from, to)
        } else if (mode === "paragraph") {
          const from = text.lastIndexOf("\n", current.offsets[letter]) + 1
          const to = text.indexOf("\n", current.offsets[letter])
          select(from, to === -1 ? text.length : to)
        } else {
          select(offset, offset)
        }
      },
    }))

    // Typing may continue right away, before the page is drawn again.
    useEffect(() => {
      if ("image" in start) {
        started.current = true
        selectImage(start.image)
      } else if (!("letter" in start)) {
        started.current = true
        const end = getText().length
        const [anchor, head] =
          "selection" in start
            ? start.selection
            : start.at === "end"
              ? [end, end]
              : [0, 0]
        select(Math.min(anchor, end), Math.min(head, end))
      }
    }, [])

    // The first place of the caret, once the field was found on the page.
    useEffect(() => {
      if (started.current || !layout.current || !("letter" in start)) {
        return
      }
      started.current = true
      const letter = letterAt(layout.current, start.letter)
      const offset =
        letter === undefined
          ? getText().length
          : layout.current.offsets[letter] + (start.after ? 1 : 0)
      select(offset, offset)
    }, [version])

    // The field changed elsewhere, like in another tab, so the editor shows
    // that, and never writes over it with older text.
    useLayoutEffect(() => {
      if (value !== ownValue.current) {
        const [anchor, head] = getSelection()
        const hadFocus = focused
        show(value)
        const end = getText().length
        if (hadFocus) {
          select(Math.min(anchor, end), Math.min(head, end))
        }
      }
    }, [value])

    useEffect(() => {
      if (rich) {
        onEditor(editor)
        return () => {
          onEditor(null)
          latestOnEmptyLine.current(undefined)
        }
      }
    }, [editor])

    // An empty line of a text without a format gets a place on the page too.
    useEffect(() => {
      if (!rich) {
        latestOnEmptyLine.current(findEmptyTextLine(getText(), getSelection()))
      }
    }, [version])
    useEffect(() => {
      if (!rich) {
        return () => latestOnEmptyLine.current(undefined)
      }
    }, [])

    // ---- The size of a picture

    const [resizing, setResizing] = useState<number>()
    const resize = (event: ReactPointerEvent, side: "left" | "right") => {
      const picture = getSelectedImage()
      const element = picture && findImage(picture)
      const sheet = element?.closest(".preview-sheet")
      if (!editor || !element || !sheet) {
        return
      }
      event.preventDefault()
      const handle = event.currentTarget as HTMLElement
      handle.setPointerCapture(event.pointerId)
      const { width } = element.getBoundingClientRect()
      const percents = editor.getAttributes("image").width as number | null
      const full = percents
        ? width / (percents / 100)
        : sheet.getBoundingClientRect().width * TEXT_PART
      let current = width
      const onMove = (move: PointerEvent) => {
        const moved = move.clientX - event.clientX
        current = Math.max(
          full * 0.05,
          Math.min(full, width + (side === "left" ? -moved : moved)),
        )
        setResizing(current)
      }
      const onUp = () => {
        handle.removeEventListener("pointermove", onMove)
        handle.removeEventListener("pointerup", onUp)
        handle.removeEventListener("pointercancel", onUp)
        setResizing(undefined)
        if (Math.abs(current - width) > 1) {
          editor
            .chain()
            .focus()
            .updateAttributes("image", {
              width: Math.round((current / full) * 100),
            })
            .run()
        }
      }
      handle.addEventListener("pointermove", onMove)
      handle.addEventListener("pointerup", onUp)
      handle.addEventListener("pointercancel", onUp)
    }

    const { caret, image } = drawing
    return (
      <>
        {drawing.selection.map((rect, i) => (
          <div
            key={i}
            className="page-selection"
            data-focused={focused || undefined}
            style={rect}
          />
        ))}
        {image && (
          <div
            className="page-image"
            style={{
              ...image,
              // It stays on the right, where the lines start.
              ...(resizing !== undefined && {
                left: image.left + image.width - resizing,
                width: resizing,
                height: (image.height * resizing) / image.width,
              }),
            }}
          >
            {(["left", "right"] as const).map((side) => (
              <div
                key={side}
                className="page-image-handle"
                data-side={side}
                onPointerDown={(e) => resize(e, side)}
              />
            ))}
          </div>
        )}
        {caret && !image && focused && drawing.selection.length === 0 && (
          // A new element restarts the blinking whenever the caret moves.
          <div
            key={`${caret.left},${caret.top}`}
            className="page-caret"
            style={caret}
          />
        )}
        {tools && caret && (
          <div className="page-item-tools" style={{ top: caret.top }}>
            {tools}
          </div>
        )}
        <div
          className="page-text-input"
          style={caret ? { left: caret.left, top: caret.top } : undefined}
        >
          {rich ? (
            <EditorContent editor={editor} />
          ) : (
            <textarea
              ref={textarea}
              aria-label={field.label}
              defaultValue={value}
              dir="rtl"
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onPaste={(e) => {
                if (getImageFiles(e.clipboardData).length > 0) {
                  e.preventDefault()
                  showFailureMessage(NO_IMAGES)
                }
              }}
              onInput={(e) => {
                // The title is a single line.
                if (field.kind === "title") {
                  const t = e.currentTarget
                  const caretAt = t.selectionStart
                  t.value = t.value.replace(/\n/g, " ")
                  t.setSelectionRange(caretAt, caretAt)
                }
                const { length } = e.currentTarget.value
                report(
                  e.currentTarget.value,
                  length - textLength.current,
                  (e.nativeEvent as InputEvent).isComposing,
                )
                textLength.current = length
                scrollToCaret.current = true
                changed()
              }}
              onSelect={() => {
                scrollToCaret.current = true
                changed()
              }}
              onKeyDown={(e) => {
                if (handleKey(e.nativeEvent)) {
                  e.preventDefault()
                }
              }}
            />
          )}
        </div>
      </>
    )
  },
)

export default PageTextEditor
