import { ActionIcon, Button, Loader, Menu, Tooltip } from "@mantine/core"
import { notifications } from "@mantine/notifications"
import { Editor } from "@tiptap/react"
import {
  CSSProperties,
  memo,
  DragEvent as ReactDragEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
  RefObject,
  useCallback,
  useEffect,
  useMemo,
  useInsertionEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { flushSync } from "react-dom"
import { useLocalStorage } from "../hooks"
import { OCDocument } from "../models"
import {
  findField,
  getPageFields,
  isSpace,
  PageField,
  withoutSpaces,
} from "../pageFields"
import { getImageFiles } from "../images"
import { PageHistory } from "../pageHistory"
import {
  addFirstItems,
  findItem,
  getIn,
  isSameContent,
  PageItem,
} from "../pageItems"
import {
  alignField,
  buildStream,
  getCharBox,
  getGlyph,
  getRunTexts,
  isShapeless,
  locate as locatePlace,
} from "../pageText"
import {
  EmptyLine,
  findCaretLine,
  FieldPlace,
  findFields,
  isFieldBlank,
  isFieldEmpty,
  isTyped,
  MarkedField,
  markFields,
} from "../placeholders"
import { showFailureMessage } from "../ui-utilities"
import { renderPreview, TemplateParameter, typstReady } from "../typst"
import type { Preview as PreviewContent, PreviewPage } from "../typstClient"
import {
  ADDED_PARTS,
  AddedPart,
  canAddParts,
  createPart,
  findPartOfField,
  getAddedParts,
  insertPart,
  movePart,
} from "../documentParts"
import Icon from "./Icon"
import PageFind from "./PageFind"
import { defer } from "../deferred"
import { loadSnapshot, PageSnapshot, saveSnapshot } from "../previewCache"
import { TEMPLATES } from "../templates"
import PageEditor, { PageEditing } from "./PageEditor"
import PartsMenu from "./PartsMenu"
import PageTextEditor, {
  EditingStart,
  getHistoryKey,
  LeaveDirection,
  NO_IMAGES,
  PageImage,
  PageTextEditorHandle,
} from "./PageTextEditor"
import { patchSvg } from "../svgPatch"
import { EditorRibbon } from "./TypstEditor"

const PREVIEW_DELAY_MS = 350
const FAST_RENDER_MS = 120
// How long the pages may be behind the text before it is told.
const UPDATING_AFTER_MS = 150
// How far from the screen a page is drawn, so that scrolling never shows blanks.
const DRAW_AHEAD = "1000px"

/** A field in one of the places that the template shows it in. */
interface FieldPart {
  key: string
  near: number
  empty: boolean
  // The place of every letter in the stream, or -1.
  letters: Int32Array
}

/** A part of a field that is in one line, with the places of its letters. */
interface FieldRun {
  field: PageField
  near: number
  empty: boolean
  page: number
  run: number
  letters: number[]
}

type RenderedPreview = PreviewContent & { source: OCDocument }

/**
 * @param document what to draw, which may have texts in its empty fields
 * @param original the document itself, which is drawn if the other one can't be
 * @param immediate whether to draw every change at once, while the page is
 * being edited, instead of waiting for a pause in the typing
 */
const usePreview = (
  document: OCDocument,
  original: OCDocument,
  immediate: boolean,
) => {
  const [preview, setPreview] = useState<RenderedPreview>()
  const [updating, setUpdating] = useState(false)
  const latest = useRef({ document, original })
  latest.current = { document, original }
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

  // Before the screen is painted, so that a typed letter doesn't wait for a
  // frame that shows nothing new.
  useLayoutEffect(() => {
    const render = async () => {
      if (running.current) {
        return
      }
      running.current = true
      // Told only when it takes long enough to be noticed, so that a letter
      // isn't drawn between two more renders of the page.
      const slow = setTimeout(() => setUpdating(true), UPDATING_AFTER_MS)
      try {
        await typstReady
        let rendered
        // The document may change while it is being rendered.
        while (mounted.current && rendered !== latest.current.document) {
          rendered = latest.current.document
          const started = performance.now()
          const result = await renderPreview(rendered, latest.current.original)
          lastDuration.current = performance.now() - started
          if (result && mounted.current) {
            setPreview({ ...result, source: rendered })
          }
        }
      } finally {
        running.current = false
        clearTimeout(slow)
        if (mounted.current) {
          setUpdating(false)
        }
      }
    }

    const delay =
      preview && !immediate && lastDuration.current > FAST_RENDER_MS
        ? PREVIEW_DELAY_MS
        : 0
    if (immediate && delay === 0) {
      render()
      return
    }
    const timer = setTimeout(render, delay)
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

/** Which fields there are, without their texts. */
const getShape = (fields: PageField[]) => fields.map(({ key }) => key).join()

// Changes that aren't in one text field, as they are called in the history.
const PROPERTY_KEY = "property/"
const ITEMS_KEY = "items/"
const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform)

/**
 * The answer under the pointer, in forms that have answers to choose from. It
 * is found by its place, since Safari doesn't tell what is under the pointer.
 */
const getChoice = (e: ReactMouseEvent) => {
  const url = (link: Element | null) =>
    link?.getAttribute("xlink:href") ?? link?.getAttribute("href") ?? ""
  const isUnder = (link: Element) => {
    const rect = link.getBoundingClientRect()
    return (
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom
    )
  }
  const links = [...e.currentTarget.querySelectorAll(".preview-page a")]
  const link =
    links.find((link) => url(link).startsWith("choice:") && isUnder(link)) ??
    // Chosen with the keyboard.
    (e.detail === 0 ? (e.target as Element).closest("a") : null)
  return url(link).startsWith("choice:")
    ? url(link).slice("choice:".length)
    : undefined
}

/** The letter of a page under the pointer, or the closest one in its line. */
const hitTest = (sheet: Element, x: number, y: number) => {
  const runs = [...sheet.querySelectorAll(".preview-page .typst-text")]
  // The run is found from where its letters are drawn, not from what the
  // browser says is under the pointer: Safari answers with the wrong cell of
  // a table, and a long word that spills into the next cell covers it.
  const distanceTo = (left: number, right: number) =>
    x < left ? left - x : x > right ? x - right : 0
  let run: Element | undefined
  let best = Infinity
  let distanceAbove = 0
  for (const candidate of runs) {
    const rect = candidate.getBoundingClientRect()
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
      distanceAbove = above
      run = candidate
    }
  }
  if (!run) {
    return
  }
  const { height } = run.getBoundingClientRect()
  return {
    run: runs.indexOf(run),
    ...hitRun(run, x),
    // How far the line is, in heights of a line.
    distance: distanceAbove / Math.max(height, 1),
  }
}

/** The letter of a run that is the closest to a place in its line. */
const hitRun = (run: Element, x: number) => {
  const text = run.querySelector(".tsel")?.textContent ?? ""
  let best = Infinity
  let result = { char: 0, after: false }
  for (let char = 0; char < text.length; char++) {
    if (isShapeless(text[char])) {
      continue
    }
    const box = getCharBox(run, char)
    const distance =
      x < box.left ? box.left - x : x > box.right ? x - box.right : 0
    if (distance < best) {
      best = distance
      const middle = (box.left + box.right) / 2
      result = { char, after: box.rtl ? x < middle : x > middle }
    }
  }
  return result
}

const PageContent = memo(({ page }: { page: PreviewPage }) => {
  const ref = useRef<SVGSVGElement>(null)
  // What React draws: the first drawing. Later ones are patched into it, so
  // that a typed letter redraws its line and not the whole page.
  const [first] = useState(page.svg)
  const drawn = useRef(first)

  // Runs before any effect that measures the page.
  useInsertionEffect(() => {
    const svg = ref.current
    if (!svg || drawn.current === page.svg) {
      return
    }
    try {
      patchSvg(svg, page.svg)
    } catch (e) {
      console.error("Failed to patch the page", e)
      svg.innerHTML = page.svg
      if (import.meta.env.VITE_CHECK_PATCH) {
        throw e
      }
    }
    drawn.current = page.svg
  }, [page.svg])

  return (
    <svg
      ref={ref}
      className="typst-doc"
      viewBox={`0 0 ${page.width} ${page.height}`}
      dangerouslySetInnerHTML={{ __html: first }}
    />
  )
})

const Page = memo(
  ({
    page,
    index,
    scroller,
    onPointerDown,
    onDrawn,
    placeholders,
    children,
  }: {
    page: PreviewPage
    index: number
    // The letters of the page that only show where an empty field is.
    placeholders?: { run: number; char: number }[]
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

    // Runs before the page is seen, so these texts are never shown in black.
    useLayoutEffect(() => {
      const runs = ref.current!.querySelectorAll(".typst-text")
      ref
        .current!.querySelectorAll(".page-empty")
        .forEach((shape) => shape.classList.remove("page-empty"))
      placeholders?.forEach(({ run, char }) => {
        const shape = runs[run] && getGlyph(runs[run], char)
        shape?.glyphs[shape.glyph].classList.add("page-empty")
      })
    }, [visible, page, placeholders])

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

// A click between lines means the closest one. Farther than that, it means
// the closest text that can be written, and not the template's own text.
const MAX_LINE_DISTANCE = 1.5
const NO_LETTER = -1

const MIN_ZOOM = 20
const SNAPSHOT_DELAY_MS = 1500
const MAX_ZOOM = 300

// These are chosen from a list, and not typed on the page.
const CHOSEN_KINDS = ["to", "da", "date", "secretness"]

const Preview = ({
  name,
  parameters,
  pageOnly,
  scroller,
  findRequest,
  ...editing
}: {
  // The name that the document is saved with.
  name: string
  parameters: TemplateParameter[]
  // Whether there is no form next to the page.
  pageOnly: boolean
  scroller: RefObject<HTMLElement>
  // Changes when the search in the pages is asked for from outside.
  findRequest: number
} & Omit<PageEditing, "setActiveEditor">) => {
  const { document } = editing
  // A field that is typed on the page.
  const [typing, setTyping] = useState<{ key: string; start: EditingStart }>()
  // A field that is chosen from a list, or edited next to the page.
  const [edited, setEdited] = useState<{
    page?: number
    key: string
    region?: Region
  }>()
  const fields = useMemo(
    () => getPageFields(document, parameters),
    [document, parameters],
  )
  const emptyFields = fields.filter(isFieldEmpty)

  // Next to the form, only the field that is typed in needs a place.
  const [showEmpty, setShowEmpty] = useLocalStorage<boolean>({
    key: "Show Empty Fields",
    defaultValue: true,
  })
  const showAll = pageOnly && showEmpty
  const typedField = fields.find(({ key }) => key === typing?.key)
  const typedEmptyKey =
    typedField && isFieldBlank(typedField) ? typedField.key : undefined
  const [emptyLine, setEmptyLine] = useState<EmptyLine>()
  // The pages may be a moment behind the text, so every document that is drawn
  // keeps the fields that it was drawn with.
  const drawnWith = useRef(
    new WeakMap<
      OCDocument,
      { fields: PageField[]; marked: MarkedField[]; shape: string }
    >(),
  )
  const drawn = useMemo(() => {
    const { document: drawn, marked } = markFields(
      document,
      fields,
      ({ key }) => showAll || key === typedEmptyKey,
      emptyLine,
    )
    drawnWith.current.set(drawn, {
      fields,
      marked,
      shape: getShape(fields),
    })
    return drawn
  }, [
    document,
    fields,
    showAll,
    showAll ? undefined : typedEmptyKey,
    emptyLine,
  ])

  const { preview, updating } = usePreview(
    drawn,
    document,
    typing !== undefined,
  )
  const [snapshot, setSnapshot] = useState<PageSnapshot>()
  useEffect(() => {
    let isCurrent = true
    loadSnapshot(name, document.modificationDate).then(
      (snapshot) => isCurrent && setSnapshot(snapshot),
    )
    return () => {
      isCurrent = false
    }
  }, [name])
  // Kept a moment after the page is drawn, and not on every letter.
  useEffect(() => {
    if (preview) {
      const { source, pages, shared } = preview
      defer(
        "snapshot",
        () => saveSnapshot(name, source.modificationDate, pages, shared),
        SNAPSHOT_DELAY_MS,
      )
    }
  }, [preview])

  const stream = useMemo(() => buildStream(preview?.pages ?? []), [preview])
  const fresh = preview?.source === drawn
  const starts = useMemo(
    () =>
      preview
        ? findFields(
            preview.pages,
            stream,
            drawnWith.current.get(preview.source)?.marked ?? [],
          )
        : [],
    [preview],
  )
  // Those that are empty, with their gray texts.
  const places = useMemo(
    () =>
      starts.filter(
        (place): place is Required<FieldPlace> => place.end !== undefined,
      ),
    [starts],
  )
  const caretLine = useMemo(
    () => (emptyLine && preview ? findCaretLine(preview.pages) : undefined),
    [preview, emptyLine],
  )
  const pagePlaceholders = useMemo(() => {
    const pages: { run: number; char: number }[][] = []
    for (const { start, end } of places) {
      for (let place = start; place < end; place++) {
        const { page, run, char } = locatePlace(stream, place)
        ;(pages[page] ??= []).push({ run, char })
      }
    }
    return pages
  }, [places])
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

  // ---- Looking for a text in the pages

  // How many times the search was asked for, while it's open.
  const [find, setFind] = useState<number>()
  const openFind = () => setFind((count) => (count ?? 0) + 1)
  useEffect(() => {
    if (findRequest > 0) {
      openFind()
    }
  }, [findRequest])
  // The browser's own search finds nothing in the pages, which are drawings.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isFind =
        (e.ctrlKey || e.metaKey) &&
        !e.altKey &&
        !e.shiftKey &&
        (e.code === "KeyF" || e.key.toLowerCase() === "f")
      const isShown = (container.current?.getClientRects().length ?? 0) > 0
      // A dialog over the pages is searched by the browser.
      const inDialog = (e.target as Element).closest?.("[role=dialog]")
      if (isFind && isShown && !inDialog) {
        e.preventDefault()
        openFind()
      }
    }
    window.addEventListener("keydown", onKeyDown, true)
    return () => window.removeEventListener("keydown", onKeyDown, true)
  }, [])

  const stopEditing = useCallback(() => {
    setTyping(undefined)
    setEdited(undefined)
  }, [])

  // The pointer handler doesn't change, so pages don't draw again.
  // When an item was added or deleted, the ones after it have other names than
  // the pages have, until they're drawn.
  const seen = preview && drawnWith.current.get(preview.source)
  const pageFields =
    seen && (fresh || seen.shape === getShape(fields)) ? seen.fields : []
  const state = {
    fields,
    pageFields,
    stream,
    typing,
    places,
    starts,
    pages: preview?.pages ?? [],
    parameters,
    editing,
  }
  const latest = useRef(state)
  latest.current = state

  // ---- Finding fields on the pages

  // Which field every letter of the pages belongs to. Only needed for pointing
  // and moving, so it's made the first time after the pages change.
  const letterMap = useRef<{
    starts: FieldPlace[]
    fields: PageField[]
    // The place in `parts` of every letter of the stream, or -1.
    owner: Int32Array
    parts: FieldPart[]
  }>()
  const getLetterMap = () => {
    const { pageFields, starts, stream } = latest.current
    const last = letterMap.current
    if (last && last.starts === starts && last.fields === pageFields) {
      return last
    }
    const owner = new Int32Array(stream.text.length).fill(-1)
    const parts: FieldPart[] = []
    const byKey = new Map(pageFields.map((field) => [field.key, field]))
    for (const { key, start, end } of starts) {
      const field = byKey.get(key)
      if (!field) {
        continue
      }
      let count = 0
      const letters =
        end !== undefined
          ? Int32Array.from({ length: end - start }, (_, i) => start + i)
          : alignField(
              field.blocks.join(""),
              stream,
              start,
              new Set(field.blocks.map(({ length }) => (count += length) - 1)),
            )
      letters.forEach((place) => {
        if (place !== -1) {
          owner[place] = parts.length
        }
      })
      parts.push({ key, near: start, empty: end !== undefined, letters })
    }
    letterMap.current = { starts, fields: pageFields, owner, parts }
    return letterMap.current
  }

  /** The field of a letter of a page, and where the field starts. */
  const fieldAt = (page: number, pageLetter: number) => {
    const { fields, pageFields, stream } = latest.current
    const pageStart = stream.pageStarts[page]
    const place = pageStart + pageLetter
    const { owner, parts } = getLetterMap()
    const part = parts[owner[place]]
    if (part) {
      const field = fields.find(({ key }) => key === part.key)
      return field && { field, near: part.near, empty: part.empty }
    }
    // Fields that are chosen have no number, so their text tells.
    const marked = new Set(parts.map(({ key }) => key))
    const match = findField(
      pageFields.filter(({ key }) => !marked.has(key)),
      stream.text.slice(
        pageStart,
        stream.pageStarts[page + 1] ?? stream.text.length,
      ),
      () => stream.text.slice(0, pageStart),
      pageLetter,
    )
    const field = fields.find(({ key }) => key === match?.field.key)
    return match && field && { field, near: place - match.offset, empty: false }
  }

  /**
   * Where a field starts on the pages, if it's there.
   *
   * @param near the closest one is meant, when the template repeats the field
   */
  const findPlace = ({ key }: PageField, near = 0) => {
    const { pageFields, starts } = latest.current
    if (pageFields.length === 0) {
      return undefined
    }
    return starts
      .filter((place) => place.key === key)
      .sort((a, b) => Math.abs(a.start - near) - Math.abs(b.start - near))[0]
      ?.start
  }

  /**
   * The letters of all the fields that can be typed in, run by run. The rest of
   * the page is the template's own text.
   */
  const getFieldRuns = (accept: (field: PageField) => boolean) => {
    const { fields, stream } = latest.current
    const found: FieldRun[] = []
    for (const { key, near, empty, letters } of getLetterMap().parts) {
      const field = fields.find((field) => field.key === key)
      if (!field || !accept(field)) {
        continue
      }
      let last: FieldRun | undefined
      for (const place of letters) {
        if (place === -1) {
          continue
        }
        const { page, run } = locatePlace(stream, place)
        if (last?.page !== page || last.run !== run) {
          last = { field, near, empty, page, run, letters: [] }
          found.push(last)
        }
        last.letters.push(place)
      }
    }
    return found
  }

  /** The letter of a field that is the closest to a place in its line. */
  const startAt = (
    { near, empty, page, run, letters }: FieldRun,
    x: number,
  ): EditingStart => {
    const { stream } = latest.current
    const element = getSheets()[page].querySelectorAll(".typst-text")[run]
    let start: EditingStart = { near, at: "start" }
    let best = Infinity
    if (!empty) {
      for (const place of letters) {
        const box = getCharBox(element, locatePlace(stream, place).char)
        const middle = (box.left + box.right) / 2
        if (Math.abs(x - middle) < best) {
          best = Math.abs(x - middle)
          start = {
            near,
            letter: place,
            after: box.rtl ? x < middle : x > middle,
          }
        }
      }
    }
    return start
  }

  /**
   * The field that a click below all the text of a page means: the first one
   * after that text that nothing was written in yet, and so isn't on the page.
   */
  const findEmptyBelow = (page: number, y: number) => {
    const { fields } = latest.current
    const isText = (field: PageField) =>
      isTyped(field) && !CHOSEN_KINDS.includes(field.kind)
    const runs = getFieldRuns(isText)
    const drawn = new Set(runs.map(({ field }) => field.key))
    const hidden = fields.filter(
      (field) => isText(field) && isFieldEmpty(field) && !drawn.has(field.key),
    )
    if (hidden.length === 0) {
      return undefined
    }
    let lowest: FieldRun | undefined
    let bottom = -Infinity
    for (const run of runs) {
      const rect = run.page === page ? getFieldRect(run) : undefined
      if (rect && rect.bottom > bottom) {
        bottom = rect.bottom
        lowest = run
      }
    }
    if (!lowest) {
      // Nothing is written on this page: the main text first.
      return hidden.find(({ parameter }) => parameter?.isTypst) ?? hidden[0]
    }
    if (y <= bottom) {
      return undefined
    }
    const after = fields.indexOf(lowest.field)
    return hidden.find((field) => fields.indexOf(field) > after)
  }

  /**
   * The line of a text field of the page that is the closest to a point: by
   * height first, and along the line between those of the same height.
   */
  const findClosestRun = (page: number, x: number, y: number) => {
    let closest: FieldRun | undefined
    let best = Infinity
    for (const run of getFieldRuns(
      ({ kind }) => !CHOSEN_KINDS.includes(kind),
    )) {
      const rect = run.page === page ? getFieldRect(run) : undefined
      if (!rect) {
        continue
      }
      const above =
        y < rect.top ? rect.top - y : y > rect.bottom ? y - rect.bottom : 0
      const across =
        x < rect.left ? rect.left - x : x > rect.right ? x - rect.right : 0
      const distance = above * 1000 + across
      if (distance < best) {
        best = distance
        closest = run
      }
    }
    return closest
  }

  /** The place of a field's part of a run on the screen. */
  const getFieldRect = ({ page, run, letters }: FieldRun) => {
    const { stream } = latest.current
    const element = getSheets()[page]?.querySelectorAll(".typst-text")[run]
    if (!element) {
      return undefined
    }
    const boxes = [letters[0], letters.at(-1)!].map((place) =>
      getCharBox(element, locatePlace(stream, place).char),
    )
    return {
      left: Math.min(...boxes.map(({ left }) => left)),
      right: Math.max(...boxes.map(({ right }) => right)),
      top: boxes[0].top,
      bottom: boxes[0].bottom,
    }
  }

  // ---- Pictures

  const getHref = (image: Element) =>
    image.getAttribute("xlink:href") ?? image.getAttribute("href") ?? ""

  /** The pictures of the fields, in the order that the template has them. */
  const getFieldImages = (src: string) =>
    latest.current.fields.flatMap(({ key, value, parameter }) => {
      const count =
        parameter?.isTypst && typeof value === "string"
          ? value.split(JSON.stringify(src)).length - 1
          : 0
      return Array.from({ length: count }, (_, index) => ({ key, src, index }))
    })

  const countImages = (svg: string, src: string) =>
    svg.split(`"${src}"`).length - 1

  /** The picture of a field that is under the pointer. */
  const getImageAt = (page: number, sheet: Element, e: MouseEvent) => {
    const images = [...sheet.querySelectorAll(".typst-image")]
    const under = images.find((image) => {
      const rect = image.getBoundingClientRect()
      return (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      )
    })
    if (!under) {
      return undefined
    }
    const src = getHref(under)
    const before =
      latest.current.pages
        .slice(0, page)
        .reduce((count, { svg }) => count + countImages(svg, src), 0) +
      images
        .slice(0, images.indexOf(under))
        .filter((image) => getHref(image) === src).length
    return getFieldImages(src)[before]
  }

  const findImage = (key: string, { src, index }: PageImage) => {
    let nth = getFieldImages(src).findIndex(
      (image) => image.key === key && image.index === index,
    )
    const { pages } = latest.current
    for (let page = 0; nth >= 0 && page < pages.length; page++) {
      const count = countImages(pages[page].svg, src)
      if (nth < count) {
        return [
          ...(getSheets()[page]?.querySelectorAll(".typst-image") ?? []),
        ].filter((image) => getHref(image) === src)[nth]
      }
      nth -= count
    }
    return undefined
  }

  const onDrop = (e: ReactDragEvent) => {
    const files = getImageFiles(e.dataTransfer)
    const sheet = (e.target as Element).closest(".preview-sheet")
    if (files.length === 0) {
      return
    }
    e.preventDefault()
    if (sheet) {
      flushSync(() =>
        handlePointer(getSheets().indexOf(sheet), e.nativeEvent, sheet, true),
      )
      // The editor puts its caret in place first.
      setTimeout(() => {
        if (!textEditor.current?.insertImages(files)) {
          showFailureMessage(NO_IMAGES)
        }
      }, 60)
    }
  }

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (
        e.target === window.document.body &&
        getImageFiles(e.clipboardData).length > 0
      ) {
        showFailureMessage(
          "לחצו קודם על המקום בדף שבו התמונה צריכה להיות, ואז הדביקו.",
        )
      }
    }
    window.addEventListener("paste", onPaste)
    return () => window.removeEventListener("paste", onPaste)
  }, [])

  const getSheets = () => [
    ...(container.current?.querySelectorAll(".preview-sheet") ?? []),
  ]

  /** Edits a field that wasn't pointed at, so it may be far on another page. */
  const moveTo = (key: string, start: EditingStart) => {
    const { stream } = latest.current
    if (start.near !== undefined && start.near < stream.text.length) {
      const sheet = getSheets()[locatePlace(stream, start.near).page]
      // Pages that are far away are only drawn once they are close.
      if (sheet && !sheet.querySelector(".typst-text")) {
        sheet.scrollIntoView({ block: "start" })
      }
    }
    setEdited(undefined)
    setTyping({ key, start })
  }

  const leaveField = (
    direction: LeaveDirection,
    from: { x: number; top: number; bottom: number } | undefined,
    withEmpty: boolean,
  ) => {
    const { fields, typing } = latest.current
    if (!typing) {
      return false
    }
    if (!from) {
      let order = fields
        .filter(
          (field) => isTyped(field) && (withEmpty || !isFieldEmpty(field)),
        )
        .map((field) => ({ field, place: findPlace(field) }))
      const current = order.find(({ field }) => field.key === typing.key)
      // A field that was just added isn't on the pages yet, so its neighbors
      // are the ones that it has in the form.
      if (current?.place !== undefined) {
        order = order
          .filter(({ place }) => place !== undefined)
          .sort((a, b) => a.place! - b.place!)
      }
      const next =
        order[order.indexOf(current!) + (direction === "next" ? 1 : -1)]
      if (!current || !next) {
        return false
      }
      moveTo(next.field.key, {
        near: next.place,
        at: direction === "next" && !withEmpty ? "start" : "end",
      })
      return true
    }

    // The closest line above or below that belongs to another field.
    const down = direction === "down"
    const runs = getFieldRuns(({ key }) => key !== typing.key)
    const rects = new Map(runs.map((run) => [run, getFieldRect(run)]))
    // Fields that are next to this one, like in the same row of a table, start
    // before it ends, so they aren't below it.
    const isBeside = (field: PageField) =>
      runs.some((run) => {
        const rect = run.field === field && rects.get(run)
        return (
          rect &&
          (down
            ? rect.top < from.bottom - 3 && rect.bottom > from.top + 3
            : rect.bottom > from.top + 3 && rect.top < from.bottom - 3)
        )
      })
    let best = Infinity
    let target: FieldRun | undefined
    for (const run of runs) {
      const rect = rects.get(run)
      if (!rect) {
        continue
      }
      const away = down ? rect.top - from.bottom : from.top - rect.bottom
      const beside = Math.max(0, rect.left - from.x, from.x - rect.right)
      const score = away + beside * 0.15
      if (away > -3 && score < best && !isBeside(run.field)) {
        best = score
        target = run
      }
    }
    if (!target) {
      return false
    }
    moveTo(target.field.key, startAt(target, from.x))
    return true
  }

  /** The place in the stream of a letter in a run of a page. */
  const toLetter = (
    page: number,
    run: number,
    { char, after }: { char: number; after: boolean },
  ) => {
    const { stream, pages } = latest.current
    const text = pages[page] && getRunTexts(pages[page])[run]
    if (!text) {
      return
    }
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
    if (isSpace(text[char])) {
      return
    }
    let before = 0
    for (let i = 0; i < char; i++) {
      if (!isSpace(text[i])) {
        before++
      }
    }
    const pageLetter = getRunStarts(pages[page])[run] + before
    return { pageLetter, place: stream.pageStarts[page] + pageLetter, after }
  }

  // ---- Undoing

  const [pageHistory] = useState(() => new PageHistory())
  const getValue = (key: string) => {
    const field = latest.current.fields.find((field) => field.key === key)
    return field?.kind === "title"
      ? (latest.current.editing.document.title ?? "")
      : field?.value
  }
  const setFieldValue = (field: PageField, value: string) => {
    const { update, updateParameterAt } = latest.current.editing
    if (field.kind === "title") {
      update({ title: value })
    } else {
      updateParameterAt(field.path, value)
    }
  }
  const getProperty = (name: string) =>
    JSON.stringify(
      latest.current.editing.document[name as keyof OCDocument] ?? null,
    )

  /** A date, recipients and so on, which are chosen and not typed. */
  const updateProperties = (changes: Partial<OCDocument>) => {
    for (const [name, value] of Object.entries(changes)) {
      pageHistory.record({
        key: PROPERTY_KEY + name,
        before: getProperty(name),
        after: JSON.stringify(value ?? null),
        selectionBefore: [0, 0],
        selectionAfter: [0, 0],
        growth: 0,
        composing: false,
        time: performance.now(),
      })
    }
    latest.current.editing.update(changes)
  }

  const isCurrent = (key: string, value: string) =>
    key.startsWith(ITEMS_KEY)
      ? isSameContent(
          getIn(
            latest.current.editing.document.parameters,
            JSON.parse(key.slice(ITEMS_KEY.length)),
          ),
          JSON.parse(value),
        )
      : key.startsWith(PROPERTY_KEY)
        ? getProperty(key.slice(PROPERTY_KEY.length)) === value
        : getValue(key) === value

  /** Typing goes on right away, even before the pages show the change. */
  const continueIn = (key: string | undefined) => {
    setEdited(undefined)
    setTyping(key === undefined ? undefined : { key, start: { at: "end" } })
  }

  const setItems = (
    path: (string | number)[],
    items: any[],
    focusAfter?: string,
  ) => {
    const { editing, typing } = latest.current
    pageHistory.record({
      key: ITEMS_KEY + JSON.stringify(path),
      before: JSON.stringify(getIn(editing.document.parameters, path) ?? []),
      after: JSON.stringify(items),
      selectionBefore: [0, 0],
      selectionAfter: [0, 0],
      growth: 0,
      composing: false,
      time: performance.now(),
      focusBefore: typing?.key,
      focusAfter,
    })
    editing.updateParameterAt(path, items)
    continueIn(focusAfter)
  }

  /** The first field of an item that can be typed in. */
  const getItemKey = ({ path, parameter }: PageItem, index: number) => {
    const child = parameter.children?.find(
      ({ variadic, isImage, isData, options }) =>
        !variadic && !isImage && !isData && !options,
    )
    return child && ["parameter", ...path, index, child.name].join("/")
  }

  const setAddedParts = (
    parts: AddedPart[] | undefined,
    id: string,
    field = "title",
  ) => {
    if (parts) {
      const index = parts.findIndex((part) => part.id === id)
      setItems(
        [ADDED_PARTS],
        parts,
        ["parameter", ADDED_PARTS, index, field].join("/"),
      )
    }
  }

  /** Adds a part after the one that is being written, or at the end. */
  const addPart = () => {
    const { editing, fields, typing } = latest.current
    const field = fields.find(({ key }) => key === typing?.key)
    const part = createPart()
    setAddedParts(
      insertPart(
        editing.document,
        field?.kind === "parameter"
          ? findPartOfField(editing.document, field.path)
          : undefined,
        part,
      ),
      part.id,
    )
  }

  /** Takes a part of the template out of the document, or brings it back. */
  const setPartHidden = (title: string, hidden: boolean) => {
    const { hiddenParts = [] } = latest.current.editing.document
    stopEditing()
    updateProperties({
      hiddenParts: [
        ...hiddenParts.filter((other) => other !== title),
        ...(hidden ? [title] : []),
      ],
    })
  }

  /** The part is gone from the page, so the way back is offered right there. */
  const hidePart = (title: string) => {
    setPartHidden(title, true)
    const id = "part-hidden"
    notifications.hide(id)
    notifications.show({
      id,
      autoClose: 8000,
      message: (
        <span className="part-hidden-message">
          החלק &quot;{title}&quot; הוסר מהמסמך. מה שנכתב בו נשמר.
          <Button
            variant="subtle"
            size="compact-sm"
            onClick={() => {
              setPartHidden(title, false)
              notifications.hide(id)
            }}
          >
            החזרה
          </Button>
        </span>
      ),
    })
  }

  const removeAddedPart = (id: string) =>
    setItems(
      [ADDED_PARTS],
      getAddedParts(latest.current.editing.document).filter(
        (part) => part.id !== id,
      ),
    )

  const addItem = (item: PageItem) => {
    if (item.parameter.name === ADDED_PARTS) {
      addPart()
      return
    }
    const items =
      getIn(latest.current.editing.document.parameters, item.path) ?? []
    const index = Math.min(item.index + 1, items.length)
    setItems(
      item.path,
      [
        ...items.slice(0, index),
        addFirstItems(item.parameter.children ?? [], {}),
        ...items.slice(index),
      ],
      getItemKey(item, index),
    )
  }

  const removeItem = (item: PageItem) => {
    const items = getIn(
      latest.current.editing.document.parameters,
      item.path,
    ) as any[]
    setItems(
      item.path,
      items.filter((_, i) => i !== item.index),
      items.length > 1
        ? getItemKey(item, Math.min(item.index, items.length - 2))
        : undefined,
    )
  }

  /** Chooses an answer by clicking on it, or clears it when it's chosen. */
  const choose = (link: string) => {
    const [name] = link.split("/", 1)
    const option = link.slice(name.length + 1)
    const field = latest.current.fields.find(
      ({ key }) => key === "parameter/" + name,
    )
    if (!field) {
      return
    }
    const before: string = field.value ?? ""
    const after = before === option ? "" : option
    stopEditing()
    pageHistory.record({
      key: field.key,
      before,
      after,
      selectionBefore: [0, 0],
      selectionAfter: [0, 0],
      growth: 0,
      composing: false,
      time: performance.now(),
    })
    setFieldValue(field, after)
  }

  const [history] = useState(() => {
    const go = (direction: "undo" | "redo") => {
      const step = pageHistory[direction](isCurrent)
      const { fields, typing } = latest.current
      if (step?.key.startsWith(ITEMS_KEY)) {
        continueIn(step.focus)
        latest.current.editing.updateParameterAt(
          JSON.parse(step.key.slice(ITEMS_KEY.length)),
          JSON.parse(step.value),
        )
        return
      }
      if (step?.key.startsWith(PROPERTY_KEY)) {
        stopEditing()
        latest.current.editing.update({
          [step.key.slice(PROPERTY_KEY.length)]:
            JSON.parse(step.value) ?? undefined,
        })
        return
      }
      const field = fields.find(({ key }) => key === step?.key)
      if (!step || !field) {
        return
      }
      const near = findPlace(field) ?? 0
      setFieldValue(field, step.value)
      if (field.parameter?.options) {
        setTyping(undefined)
        return
      }
      if (typing?.key === step.key && textEditor.current) {
        textEditor.current.restore(step.value, step.selection)
      } else {
        moveTo(step.key, { near, selection: step.selection })
      }
    }
    return {
      undo: () => go("undo"),
      redo: () => go("redo"),
    }
  })

  // Also after leaving the text, as long as nothing else is typed in.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = getHistoryKey(e)
      if (key && e.target === window.document.body) {
        e.preventDefault()
        history[key]()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  // ---- Pointing on the page

  // Pointer events don't count clicks, so double clicks are counted here.
  const lastClick = useRef({ time: 0, x: 0, y: 0, count: 0 })

  // Phones open the keyboard only for a field that is focused by the tap
  // itself, so this one is focused at once, and the editor takes over.
  const focusTrap = useRef<HTMLTextAreaElement>(null)

  const onPointerDown = useCallback((page: number, e: ReactPointerEvent) => {
    if (getChoice(e)) {
      // Chosen by the click that follows.
      return
    }
    const sheet = (e.currentTarget as Element).closest(".preview-sheet")!
    if (e.pointerType !== "touch") {
      const isMenu = e.button === 2 || (e.button === 0 && e.ctrlKey && IS_MAC)
      if (e.button === 0 || isMenu) {
        handlePointer(page, e.nativeEvent, sheet, false, isMenu)
      }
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

  const onClick = useCallback((e: ReactMouseEvent) => {
    const choice = getChoice(e)
    if (choice) {
      e.preventDefault()
      choose(choice)
    } else if (
      (e.target as Element).closest("a") &&
      !(e.ctrlKey || e.metaKey)
    ) {
      // A click on a link edits its text, and opens it only with Ctrl.
      e.preventDefault()
    }
  }, [])

  const handlePointer = useCallback(
    (
      page: number,
      e: MouseEvent,
      sheet: Element,
      touch: boolean,
      isMenu = false,
      // Whether the pointer is still down, so that moving it selects text.
      isDown = !touch,
    ) => {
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
      const { fields, stream, typing } = latest.current
      // The page's own selection would get in the way.
      e.preventDefault()

      const image = isMenu ? undefined : getImageAt(page, sheet, e)
      if (image) {
        const { key, ...picture } = image
        setEdited(undefined)
        if (typing?.key === key && textEditor.current) {
          textEditor.current.selectImage(picture)
        } else {
          setTyping({ key, start: { image: picture } })
        }
        return
      }

      // The line that is closest to the pointer, unless it's far from the text.
      const hit = hitTest(sheet, e.clientX, e.clientY)
      let at =
        hit && hit.distance < MAX_LINE_DISTANCE
          ? toLetter(page, hit.run, hit)
          : undefined
      const match = at && fieldAt(page, at.pageLetter)
      let target = match && {
        field: match.field,
        start: (match.empty
          ? { near: match.near, at: "start" }
          : {
              near: match.near,
              letter: at!.place,
              after: at!.after,
            }) as EditingStart,
      }
      if (hit && at && !match) {
        // The template's own text, so what is meant is the field next to it.
        const runs = sheet.querySelectorAll(".typst-text")
        const line = runs[hit.run].getBoundingClientRect()
        let best = Infinity
        for (const run of getFieldRuns(() => true)) {
          const rect = run.page === page ? getFieldRect(run) : undefined
          if (
            !rect ||
            Math.abs(rect.top + rect.bottom - line.top - line.bottom) >
              line.height
          ) {
            continue
          }
          const away = Math.max(
            0,
            rect.left - e.clientX,
            e.clientX - rect.right,
          )
          if (away < best) {
            best = away
            target = { field: run.field, start: startAt(run, e.clientX) }
          }
        }
        if (target && "letter" in target.start) {
          at = {
            ...at,
            place: target.start.letter,
            after: target.start.after,
          }
        }
      }
      const findChosen = () =>
        findRegion(
          sheet,
          fields,
          () => stream.text.slice(0, stream.pageStarts[page]),
          e,
        )
      if (target && CHOSEN_KINDS.includes(target.field.kind) && !isMenu) {
        if (!findChosen()) {
          // In the line of a field that is chosen from a list, and not on it.
          target = undefined
        }
      }
      if (!target && !isMenu) {
        // Far from any text that can be written. Like in Word, a click
        // anywhere on the page puts the caret in the text that is closest,
        // and below all of it, in the next thing that is still to be written.
        const next = findEmptyBelow(page, e.clientY)
        if (next) {
          if (touch) {
            focusTrap.current?.focus({ preventScroll: true })
          }
          moveTo(next.key, { near: findPlace(next), at: "start" })
          return
        }
        const closest = findClosestRun(page, e.clientX, e.clientY)
        if (closest) {
          const start = startAt(closest, e.clientX)
          target = { field: closest.field, start }
          const pageLetter = at?.pageLetter ?? -1
          at =
            "letter" in start
              ? { pageLetter, place: start.letter, after: start.after }
              : // An empty field has no letters, and the caret is at its start.
                { pageLetter, place: NO_LETTER, after: false }
        }
      }
      if (!at || !target) {
        stopEditing()
        return
      }
      const { field, start } = target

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
          const over = sheets[toPage] ?? sheet
          const hit = hitTest(over, last.x, y)
          const to = hit && toLetter(toPage, hit.run, hit)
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

      if (touch && !CHOSEN_KINDS.includes(field.kind)) {
        focusTrap.current?.focus({ preventScroll: true })
        fitToScreen(sheet)
      }

      if (isMenu) {
        if (CHOSEN_KINDS.includes(field.kind)) {
          return
        }
        if (typing?.key !== field.key || !textEditor.current) {
          setEdited(undefined)
          flushSync(() => setTyping({ key: field.key, start }))
        } else if (!textEditor.current.isSelected(at.place)) {
          textEditor.current.pointer(at.place, at.after, "set")
        }
        openMenuAt(e)
        return
      }

      if (typing?.key === field.key && textEditor.current) {
        if (at.place === NO_LETTER) {
          // The caret is already in this empty field.
          return
        }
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
        if (count === 1 && isDown) {
          followDrag()
        }
        return
      }

      if (CHOSEN_KINDS.includes(field.kind)) {
        const region = findChosen()
        setTyping(undefined)
        setEdited(region && { page, region, key: field.key })
        return
      }
      setEdited(undefined)
      if (isDown) {
        followDrag()
      }
      setTyping({ key: field.key, start })
    },
    [],
  )

  // A click on the page before it could be written on. It's done once the page
  // is drawn, at the same place, so nobody has to click again.
  const waitingClick = useRef<{
    page: number
    x: number
    y: number
    touch: boolean
  }>()
  const [isClickWaiting, setClickWaiting] = useState(false)
  // Safari doesn't say on a click whether it was a finger.
  const waitingPointer = useRef("mouse")
  const keepPointer = (e: ReactPointerEvent) => {
    waitingPointer.current = e.pointerType
  }
  const keepClick = (page: number, e: ReactMouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const touch = waitingPointer.current !== "mouse"
    waitingClick.current = {
      page,
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      touch,
    }
    setClickWaiting(true)
    if (touch) {
      // Phones only open the keyboard for a tap, so it's opened now.
      focusTrap.current?.focus({ preventScroll: true })
    }
  }
  useEffect(() => {
    const click = waitingClick.current
    if (!preview || !click) {
      return
    }
    let frame = 0
    let tries = 0
    const run = () => {
      const page = Math.min(click.page, preview.pages.length - 1)
      const sheet = getSheets()[page]
      const element = sheet?.querySelector(".preview-page")
      if (!element || !sheet.querySelector(".typst-text")) {
        // The page is drawn a moment after it arrives.
        if (tries++ < 120) {
          frame = requestAnimationFrame(run)
        } else {
          waitingClick.current = undefined
          setClickWaiting(false)
        }
        return
      }
      waitingClick.current = undefined
      setClickWaiting(false)
      const rect = element.getBoundingClientRect()
      const clientX = rect.left + rect.width * click.x
      const clientY = rect.top + rect.height * click.y
      handlePointer(
        page,
        {
          clientX,
          clientY,
          timeStamp: performance.now(),
          button: 0,
          target: window.document.elementFromPoint(clientX, clientY),
          preventDefault: () => {},
        } as unknown as MouseEvent,
        sheet,
        click.touch,
        false,
        false,
      )
    }
    frame = requestAnimationFrame(run)
    return () => cancelAnimationFrame(frame)
  }, [preview])

  /**
   * The browser's own menu, with a real copy and paste, needs a text field
   * under the pointer. So the hidden one waits there until the menu closes.
   */
  const openMenuAt = (e: MouseEvent) => {
    const input =
      container.current?.querySelector<HTMLElement>(".page-text-input")
    const origin = container.current?.getBoundingClientRect()
    if (!input || !origin) {
      return
    }
    input.style.setProperty("--menu-x", `${e.clientX - origin.left - 12}px`)
    input.style.setProperty("--menu-y", `${e.clientY - origin.top - 12}px`)
    input.dataset.menu = ""
    const close = () => {
      delete input.dataset.menu
      for (const event of ["pointerdown", "keydown", "input", "wheel"]) {
        window.removeEventListener(event, close, true)
      }
      input.removeEventListener("pointermove", close)
    }
    for (const event of ["pointerdown", "keydown", "input", "wheel"]) {
      window.addEventListener(event, close, true)
    }
    input.addEventListener(
      "contextmenu",
      () => input.addEventListener("pointermove", close),
      { once: true },
    )
  }

  // On a phone the letters of a whole page are too small to edit, so its text
  // fills the screen, without the margins.
  const [fit, setFit] = useState(1)
  const fitToScreen = (sheet: Element) => {
    const view = scroller.current!
    const getText = () => {
      const rects = [...sheet.querySelectorAll(".typst-text")].map((run) =>
        run.getBoundingClientRect(),
      )
      return {
        left: Math.min(...rects.map((rect) => rect.left)),
        right: Math.max(...rects.map((rect) => rect.right)),
      }
    }
    const { left, right } = getText()
    const scale = Math.min((view.clientWidth - 20) / (right - left), 2)
    if (view.clientWidth > 600 || !(scale > 1.1)) {
      return
    }
    flushSync(() => setFit((fit) => fit * scale))
    const text = getText()
    const bounds = view.getBoundingClientRect()
    view.scrollLeft +=
      (text.left + text.right) / 2 - (bounds.left + bounds.right) / 2
  }

  // A page that is wider than the screen moves sideways, without the tools.
  const ribbon = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const view = scroller.current!
    const onScroll = () => {
      ribbon.current!.style.transform = view.scrollLeft
        ? `translateX(${view.scrollLeft}px)`
        : ""
    }
    view.addEventListener("scroll", onScroll, { passive: true })
    return () => view.removeEventListener("scroll", onScroll)
  }, [])

  // The pointer shows what can be typed in, and what the template wrote.
  const overRun = useRef<Element | null>(null)
  const onPointerMove = useCallback((e: ReactPointerEvent) => {
    const run = (e.target as Element).closest(".typst-text")
    if (e.pointerType !== "mouse" || run === overRun.current) {
      return
    }
    overRun.current = run
    const sheet = run?.closest(".preview-sheet")
    let kind = "none"
    if (run && sheet) {
      const page = getSheets().indexOf(sheet)
      const index = [...sheet.querySelectorAll(".typst-text")].indexOf(run)
      const letter = toLetter(page, index, hitRun(run, e.clientX))
      const match = letter && fieldAt(page, letter.pageLetter)
      kind = !match
        ? "none"
        : CHOSEN_KINDS.includes(match.field.kind)
          ? "choose"
          : "text"
    }
    container.current!.dataset.over = kind
  }, [])

  // A new document is ready for typing, like in any word processor.
  const wasReady = useRef(false)
  useEffect(() => {
    if (wasReady.current || !preview || !fresh) {
      return
    }
    wasReady.current = true
    const typed = fields.filter(isTyped)
    if (
      showAll &&
      places.length > 0 &&
      typed.every(isFieldEmpty) &&
      window.matchMedia("(pointer: fine)").matches &&
      // The dialog that created it may still be closing.
      (window.document.activeElement === window.document.body ||
        window.document.activeElement?.closest(".gallery"))
    ) {
      setTyping({
        key: places[0].key,
        start: { near: places[0].start, at: "start" },
      })
    }
  }, [preview, fresh])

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

  const item =
    typedField && findItem(parameters, document.parameters, typedField.path)
  const movedPart =
    item?.parameter.name === ADDED_PARTS
      ? getAddedParts(document)[item.index]
      : undefined
  const itemTools = item && (
    <>
      {/* On the page alone there is a button for adding parts. */}
      {!(movedPart && pageOnly) && (
        <Tooltip label={`הוספת ${item.parameter.label}`} position="right">
          <ActionIcon
            variant="default"
            size={28}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => addItem(item)}
            aria-label={`הוספת ${item.parameter.label}`}
          >
            <Icon icon="plus" size={16} />
          </ActionIcon>
        </Tooltip>
      )}
      {movedPart &&
        ([-1, 1] as const).map((direction) => {
          const parts = movePart(document, movedPart.id, direction)
          const label = direction === -1 ? "הזזה למעלה" : "הזזה למטה"
          return (
            parts && (
              <Tooltip key={direction} label={label} position="right">
                <ActionIcon
                  variant="default"
                  size={28}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() =>
                    setAddedParts(
                      parts,
                      movedPart.id,
                      typedField.path.at(-1) as string,
                    )
                  }
                  aria-label={label}
                >
                  <Icon
                    icon={direction === -1 ? "arrow-up" : "arrow-down"}
                    size={16}
                  />
                </ActionIcon>
              </Tooltip>
            )
          )
        })}
      {(item.count > 1 || item.parameter.isOptional) && (
        <Tooltip label={`מחיקת ${item.parameter.label}`} position="right">
          <ActionIcon
            variant="default"
            size={28}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => removeItem(item)}
            aria-label={`מחיקת ${item.parameter.label} ${item.index + 1}`}
          >
            <Icon icon="trash" size={16} />
          </ActionIcon>
        </Tooltip>
      )}
    </>
  )
  // A part of the template is taken out from where it is written.
  const typedPart =
    typedField?.kind === "parameter" && canAddParts(document.type)
      ? findPartOfField(document, typedField.path)?.part
      : undefined
  const partTools = typedPart && (
    <Tooltip label={`הסרת החלק "${typedPart.title}" מהמסמך`} position="right">
      <ActionIcon
        className="part-tool"
        variant="default"
        size={28}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => hidePart(typedPart.title)}
        aria-label={`הסרת החלק ${typedPart.title} מהמסמך`}
      >
        <Icon icon="eye-off" size={16} />
      </ActionIcon>
    </Tooltip>
  )
  const lineTools = (itemTools || partTools) && (
    <>
      {itemTools}
      {partTools}
    </>
  )
  // Lists that were emptied in the form have nothing on the page to click on.
  const emptyLists = parameters.filter(
    ({ name, variadic, isOptional }) =>
      variadic &&
      !isOptional &&
      Array.isArray(document.parameters?.[name]) &&
      document.parameters[name].length === 0,
  )
  const editedField = fields.find((field) => field.key === edited?.key)
  const editor = edited && editedField && (
    <PageEditor
      key={edited.key}
      {...editing}
      update={updateProperties}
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
      <div className="page-ribbon" ref={ribbon}>
        {/* Always there, like in Google Docs, and usable while editing. */}
        <div
          className="ribbon-tools"
          data-disabled={!activeEditor || undefined}
        >
          <EditorRibbon
            editor={activeEditor}
            history={history}
            canUndo={pageHistory.canUndo}
            canRedo={pageHistory.canRedo}
          />
          {!edited && !typing && (
            <span className="ribbon-hint">לחצו על הדף כדי לכתוב בו</span>
          )}
        </div>
        <span
          className="preview-status"
          data-visible={
            isClickWaiting ||
            (updating && (preview ?? snapshot) !== undefined) ||
            undefined
          }
          role="status"
        >
          {isClickWaiting ? "עוד רגע אפשר לכתוב" : "מתעדכן"}
        </span>
        {(emptyFields.length > 0 || emptyLists.length > 0) && (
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
              <Menu.Item
                closeMenuOnClick={false}
                onClick={() => {
                  stopEditing()
                  setShowEmpty(!showEmpty)
                }}
              >
                {showEmpty ? "הסתרה מהדף" : "הצגה באפור על הדף"}
                <div className="menu-note">לא יופיעו ב-PDF וב-Word</div>
              </Menu.Item>
              <Menu.Divider />
              {emptyLists.map((parameter) => (
                <Menu.Item
                  key={parameter.name}
                  leftSection={<Icon icon="plus" size={16} />}
                  onClick={() =>
                    addItem({
                      path: [parameter.name],
                      index: -1,
                      count: 0,
                      parameter,
                    })
                  }
                >
                  הוספת {parameter.label}
                </Menu.Item>
              ))}
              {emptyFields.map((field) => (
                <Menu.Item
                  key={field.key}
                  onClick={() => {
                    const near = findPlace(field)
                    if (isTyped(field) && near !== undefined) {
                      moveTo(field.key, { near, at: "start" })
                      return
                    }
                    setTyping(undefined)
                    setEdited({ key: field.key })
                    scroller.current?.scrollTo({ top: 0 })
                  }}
                >
                  {field.label}
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
        )}
        {canAddParts(document.type) && (
          <PartsMenu
            document={document}
            addPart={addPart}
            setHidden={setPartHidden}
            removeAdded={removeAddedPart}
          />
        )}
        {lineTools && <div className="ribbon-item-tools">{lineTools}</div>}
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
            className="zoom-control"
            aria-label="הקטנת התצוגה"
          >
            <Icon icon="minus" />
          </ActionIcon>
          <button
            className="preview-zoom zoom-control"
            onClick={() => setZoom(100)}
            title="חזרה לגודל רגיל"
          >
            {zoom}%
          </button>
          <ActionIcon
            onClick={() => changeZoom(10)}
            disabled={zoom >= MAX_ZOOM}
            className="zoom-control"
            aria-label="הגדלת התצוגה"
          >
            <Icon icon="plus" />
          </ActionIcon>
        </div>
        {find !== undefined && (
          <PageFind
            stream={stream}
            request={find}
            container={container}
            scroller={scroller}
            layoutVersion={layoutVersion}
            onClose={() => setFind(undefined)}
          />
        )}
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
        style={{ width: `calc(min(100%, 794px) * ${(zoom / 100) * fit})` }}
        onPointerMove={onPointerMove}
        onClick={onClick}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault()
          }
        }}
        onDrop={onDrop}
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
                placeholders={pagePlaceholders[index]}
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
                onChange={(value, change) => {
                  pageHistory.record({ ...change, key: typedField.key })
                  setFieldValue(typedField, value)
                }}
                history={history}
                findImage={(image) => findImage(typedField.key, image)}
                tools={lineTools}
                emptyPlace={
                  places.some(({ key }) => key === typedField.key)
                    ? findPlace(typedField, typing.start.near)
                    : undefined
                }
                caretLine={caretLine}
                onEmptyLine={(index) =>
                  setEmptyLine((line) =>
                    index === undefined
                      ? undefined
                      : line?.key === typing.key && line.index === index
                        ? line
                        : { key: typing.key, index },
                  )
                }
                onLeave={leaveField}
                findNear={(near) => findPlace(typedField, near)}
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
        ) : snapshot ? (
          // How it looked the last time, until it's drawn again.
          <>
            <SharedShapes shared={snapshot.shared} />
            {snapshot.pages.map((page, index) => (
              <div key={index} className="preview-sheet">
                <div
                  className="preview-page preview-snapshot"
                  style={{ aspectRatio: `${page.width} / ${page.height}` }}
                  onPointerDown={keepPointer}
                  onClick={(e) => keepClick(index, e)}
                >
                  <PageContent page={page} />
                </div>
              </div>
            ))}
          </>
        ) : (
          <div
            className="preview-page preview-loading"
            style={{ aspectRatio: "596 / 842" }}
            onPointerDown={keepPointer}
            onClick={(e) => keepClick(0, e)}
          >
            {TEMPLATES[document.type] && (
              <img src={`/templates/${document.type}.webp`} alt="" />
            )}
            <span>
              <Loader size="xs" />
              {isClickWaiting ? "עוד רגע אפשר לכתוב" : "הדף בהכנה"}
            </span>
          </div>
        )}
      </div>
    </>
  )
}

export default Preview
