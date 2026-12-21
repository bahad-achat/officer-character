import { TextSelection } from "@tiptap/pm/state"
import { Editor, EditorContent, JSONContent, useEditor } from "@tiptap/react"
import {
  forwardRef,
  RefObject,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { editorExtensions } from "../editorExtensions"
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

export type PointerMode = "set" | "extend" | "word" | "paragraph"

export interface PageTextEditorHandle {
  /** Puts the caret before or after a letter of the stream. */
  pointer: (letter: number, after: boolean, mode: PointerMode) => void
}

interface Props {
  field: PageField
  rich: boolean
  value: string
  defaultContent?: JSONContent
  onChange: (value: string) => void
  stream: PageStream
  // Whether the pages show the latest text of the document.
  fresh: boolean
  container: RefObject<HTMLDivElement>
  scroller: RefObject<HTMLElement>
  start: { letter: number; after: boolean; near: number } | "end"
  // Changes when pages are drawn, or change their size.
  layoutVersion: number
  onEditor: (editor: Editor | null) => void
  // The field can't be found on the page, so it's edited elsewhere.
  onUnmapped: () => void
  onClose: () => void
}

interface Layout {
  // The text and its letters, as the pages show them.
  text: string
  offsets: number[]
  map: Int32Array
  // The letter of every place in the stream.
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

const PageTextEditor = forwardRef<PageTextEditorHandle, Props>(
  (
    {
      field,
      rich,
      value,
      defaultContent,
      onChange,
      stream,
      fresh,
      container,
      scroller,
      start,
      layoutVersion,
      onEditor,
      onUnmapped,
      onClose,
    },
    ref,
  ) => {
    const textarea = useRef<HTMLTextAreaElement>(null)
    const latestOnChange = useRef(onChange)
    latestOnChange.current = onChange
    // The text that this editor has, to notice changes made elsewhere.
    const ownValue = useRef(value)
    // Every change of the text or of the selection draws it again.
    const [version, setVersion] = useState(0)
    const changed = () => setVersion((v) => v + 1)
    const [focused, setFocused] = useState(false)
    const scrollToCaret = useRef(true)

    const content = useMemo(
      () => (rich ? parseContent(value, defaultContent) : ""),
      [],
    )
    // The editor keeps the handler that it was created with.
    const keyHandler = useRef<(event: KeyboardEvent) => boolean>(() => false)
    const extensions = useMemo(() => editorExtensions(), [])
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
            onUpdate: ({ editor }) => {
              const newValue = JSON.stringify(editor.getJSON())
              ownValue.current = newValue
              latestOnChange.current(newValue)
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

    const getSelection = (): [number, number] => {
      if (rich) {
        if (!editor) {
          return [0, 0]
        }
        const { anchor, head } = editor.state.selection
        const doc = editor.state.doc
        return [posToOffset(doc, anchor), posToOffset(doc, head)]
      }
      const t = textarea.current
      if (!t) {
        return [0, 0]
      }
      return t.selectionDirection === "backward"
        ? [t.selectionEnd, t.selectionStart]
        : [t.selectionStart, t.selectionEnd]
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

    // ---- Where the text is on the pages

    const layout = useRef<Layout>()
    const near = useRef(start === "end" ? 0 : start.near)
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
      const current = layout.current
      const place = current?.map[letter] ?? -1
      if (!current || place === -1) {
        return undefined
      }
      let box = boxCache.current.get(place)
      if (!box) {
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
      }
      layout.current = { text, offsets, map, places, letters: mapped }
      changed()
    }, [stream, fresh])

    // ---- The caret and the selection

    const caretBox = (offset: number) => {
      const current = layout.current
      if (!current) {
        return undefined
      }
      const { text, offsets } = current
      // The letter after the caret, in the same paragraph.
      // A letter that is on a page that isn't drawn has no box, and then
      // the caret is off the screen anyway.
      const hidden = (letter: number) => current.map[letter] !== -1
      let next = offsets.findIndex((place) => place >= offset)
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
      const previous = next === -1 ? offsets.length - 1 : next - 1
      for (let letter = previous; letter >= 0; letter--) {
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
        const shift = lines * height * 1.6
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
      const caret = caretBox(head)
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

      // The selection is drawn line by line.
      const selection: Rect[] = []
      if (anchor !== head) {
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
      setDrawing({ caret: caretRect, selection })

      // Like any editor, the caret is kept on the screen.
      const view = scroller.current
      if (scrollToCaret.current && caret && view) {
        scrollToCaret.current = false
        const bounds = view.getBoundingClientRect()
        const margin = 48
        if (caret.box.top < bounds.top + margin + 52) {
          view.scrollTop -= bounds.top + margin + 52 - caret.box.top
        } else if (caret.box.bottom > bounds.bottom - margin) {
          view.scrollTop += caret.box.bottom - bounds.bottom + margin
        }
      }
    }, [version, layoutVersion])

    // ---- Moving between lines, like on the page

    const handleKey = (event: KeyboardEvent): boolean => {
      if (event.key === "Escape") {
        onClose()
        return true
      }
      const vertical = event.key === "ArrowUp" || event.key === "ArrowDown"
      const edge =
        (event.key === "Home" || event.key === "End") &&
        !event.ctrlKey &&
        !event.metaKey
      const current = layout.current
      if (!(vertical || edge) || !current) {
        return false
      }
      const [anchor, head] = getSelection()
      const caret = caretBox(head)
      const lines = getLines(current, stream, getBox)
      if (!caret || lines.length === 0) {
        return false
      }
      const middle = (caret.box.top + caret.box.bottom) / 2
      let index = lines.findIndex(
        (line) =>
          middle >= line.top - 1 &&
          middle <= line.bottom + 1 &&
          line.letters.some((letter) => getBox(letter) !== undefined),
      )
      if (index === -1) {
        index = 0
      }
      let offset: number
      if (edge) {
        const letters = lines[index].letters
        offset =
          event.key === "Home"
            ? current.offsets[Math.min(...letters)]
            : current.offsets[Math.max(...letters)] + 1
      } else {
        const target = index + (event.key === "ArrowUp" ? -1 : 1)
        if (target < 0) {
          offset = 0
        } else if (target >= lines.length) {
          offset = getText().length
        } else {
          // The place in the other line that is closest to the caret.
          let best = Infinity
          offset = head
          for (const letter of lines[target].letters) {
            const box = getBox(letter)!
            for (const [x, after] of [
              [leadingEdge(box), 0],
              [trailingEdge(box), 1],
            ] as const) {
              if (Math.abs(x - caret.x) < best) {
                best = Math.abs(x - caret.x)
                offset = current.offsets[letter] + after
              }
            }
          }
        }
      }
      select(event.shiftKey ? anchor : offset, offset)
      return true
    }

    keyHandler.current = handleKey

    // ---- Pointing on the page

    useImperativeHandle(ref, () => ({
      pointer: (place, after, mode) => {
        const current = layout.current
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
          let to = text.indexOf("\n", current.offsets[letter])
          select(from, to === -1 ? text.length : to)
        } else {
          select(offset, offset)
        }
      },
    }))

    // The first place of the caret, once the field was found on the page.
    const started = useRef(false)
    useEffect(() => {
      if (started.current || !layout.current) {
        return
      }
      started.current = true
      if (start === "end") {
        const end = getText().length
        select(end, end)
      } else {
        const letter = letterAt(layout.current, start.letter)
        const offset =
          letter === undefined
            ? getText().length
            : layout.current.offsets[letter] + (start.after ? 1 : 0)
        select(offset, offset)
      }
    }, [version])

    // The field changed elsewhere, like in another tab, so the editor shows
    // that, and never writes over it with older text.
    useLayoutEffect(() => {
      if (value === ownValue.current) {
        return
      }
      ownValue.current = value
      if (rich && editor) {
        editor.commands.setContent(parseContent(value, defaultContent), false)
      } else if (textarea.current) {
        textarea.current.value = value
      }
      changed()
    }, [value])

    useEffect(() => {
      if (rich) {
        onEditor(editor)
        return () => onEditor(null)
      }
    }, [editor])

    const caret = drawing.caret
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
        {caret && focused && drawing.selection.length === 0 && (
          // A new element restarts the blinking whenever the caret moves.
          <div
            key={`${caret.left},${caret.top}`}
            className="page-caret"
            style={caret}
          />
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
              onInput={(e) => {
                // The title is a single line.
                if (field.kind === "title") {
                  const t = e.currentTarget
                  const caretAt = t.selectionStart
                  t.value = t.value.replace(/\n/g, " ")
                  t.setSelectionRange(caretAt, caretAt)
                }
                ownValue.current = e.currentTarget.value
                latestOnChange.current(e.currentTarget.value)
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
