import { isSpace } from "./pageFields"
import { JOINED, NEW_RUN, PageStream, SPACED } from "./pageText"

/**
 * Finding a text on the pages. The pages are drawings, so the browser's own
 * search finds nothing in them, and this one looks in their letters.
 */

/** Letters of the stream that are the text that was looked for. */
export interface PageMatch {
  start: number
  length: number
}

// Marks that are typed in more than one way.
const SAME: Record<string, string> = {
  "״": '"',
  "“": '"',
  "”": '"',
  "׳": "'",
  "‘": "'",
  "’": "'",
  "־": "-",
  "–": "-",
  "—": "-",
}

/** A letter as it is compared: every letter stays one letter. */
const fold = (letter: string) => {
  const lower = letter.toLowerCase()
  return SAME[letter] ?? (lower.length === 1 ? lower : letter)
}

const foldAll = (text: string) => {
  let folded = ""
  for (let i = 0; i < text.length; i++) {
    folded += fold(text[i])
  }
  return folded
}

interface Haystack {
  text: string
  gaps: Uint8Array
}

// The pages change on every letter that is typed, and the search doesn't.
const haystacks = new WeakMap<PageStream, Haystack>()
const getHaystack = (stream: PageStream) => {
  let haystack = haystacks.get(stream)
  if (!haystack) {
    // Without the letters of the pages, nothing is known about the spaces.
    const gaps = new Uint8Array(stream.text.length).fill(NEW_RUN)
    stream.pages.forEach((page, index) =>
      gaps.set(page.gap, stream.pageStarts[index]),
    )
    haystack = { text: foldAll(stream.text), gaps }
    haystacks.set(stream, haystack)
  }
  return haystack
}

/**
 * Finds a text on the pages, in the order that it is read. A space in the text
 * is a space on the page, or the end of a line.
 */
export const findMatches = (stream: PageStream, query: string): PageMatch[] => {
  let letters = ""
  // Whether a space is before each letter.
  const spaced: boolean[] = []
  let afterSpace = false
  for (const letter of query.trim()) {
    if (isSpace(letter)) {
      afterSpace ||= /\s/.test(letter)
      continue
    }
    for (const part of foldAll(letter)) {
      letters += part
      spaced.push(afterSpace)
      afterSpace = false
    }
  }
  if (letters === "") {
    return []
  }

  const { text, gaps } = getHaystack(stream)
  const matches: PageMatch[] = []
  let from = 0
  for (;;) {
    const start = text.indexOf(letters, from)
    if (start === -1) {
      return matches
    }
    let fits = true
    for (let i = 1; i < letters.length && fits; i++) {
      // Between two runs both are possible, so only what is known counts.
      fits = gaps[start + i] !== (spaced[i] ? JOINED : SPACED)
    }
    if (fits) {
      matches.push({ start, length: letters.length })
    }
    from = start + (fits ? letters.length : 1)
  }
}

/** The first match that starts at a letter or after it, or the first one. */
export const findMatchFrom = (matches: PageMatch[], place: number) => {
  const index = matches.findIndex(({ start }) => start >= place)
  return index === -1 ? 0 : index
}
