import { ActionIcon } from "@mantine/core"
import {
  KeyboardEvent,
  RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"
import { findMatches, findMatchFrom, PageMatch } from "../pageFind"
import {
  Box,
  getCharBox,
  getVisiblePart,
  locate,
  PageStream,
} from "../pageText"
import Icon from "./Icon"

// One letter is found thousands of times, and only what's drawn is marked.
const MAX_MARKS = 1500
// Between a match and the edge of what's seen of the pages.
const MARGIN = 72
const SIDE_MARGIN = 6

interface Mark {
  left: number
  top: number
  width: number
  height: number
  isCurrent: boolean
}

const getSheets = (container: RefObject<HTMLElement>) =>
  container.current?.querySelectorAll(".preview-sheet") ?? []

/**
 * Looking for a text in the pages, like Ctrl+F in a word processor: the places
 * are marked on the pages, and the arrows go from one to the next.
 */
const PageFind = ({
  stream,
  request,
  container,
  scroller,
  layoutVersion,
  onClose,
}: {
  stream: PageStream
  // Changes every time that the search is asked for, also when it is open.
  request: number
  container: RefObject<HTMLElement>
  scroller: RefObject<HTMLElement>
  // Changes when the pages move or are drawn.
  layoutVersion: number
  onClose: () => void
}) => {
  const [query, setQuery] = useState("")
  const [chosen, setChosen] = useState(0)
  const [marks, setMarks] = useState<Mark[]>([])
  const bar = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  // Where the typing was before the search, to go back there.
  const before = useRef(window.document.activeElement)
  const scrollToMatch = useRef(false)

  const matches = useMemo(() => findMatches(stream, query), [stream, query])
  // The text may change while the search is open.
  const current = Math.min(chosen, Math.max(matches.length - 1, 0))

  useEffect(() => {
    input.current?.focus({ preventScroll: true })
    input.current?.select()
  }, [request])

  /** The first letter of the first page that is seen. */
  const getFirstSeen = () => {
    const view = scroller.current
    if (!view) {
      return 0
    }
    const { top } = getVisiblePart(view)
    const page = [...getSheets(container)].findIndex(
      (sheet) => sheet.getBoundingClientRect().bottom > top,
    )
    return stream.pageStarts[page] ?? 0
  }

  const search = (text: string) => {
    setQuery(text)
    // Like in a browser, from where the reader is and on.
    setChosen(findMatchFrom(findMatches(stream, text), getFirstSeen()))
    scrollToMatch.current = true
  }

  const step = (by: number) => {
    if (matches.length > 0) {
      setChosen((current + by + matches.length) % matches.length)
      scrollToMatch.current = true
    }
  }

  const close = () => {
    const active = window.document.activeElement
    onClose()
    const last = before.current
    if (
      (active === window.document.body || bar.current?.contains(active)) &&
      last instanceof HTMLElement &&
      last.isConnected
    ) {
      last.focus({ preventScroll: true })
    }
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault()
      step(e.shiftKey ? -1 : 1)
    } else if (e.key === "Escape") {
      e.preventDefault()
      close()
    }
  }

  // The marks are placed over the letters, which only drawn pages have.
  useLayoutEffect(() => {
    const element = container.current
    if (!element || matches.length === 0) {
      setMarks([])
      return
    }
    const origin = element.getBoundingClientRect()
    const sheets = getSheets(container)
    const drawn = new Map<number, Element[] | undefined>()
    const getRuns = (page: number) => {
      if (!drawn.has(page)) {
        const svg = sheets[page]?.querySelector(".preview-page > svg")
        drawn.set(
          page,
          svg ? [...svg.querySelectorAll(".typst-text")] : undefined,
        )
      }
      return drawn.get(page)
    }

    /** A box for every run of letters that the match is in. */
    const getBoxes = ({ start, length }: PageMatch) => {
      const boxes: Box[] = []
      let last: { page: number; run: number } | undefined
      for (let letter = start; letter < start + length; letter++) {
        const { page, run, char } = locate(stream, letter)
        const element = getRuns(page)?.[run]
        if (!element) {
          continue
        }
        const box = getCharBox(element, char)
        if (last?.page === page && last.run === run) {
          const whole = boxes[boxes.length - 1]
          whole.left = Math.min(whole.left, box.left)
          whole.right = Math.max(whole.right, box.right)
        } else {
          boxes.push(box)
          last = { page, run }
        }
      }
      return boxes
    }

    const next: Mark[] = []
    let currentBoxes: Box[] = []
    matches.forEach((match, index) => {
      const isCurrent = index === current
      if (!isCurrent && next.length >= MAX_MARKS) {
        return
      }
      const boxes = getBoxes(match)
      if (isCurrent) {
        currentBoxes = boxes
      }
      for (const box of boxes) {
        next.push({
          left: box.left - origin.left,
          top: box.top - origin.top,
          width: box.right - box.left,
          height: box.bottom - box.top,
          isCurrent,
        })
      }
    })
    setMarks(next)

    const view = scroller.current
    if (!scrollToMatch.current || !view) {
      return
    }
    const { top, bottom } = getVisiblePart(view)
    const [box] = currentBoxes
    if (!box) {
      // Its page isn't drawn before it's near the screen, so first go there.
      const { page } = locate(stream, matches[current].start)
      const sheet = sheets[page]?.getBoundingClientRect()
      if (sheet) {
        view.scrollTop += sheet.top - top
      }
      return
    }
    scrollToMatch.current = false
    if (box.top < top + MARGIN || box.bottom > bottom - MARGIN) {
      view.scrollTop += (box.top + box.bottom) / 2 - (top + bottom) / 2
    }
    // A page that is wider than the screen also moves sideways.
    const bounds = view.getBoundingClientRect()
    if (box.left < bounds.left + SIDE_MARGIN) {
      view.scrollLeft -= bounds.left + SIDE_MARGIN - box.left
    } else if (box.right > bounds.right - SIDE_MARGIN) {
      view.scrollLeft += box.right - bounds.right + SIDE_MARGIN
    }
  }, [stream, matches, current, layoutVersion, container, scroller])

  const isEmpty = query.trim() === ""
  return (
    <div
      ref={bar}
      className="page-find"
      role="search"
      onKeyDown={onKeyDown}
      onFocus={(e) => {
        const from = e.relatedTarget
        if (from && !bar.current?.contains(from)) {
          before.current = from
        }
      }}
    >
      <Icon icon="search" size={16} />
      <input
        ref={input}
        value={query}
        onChange={(e) => search(e.currentTarget.value)}
        placeholder="חיפוש במסמך"
        aria-label="חיפוש במסמך"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
      />
      <span
        className="page-find-count"
        data-none={(!isEmpty && matches.length === 0) || undefined}
        role="status"
      >
        {isEmpty
          ? ""
          : matches.length === 0
            ? "אין תוצאות"
            : `${current + 1} מתוך ${matches.length}`}
      </span>
      <ActionIcon
        onClick={() => step(-1)}
        disabled={matches.length === 0}
        aria-label="התוצאה הקודמת"
      >
        <Icon icon="chevron-up" />
      </ActionIcon>
      <ActionIcon
        onClick={() => step(1)}
        disabled={matches.length === 0}
        aria-label="התוצאה הבאה"
      >
        <Icon icon="chevron-down" />
      </ActionIcon>
      <ActionIcon onClick={close} aria-label="סגירת החיפוש">
        <Icon icon="xmark" />
      </ActionIcon>
      {container.current &&
        createPortal(
          marks.map(({ isCurrent, ...rect }, index) => (
            <div
              key={index}
              className="page-find-mark"
              data-current={isCurrent || undefined}
              style={rect}
            />
          )),
          container.current,
        )}
    </div>
  )
}

export default PageFind
