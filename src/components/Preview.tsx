import { ActionIcon, Button, Loader, Menu, Tooltip } from "@mantine/core"
import { Editor } from "@tiptap/react"
import {
  CSSProperties,
  memo,
  PointerEvent as ReactPointerEvent,
  ReactNode,
  RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useLocalStorage } from "../hooks"
import { OCDocument } from "../models"
import {
  findField,
  getPageFields,
  isSpace,
  PageField,
  withoutSpaces,
} from "../pageFields"
import { buildStream, getCharBox, getRunTexts } from "../pageText"
import { renderPreview, TemplateParameter, typstReady } from "../typst"
import type { Preview as PreviewContent, PreviewPage } from "../typstClient"
import Icon from "./Icon"
import PageEditor, { PageEditing } from "./PageEditor"
import PageTextEditor, { PageTextEditorHandle } from "./PageTextEditor"
import { EditorRibbon } from "./TypstEditor"

const PREVIEW_DELAY_MS = 350
const FAST_RENDER_MS = 120
// How far from the screen a page is drawn, so that scrolling never shows blanks.
const DRAW_AHEAD = "1000px"

type RenderedPreview = PreviewContent & { source: OCDocument }

/**
 * @param immediate whether to draw every change at once, while the page is
 * being edited, instead of waiting for a pause in the typing
 */
const usePreview = (document: OCDocument, immediate: boolean) => {
  const [preview, setPreview] = useState<RenderedPreview>()
  const [updating, setUpdating] = useState(false)
  const latest = useRef(document)
  latest.current = document
  const running = useRef(false)
  const mounted = useRef(true)
  // Short documents are drawn at once, and long ones after a pause in typing.
  const lastDuration = useRef(0)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    const render = async () => {
      if (running.current) {
        return
      }
      running.current = true
      setUpdating(true)
      try {
        await typstReady
        let rendered
        // The document may change while it is being rendered.
        while (mounted.current && rendered !== latest.current) {
          rendered = latest.current
          const started = performance.now()
          const result = await renderPreview(rendered)
          lastDuration.current = performance.now() - started
          if (result && mounted.current) {
            setPreview({ ...result, source: rendered })
          }
        }
      } finally {
        running.current = false
        setUpdating(false)
      }
    }

    const timer = setTimeout(
      render,
      preview && !immediate && lastDuration.current > FAST_RENDER_MS
        ? PREVIEW_DELAY_MS
        : 0,
    )
    return () => clearTimeout(timer)
  }, [document])

  return { preview, updating }
}

interface Rect {
  left: number
  top: number
  width: number
  height: number
}

/** A field's place on a page. The sizes are relative to the page's width. */
interface Region {
  field: PageField
  offset: number
  rect: Rect
  // Measured on the page, so that the text can be edited in the same layout.
  line?: number
  paragraphGap?: number
  numberWidth?: number
  runHeight: number
  // Where the page was clicked, to put the caret there.
  point: { x: number; y: number }
}

// A list item's number, like "1.", "א." or "(3)".
const NUMBERING = /^\(?[0-9\u05d0-\u05ea]{1,3}[.)]?$|^[.)]$/

const getRuns = (page: Element) => {
  let text = ""
  return {
    runs: [...page.querySelectorAll(".typst-text")].map((element) => {
      const run = {
        element,
        start: text.length,
        text: withoutSpaces(element.querySelector(".tsel")?.textContent ?? ""),
      }
      text += run.text
      return run
    }),
    get text() {
      return text
    },
  }
}

const findRegion = (
  sheet: Element,
  fields: PageField[],
  previousPages: () => string,
  {
    target,
    clientX,
    clientY,
  }: { target: EventTarget | null; clientX: number; clientY: number },
): Region | undefined => {
  const element = (target as Element | null)?.closest(".typst-text")
  if (!element || element.closest("a")) {
    return
  }
  const { runs, text } = getRuns(sheet)
  const run = runs.find((run) => run.element === element)
  if (!run || run.text === "") {
    return
  }
  const runRect = element.getBoundingClientRect()
  const fromLeft = (clientX - runRect.left) / runRect.width
  const part = /[\u0590-\u05ff]/.test(run.text) ? 1 - fromLeft : fromLeft
  const letter = Math.floor(part * run.text.length)
  const match = findField(
    fields,
    text,
    previousPages,
    run.start + Math.max(0, Math.min(letter, run.text.length - 1)),
  )
  if (!match) {
    return
  }

  const matched = runs.filter(
    ({ start, text }) =>
      text !== "" && start < match.end && start + text.length > match.start,
  )
  const rects = matched.map(({ element }) => element.getBoundingClientRect())
  const { left: x, top: y, width } = sheet.getBoundingClientRect()

  // The number of the first list item comes before the field's text.
  let numberRight: number | undefined
  const first = rects[0]
  for (let i = runs.indexOf(matched[0]) - 1; i >= 0; i--) {
    const rect = runs[i].element.getBoundingClientRect()
    if (
      !NUMBERING.test(runs[i].text) ||
      Math.abs(rect.top - first.top) > first.height / 2
    ) {
      break
    }
    rects.push(rect)
    numberRight = Math.max(numberRight ?? 0, rect.right)
  }

  const tops = [...new Set(rects.map((rect) => Math.round(rect.top)))].sort(
    (a, b) => a - b,
  )
  const steps = tops.slice(1).map((top, i) => top - tops[i])
  const line = steps.length > 0 ? Math.min(...steps) : undefined
  const gaps = steps.filter((step) => line && step > line * 1.25)

  const left = Math.min(...rects.map((rect) => rect.left))
  const top = Math.min(...rects.map((rect) => rect.top))
  return {
    field: match.field,
    offset: match.offset,
    rect: {
      left: (left - x) / width,
      top: (top - y) / width,
      width: (Math.max(...rects.map((rect) => rect.right)) - left) / width,
      height: (Math.max(...rects.map((rect) => rect.bottom)) - top) / width,
    },
    line: line && line / width,
    paragraphGap:
      line && gaps.length > 0 ? (Math.min(...gaps) - line) / width : undefined,
    numberWidth:
      numberRight === undefined
        ? undefined
        : (numberRight - first.right) / width,
    runHeight: first.height / width,
    point: { x: clientX, y: clientY },
  }
}

const cqw = (fraction: number) => `${fraction * 100}cqw`

const getEditorStyle = ({
  rect,
  line,
  paragraphGap,
  numberWidth,
  runHeight,
}: Region) =>
  ({
    "--left": cqw(rect.left),
    "--top": cqw(rect.top),
    "--right": cqw(1 - rect.left - rect.width),
    "--height": cqw(rect.height),
    "--run": cqw(runHeight),
    ...(line && { "--line": cqw(line) }),
    ...(paragraphGap && { "--paragraph": cqw(paragraphGap) }),
    ...(numberWidth && { "--number": cqw(numberWidth) }),
  }) as CSSProperties

// The number of letters before every run of a page, without spaces.
const runStarts = new WeakMap<PreviewPage, number[]>()
const getRunStarts = (page: PreviewPage) => {
  let starts = runStarts.get(page)
  if (!starts) {
    let count = 0
    starts = getRunTexts(page).map((text) => {
      const start = count
      for (const c of text) {
        if (!isSpace(c)) {
          count++
        }
      }
      return start
    })
    runStarts.set(page, starts)
  }
  return starts
}

/** The letter of a page under the pointer, or the closest one in its line. */
const hitTest = (sheet: Element, x: number, y: number, anyLine = false) => {
  const runs = [...sheet.querySelectorAll(".preview-page .typst-text")]
  // The run is found from where its letters are drawn, not from what the
  // browser says is under the pointer: Safari answers with the wrong cell of
  // a table, and a long word that spills into the next cell covers it.
  const distanceTo = (left: number, right: number) =>
    x < left ? left - x : x > right ? x - right : 0
  let run: Element | undefined
  let best = Infinity
  for (const candidate of runs) {
    const rect = candidate.getBoundingClientRect()
    if (!anyLine && (y < rect.top - 2 || y > rect.bottom + 2)) {
      continue
    }
    const above =
      y < rect.top ? rect.top - y : y > rect.bottom ? y - rect.bottom : 0
    let across = distanceTo(rect.left, rect.right)
    if (across === 0) {
      const length = candidate.querySelector(".tsel")?.textContent?.length ?? 0
      across = Infinity
      for (let char = 0; char < length && across > 0; char++) {
        const box = getCharBox(candidate, char)
        across = Math.min(across, distanceTo(box.left, box.right))
      }
    }
    const distance = above * 1000 + across
    if (distance < best) {
      best = distance
      run = candidate
    }
  }
  if (!run) {
    return
  }
  const text = run.querySelector(".tsel")?.textContent ?? ""
  best = Infinity
  let result: { char: number; after: boolean } | undefined
  for (let char = 0; char < text.length; char++) {
    const box = getCharBox(run, char)
    const distance =
      x < box.left ? box.left - x : x > box.right ? x - box.right : 0
    if (distance < best) {
      best = distance
      const middle = (box.left + box.right) / 2
      result = { char, after: box.rtl ? x < middle : x > middle }
    }
  }
  return result && { run: runs.indexOf(run), ...result }
}

const PageContent = memo(({ page }: { page: PreviewPage }) => (
  <svg
    className="typst-doc"
    viewBox={`0 0 ${page.width} ${page.height}`}
    dangerouslySetInnerHTML={{ __html: page.svg }}
  />
))

const Page = memo(
  ({
    page,
    index,
    scroller,
    onPointerDown,
    onDrawn,
    children,
  }: {
    page: PreviewPage
    index: number
    scroller: RefObject<HTMLElement>
    onPointerDown: (page: number, event: ReactPointerEvent) => void
    onDrawn: () => void
    children?: ReactNode
  }) => {
    const ref = useRef<HTMLDivElement>(null)
    const [visible, setVisible] = useState(false)

    useEffect(() => {
      const observer = new IntersectionObserver(
        (entries) => setVisible(entries.at(-1)!.isIntersecting),
        { root: scroller.current, rootMargin: DRAW_AHEAD },
      )
      observer.observe(ref.current!)
      return () => observer.disconnect()
    }, [])

    useEffect(onDrawn, [visible, page])

    return (
      <div ref={ref} className="preview-sheet">
        <div
          className="preview-page"
          style={{ aspectRatio: `${page.width} / ${page.height}` }}
          onPointerDown={(e) => onPointerDown(index, e)}
        >
          {visible && <PageContent page={page} />}
        </div>
        {children}
      </div>
    )
  },
)

const SharedShapes = memo(({ shared }: { shared: string }) => (
  <svg
    width="0"
    height="0"
    style={{ position: "absolute" }}
    aria-hidden
    dangerouslySetInnerHTML={{ __html: shared }}
  />
))

const MIN_ZOOM = 20
const MAX_ZOOM = 300

// These are chosen from a list, and not typed on the page.
const CHOSEN_KINDS = ["to", "da", "date", "secretness"]

const Preview = ({
  parameters,
  scroller,
  ...editing
}: {
  parameters: TemplateParameter[]
  scroller: RefObject<HTMLElement>
} & Omit<PageEditing, "setActiveEditor">) => {
  const { document } = editing
  // A field that is typed on the page.
  const [typing, setTyping] = useState<{
    key: string
    start: { letter: number; after: boolean; near: number }
  }>()
  // A field that is chosen from a list, or edited next to the page.
  const [edited, setEdited] = useState<{
    page?: number
    key: string
    region?: Region
  }>()
  const { preview, updating } = usePreview(document, typing !== undefined)
  const fields = useMemo(
    () => getPageFields(document, parameters),
    [document, parameters],
  )
  const emptyFields = fields.filter((field) => field.blocks.length === 0)
  const stream = useMemo(() => buildStream(preview?.pages ?? []), [preview])
  const fresh = preview?.source === document
  const [activeEditor, setActiveEditor] = useState<Editor | null>(null)

  const container = useRef<HTMLDivElement>(null)
  const textEditor = useRef<PageTextEditorHandle>(null)
  // Pages that are drawn, or change their size, move the caret.
  const [layoutVersion, setLayoutVersion] = useState(0)
  const relayout = useCallback(() => setLayoutVersion((v) => v + 1), [])
  useEffect(() => {
    const observer = new ResizeObserver(relayout)
    observer.observe(container.current!)
    return () => observer.disconnect()
  }, [])

  const stopEditing = useCallback(() => {
    setTyping(undefined)
    setEdited(undefined)
  }, [])

  // The pointer handler doesn't change, so pages don't draw again.
  const latest = useRef({ fields, stream, typing, pages: preview?.pages ?? [] })
  latest.current = { fields, stream, typing, pages: preview?.pages ?? [] }

  // Pointer events don't count clicks, so double clicks are counted here.
  const lastClick = useRef({ time: 0, x: 0, y: 0, count: 0 })

  // Phones open the keyboard only for a field that is focused by the tap
  // itself, so this one is focused at once, and the editor takes over.
  const focusTrap = useRef<HTMLTextAreaElement>(null)

  const onPointerDown = useCallback((page: number, e: ReactPointerEvent) => {
    if (e.button !== 0) {
      return
    }
    const sheet = (e.currentTarget as Element).closest(".preview-sheet")!
    if (e.pointerType !== "touch") {
      handlePointer(page, e.nativeEvent, sheet, false)
      return
    }
    // A finger on the page may be scrolling it, so only a tap edits. It is
    // handled on the click that follows, after the browser moved the focus.
    const start = { x: e.clientX, y: e.clientY, time: e.timeStamp }
    const onClick = (click: MouseEvent) => {
      if (
        Math.hypot(click.clientX - start.x, click.clientY - start.y) < 10 &&
        click.timeStamp - start.time < 800
      ) {
        handlePointer(page, click, sheet, true)
      }
    }
    window.addEventListener("click", onClick, { once: true, capture: true })
    // A scroll has no click, so the waiting ends with the next touch.
    window.addEventListener(
      "pointerdown",
      () => window.removeEventListener("click", onClick, { capture: true }),
      { once: true, capture: true },
    )
  }, [])

  const handlePointer = useCallback(
    (startPage: number, e: MouseEvent, startSheet: Element, touch: boolean) => {
      const page = startPage
      const sheet = startSheet
      const last = lastClick.current
      const count =
        e.timeStamp - last.time < 500 &&
        Math.abs(e.clientX - last.x) < 6 &&
        Math.abs(e.clientY - last.y) < 6
          ? (last.count % 3) + 1
          : 1
      lastClick.current = {
        time: e.timeStamp,
        x: e.clientX,
        y: e.clientY,
        count,
      }
      const { fields, stream, typing, pages } = latest.current
      const locate = (
        x: number,
        y: number,
        anyLine = false,
        page = startPage,
        sheet = startSheet,
      ) => {
        const hit = hitTest(sheet, x, y, anyLine)
        if (!hit) {
          return
        }
        const text = getRunTexts(pages[page])[hit.run] ?? ""
        let { char, after } = hit
        // A space belongs to the letter next to it.
        if (isSpace(text[char] ?? "")) {
          const next = [...text.slice(char)].findIndex((c) => !isSpace(c))
          if (next !== -1) {
            char += next
            after = false
          } else {
            while (char > 0 && isSpace(text[char])) {
              char--
            }
            after = true
          }
        }
        let before = 0
        for (let i = 0; i < char; i++) {
          if (!isSpace(text[i])) {
            before++
          }
        }
        const pageLetter = getRunStarts(pages[page])[hit.run] + before
        return {
          pageLetter,
          place: stream.pageStarts[page] + pageLetter,
          after,
        }
      }
      const at = locate(e.clientX, e.clientY)
      // The page's own selection would get in the way.
      e.preventDefault()
      if (!at) {
        stopEditing()
        return
      }
      const pageText = stream.text.slice(
        stream.pageStarts[page],
        stream.pageStarts[page + 1] ?? stream.text.length,
      )
      const match = findField(
        fields,
        pageText,
        () => stream.text.slice(0, stream.pageStarts[page]),
        at.pageLetter,
      )
      if (!match) {
        stopEditing()
        return
      }

      // Dragging selects text, like in any editor, also from the first click.
      const followDrag = () => {
        let last: { x: number; y: number } | undefined
        let frame = 0
        const extend = () => {
          if (!last) {
            return
          }
          const box = scroller.current?.getBoundingClientRect()
          // Between the lines, or past the edge, the closest line is meant.
          const y = box
            ? Math.max(box.top + 1, Math.min(box.bottom - 1, last.y))
            : last.y
          // The page under the pointer, which may be another one.
          const sheets = [
            ...(sheet.parentElement?.querySelectorAll(
              ":scope > .preview-sheet",
            ) ?? []),
          ]
          let toPage = page
          let best = Infinity
          sheets.forEach((candidate, index) => {
            const rect = candidate.getBoundingClientRect()
            const distance =
              y < rect.top
                ? rect.top - y
                : y > rect.bottom
                  ? y - rect.bottom
                  : 0
            if (distance < best && candidate.querySelector(".typst-text")) {
              best = distance
              toPage = index
            }
          })
          const to = locate(last.x, y, true, toPage, sheets[toPage] ?? sheet)
          if (to) {
            textEditor.current?.pointer(to.place, to.after, "extend")
          }
        }
        // Near the top or the bottom, the page scrolls on, like in Docs.
        const autoScroll = () => {
          frame = 0
          const element = scroller.current
          if (!last || !element) {
            return
          }
          const box = element.getBoundingClientRect()
          const EDGE = 40
          const step =
            last.y < box.top + EDGE
              ? -Math.min(EDGE, box.top + EDGE - last.y)
              : last.y > box.bottom - EDGE
                ? Math.min(EDGE, last.y - (box.bottom - EDGE))
                : 0
          if (step === 0) {
            return
          }
          const before = element.scrollTop
          element.scrollTop += step / 2
          if (element.scrollTop !== before) {
            extend()
            frame = requestAnimationFrame(autoScroll)
          }
        }
        const onMove = (move: PointerEvent) => {
          last = { x: move.clientX, y: move.clientY }
          extend()
          if (!frame) {
            frame = requestAnimationFrame(autoScroll)
          }
        }
        const onUp = () => {
          cancelAnimationFrame(frame)
          last = undefined
          window.removeEventListener("pointermove", onMove)
          window.removeEventListener("pointerup", onUp)
          window.removeEventListener("pointercancel", onUp)
        }
        window.addEventListener("pointermove", onMove)
        window.addEventListener("pointerup", onUp)
        window.addEventListener("pointercancel", onUp)
      }

      if (touch && !CHOSEN_KINDS.includes(match.field.kind)) {
        focusTrap.current?.focus({ preventScroll: true })
      }

      if (typing?.key === match.field.key && textEditor.current) {
        textEditor.current.pointer(
          at.place,
          at.after,
          count === 3
            ? "paragraph"
            : count === 2
              ? "word"
              : e.shiftKey
                ? "extend"
                : "set",
        )
        if (count === 1 && !touch) {
          followDrag()
        }
        return
      }

      if (CHOSEN_KINDS.includes(match.field.kind)) {
        const region = findRegion(
          sheet,
          fields,
          () => stream.text.slice(0, stream.pageStarts[page]),
          e,
        )
        setTyping(undefined)
        setEdited(region && { page, region, key: match.field.key })
        return
      }
      setEdited(undefined)
      if (!touch) {
        followDrag()
      }
      setTyping({
        key: match.field.key,
        start: {
          letter: at.place,
          after: at.after,
          near: at.place - match.offset,
        },
      })
    },
    [],
  )

  // Clicking outside of the pages ends the editing.
  useEffect(() => {
    if (!typing) {
      return
    }
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Element
      if (!target.closest(".preview-pages, .page-ribbon, [data-portal]")) {
        stopEditing()
      }
    }
    window.addEventListener("pointerdown", onPointerDown, true)
    return () => window.removeEventListener("pointerdown", onPointerDown, true)
  }, [typing !== undefined])

  const typedField = fields.find((field) => field.key === typing?.key)
  const editedField = fields.find((field) => field.key === edited?.key)
  const editor = edited && editedField && (
    <PageEditor
      key={edited.key}
      {...editing}
      setActiveEditor={setActiveEditor}
      field={editedField}
      offset={edited.region?.offset}
      style={edited.region && getEditorStyle(edited.region)}
      onClose={stopEditing}
    />
  )
  const [nightMode, setNightMode] = useLocalStorage<boolean>({
    key: "Invert Preview Colors",
    defaultValue: false,
  })
  const [zoom, setZoom] = useLocalStorage<number>({
    key: "Preview Zoom",
    defaultValue: 100,
  })
  const changeZoom = (delta: number) =>
    setZoom((z) => Math.max(MIN_ZOOM, Math.min(z + delta, MAX_ZOOM)))

  useEffect(() => {
    const element = scroller.current!
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        changeZoom(e.deltaY > 0 ? -10 : 10)
      }
    }
    element.addEventListener("wheel", onWheel, { passive: false })
    return () => element.removeEventListener("wheel", onWheel)
  }, [])

  return (
    <>
      <div className="page-ribbon">
        {/* Always there, like in Google Docs, and usable while editing. */}
        <div
          className="ribbon-tools"
          data-disabled={!activeEditor || undefined}
        >
          <EditorRibbon editor={activeEditor} />
          {!edited && !typing && (
            <span className="ribbon-hint">לחצו על טקסט בדף כדי לערוך אותו</span>
          )}
        </div>
        <span
          className="preview-status"
          data-visible={(updating && preview !== undefined) || undefined}
          role="status"
        >
          מתעדכן
        </span>
        {emptyFields.length > 0 && (
          <Menu position="bottom-start">
            <Menu.Target>
              <Button
                className="empty-fields"
                variant="subtle"
                color="gray"
                size="compact-sm"
                leftSection={<Icon icon="plus" size={16} />}
              >
                שדות ריקים ({emptyFields.length})
              </Button>
            </Menu.Target>
            <Menu.Dropdown mah={320} style={{ overflowY: "auto" }}>
              {emptyFields.map((field) => (
                <Menu.Item
                  key={field.key}
                  onClick={() => {
                    setTyping(undefined)
                    setEdited({ key: field.key })
                  }}
                >
                  {field.label}
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
        )}
        <div className="preview-tools">
          <Tooltip label="מצב לילה">
            <ActionIcon
              onClick={() => setNightMode(!nightMode)}
              aria-pressed={nightMode}
              aria-label="מצב לילה"
              variant={nightMode ? "light" : undefined}
              color={nightMode ? "primary" : undefined}
            >
              <Icon icon="moon" />
            </ActionIcon>
          </Tooltip>
          <ActionIcon
            onClick={() => changeZoom(-10)}
            disabled={zoom <= MIN_ZOOM}
            aria-label="הקטנת התצוגה"
          >
            <Icon icon="minus" />
          </ActionIcon>
          <button
            className="preview-zoom"
            onClick={() => setZoom(100)}
            title="חזרה לגודל רגיל"
          >
            {zoom}%
          </button>
          <ActionIcon
            onClick={() => changeZoom(10)}
            disabled={zoom >= MAX_ZOOM}
            aria-label="הגדלת התצוגה"
          >
            <Icon icon="plus" />
          </ActionIcon>
        </div>
      </div>
      <textarea
        ref={focusTrap}
        className="page-focus-trap"
        aria-hidden
        tabIndex={-1}
      />
      <div
        ref={container}
        className="preview-pages"
        data-night={nightMode || undefined}
        // At 100%, the page has its real size, an A4 page on the screen.
        style={{ width: `calc(min(100%, 794px) * ${zoom / 100})` }}
      >
        {edited?.page === undefined && editedField && (
          <div className="new-field">
            <div className="field-label">{editedField.label}</div>
            {editor}
          </div>
        )}
        {preview ? (
          <>
            <SharedShapes shared={preview.shared} />
            {preview.pages.map((page, index) => (
              <Page
                key={index}
                page={page}
                index={index}
                scroller={scroller}
                onPointerDown={onPointerDown}
                onDrawn={relayout}
              >
                {edited?.page === index && editor}
              </Page>
            ))}
            {typing && typedField && (
              <PageTextEditor
                key={typing.key}
                ref={textEditor}
                field={typedField}
                rich={typedField.parameter?.isTypst ?? false}
                value={
                  typedField.kind === "title"
                    ? (document.title ?? "")
                    : typedField.value
                }
                defaultContent={typedField.parameter?.defaultContent}
                onChange={(value) =>
                  typedField.kind === "title"
                    ? editing.update({ title: value })
                    : editing.updateParameterAt(typedField.path, value)
                }
                stream={stream}
                fresh={fresh}
                container={container}
                scroller={scroller}
                start={typing.start}
                layoutVersion={layoutVersion}
                onEditor={setActiveEditor}
                onUnmapped={() => {
                  setTyping(undefined)
                  setEdited({ key: typing.key })
                }}
                onClose={stopEditing}
              />
            )}
          </>
        ) : (
          <div
            className="preview-page preview-loading"
            style={{ aspectRatio: "596 / 842" }}
          >
            <Loader size="sm" />
            התצוגה המקדימה בהכנה
          </div>
        )}
      </div>
    </>
  )
}

export default Preview
