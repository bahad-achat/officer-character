import { ActionIcon, Button, Loader, Menu, Tooltip } from "@mantine/core"
import {
  CSSProperties,
  memo,
  PointerEvent,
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
  PageField,
  withoutSpaces,
} from "../pageFields"
import { renderPreview, TemplateParameter, typstReady } from "../typst"
import type { Preview as PreviewContent, PreviewPage } from "../typstClient"
import Icon from "./Icon"
import { Editor } from "@tiptap/react"
import PageEditor, { PageEditing } from "./PageEditor"
import { EditorRibbon } from "./TypstEditor"

const PREVIEW_DELAY_MS = 350
// How far from the screen a page is drawn, so that scrolling never shows blanks.
const DRAW_AHEAD = "1000px"

const usePreview = (document: OCDocument) => {
  const [preview, setPreview] = useState<PreviewContent>()
  const [updating, setUpdating] = useState(false)
  const latest = useRef(document)
  latest.current = document
  const running = useRef(false)
  const mounted = useRef(true)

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
          const result = await renderPreview(rendered)
          if (result && mounted.current) {
            setPreview(result)
          }
        }
      } finally {
        running.current = false
        setUpdating(false)
      }
    }

    // There's no need to render every letter, so this waits for a short pause.
    const timer = setTimeout(render, preview ? PREVIEW_DELAY_MS : 0)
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

const getPageText = ({ svg }: PreviewPage) =>
  withoutSpaces(
    [
      ...new DOMParser()
        .parseFromString(`<svg>${svg}</svg>`, "text/html")
        .querySelectorAll(".tsel"),
    ]
      .map((element) => element.textContent)
      .join(""),
  )

const findRegion = (
  sheet: Element,
  fields: PageField[],
  previousPages: () => string,
  {
    target,
    clientX,
    clientY,
  }: { target: EventTarget; clientX: number; clientY: number },
): Region | undefined => {
  const element = (target as Element).closest(".typst-text")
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

const toStyle = ({ left, top, width, height }: Rect) => ({
  left: `${left * 100}cqw`,
  top: `${top * 100}cqw`,
  width: `${width * 100}cqw`,
  height: `${height * 100}cqw`,
})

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
    scroller,
    fields,
    previousPages,
    onEdit,
    children,
  }: {
    page: PreviewPage
    scroller: RefObject<HTMLElement>
    fields: PageField[]
    previousPages: () => string
    onEdit: (region: Region) => void
    children?: ReactNode
  }) => {
    const ref = useRef<HTMLDivElement>(null)
    const [visible, setVisible] = useState(false)
    const [hovered, setHovered] = useState<Region>()

    useEffect(() => {
      const observer = new IntersectionObserver(
        (entries) => setVisible(entries.at(-1)!.isIntersecting),
        { root: scroller.current, rootMargin: DRAW_AHEAD },
      )
      observer.observe(ref.current!)
      return () => observer.disconnect()
    }, [])

    // The text may have moved.
    useEffect(() => setHovered(undefined), [page, fields])

    const isInside = (region: Region | undefined, e: PointerEvent) => {
      if (!region) {
        return false
      }
      const { left, top, width } = ref.current!.getBoundingClientRect()
      const x = (e.clientX - left) / width - region.rect.left
      const y = (e.clientY - top) / width - region.rect.top
      return (
        x >= 0 && y >= 0 && x <= region.rect.width && y <= region.rect.height
      )
    }

    return (
      <div ref={ref} className="preview-sheet">
        <div
          className="preview-page"
          data-editable={hovered !== undefined || undefined}
          style={{ aspectRatio: `${page.width} / ${page.height}` }}
          onPointerMove={(e) => {
            if (
              e.pointerType === "mouse" &&
              e.buttons === 0 &&
              !isInside(hovered, e)
            ) {
              setHovered(findRegion(ref.current!, fields, previousPages, e))
            }
          }}
          onPointerLeave={() => setHovered(undefined)}
          onClick={(e) => {
            // Text can also be selected, to copy it.
            if (window.getSelection()?.isCollapsed === false) {
              return
            }
            const region =
              findRegion(ref.current!, fields, previousPages, e) ?? hovered
            if (region) {
              setHovered(undefined)
              onEdit(region)
            }
          }}
        >
          {visible && <PageContent page={page} />}
          {hovered && (
            <div className="page-highlight" style={toStyle(hovered.rect)} />
          )}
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

const Preview = ({
  parameters,
  scroller,
  ...editing
}: {
  parameters: TemplateParameter[]
  scroller: RefObject<HTMLElement>
} & Omit<PageEditing, "setActiveEditor">) => {
  const { document } = editing
  const { preview, updating } = usePreview(document)
  const fields = useMemo(
    () => getPageFields(document, parameters),
    [document, parameters],
  )
  const emptyFields = fields.filter((field) => field.blocks.length === 0)

  const latestPages = useRef<PreviewPage[]>([])
  latestPages.current = preview?.pages ?? []
  const previousPages = useMemo(
    () =>
      latestPages.current.map(
        (_, index) => () =>
          latestPages.current.slice(0, index).map(getPageText).join(""),
      ),
    [preview?.pages.length],
  )

  // The page is undefined for an empty field, which isn't on any page.
  const [edited, setEdited] = useState<{
    page?: number
    key: string
    region?: Region
  }>()
  const edit = useMemo(
    () =>
      latestPages.current.map(
        (_, page) => (region: Region) =>
          setEdited({ page, region, key: region.field.key }),
      ),
    [preview?.pages.length],
  )
  const stopEditing = useCallback(() => setEdited(undefined), [])
  const [activeEditor, setActiveEditor] = useState<Editor | null>(null)
  const editedField = fields.find((field) => field.key === edited?.key)
  const editor = edited && editedField && (
    <PageEditor
      key={edited.key}
      {...editing}
      setActiveEditor={setActiveEditor}
      field={editedField}
      offset={edited.region?.offset}
      caretPoint={edited.region?.point}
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
          {!edited && (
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
                  onClick={() => setEdited({ key: field.key })}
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
      <div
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
                scroller={scroller}
                fields={fields}
                previousPages={previousPages[index]}
                onEdit={edit[index]}
              >
                {edited?.page === index && editor}
              </Page>
            ))}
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
