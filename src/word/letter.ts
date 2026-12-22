import { getDateParts } from "../dates"
import { ENGLISH_MONTHS } from "../utilities"

/**
 * The parts of a letter that the site writes by itself: the logos, the details
 * of the sender, the date, the recipients, the title and the signature. In a
 * file from Word they are part of the text, and here they have fields of their
 * own, so they are read into the fields and taken out of the text.
 */

const TITLE = /^\s*הנדון\s*:\s*/
const RECIPIENT = /^\s*(אל|דע)\s*:\s*/
// The way that the site writes it: 5 בינואר 2027
const DATE = /^\s*(\d{1,2}) ב(\S+) (\d{4})\s*$/
const GREETING = /^\s*שלום רב,?\s*$/
const CLOSING = /^\s*בברכה,?\s*$/
// The title is at the top of a letter, after a few lines at most.
const MAX_LINES_BEFORE_TITLE = 30
// The head of a letter has names, numbers and dates, and not sentences. A
// longer paragraph before the title is someone's text, and it stays.
const MAX_HEAD_LINE = 100
const MAX_HEAD_CELL = 40
// The name, the rank and the role under the closing, and a signature.
const MAX_LINES_AFTER_CLOSING = 6
const MAX_SIGNATURE_LINE = 60

/** What a letter says about itself, which has fields of its own here. */
export interface LetterProperties {
  title?: string
  to?: string[]
  da?: string[]
  date?: string
  afterSunset?: boolean
}

const getText = (element: Element) => element.textContent ?? ""

/** The lines of a paragraph, or the rows of a table as they are read. */
const getLines = (element: Element) => {
  if (element.tagName === "TABLE") {
    return [...element.querySelectorAll("tr")].map((row) =>
      [...row.children]
        .map((cell) => getText(cell).trim())
        .filter((text) => text !== "")
        .join(" "),
    )
  }
  const copy = element.cloneNode(true) as Element
  copy.querySelectorAll("br").forEach((br) => br.replaceWith("\n"))
  return getText(copy)
    .split("\n")
    .map((text) => text.trim())
}

/** Reads a date that the site wrote, with the Hebrew date that is next to it. */
const readDate = (text: string, texts: string[]) => {
  const [, day, month, year] = DATE.exec(text) ?? []
  const monthIndex = ENGLISH_MONTHS.indexOf(month)
  if (monthIndex === -1) {
    return undefined
  }
  const date = new Date(Number(year), monthIndex, Number(day)).toISOString()
  // After sunset the Hebrew date is already the one of the next day.
  const afterSunset = [true, false].find((afterSunset) =>
    texts.includes(getDateParts({ date, afterSunset })!.hebdate.join(" ")),
  )
  return { date, afterSunset: afterSunset || undefined }
}

/** Whether something above the title is the head of the letter. */
const isHead = (element: Element) =>
  element.tagName === "TABLE"
    ? [...element.querySelectorAll("td, th")].every(
        (cell) => getText(cell).trim().length <= MAX_HEAD_CELL,
      )
    : element.tagName === "P" && getText(element).trim().length <= MAX_HEAD_LINE

/**
 * Takes the title, the recipients and the date out of the text, with the rest
 * of the head of the letter, which the site writes from the settings.
 */
export const takeProperties = (body: HTMLElement): LetterProperties => {
  const lines = [...body.children].slice(0, MAX_LINES_BEFORE_TITLE)
  const title = lines.find(
    (line) => line.tagName === "P" && TITLE.test(getText(line)),
  )
  if (!title) {
    return {}
  }
  const recipients: Record<string, string[]> = { אל: [], דע: [] }
  const before = lines.slice(0, lines.indexOf(title))
  const texts = before.flatMap(getLines)
  let date: ReturnType<typeof readDate>
  for (const line of before) {
    date ??= getLines(line)
      .map((text) => readDate(text, texts))
      .find((date) => date)
    const text = getText(line)
    const kind = line.tagName === "P" && RECIPIENT.exec(text)?.[1]
    if (kind) {
      recipients[kind].push(text.replace(RECIPIENT, "").trim())
    }
    if (kind || GREETING.test(text) || isHead(line)) {
      line.remove()
    }
  }
  title.remove()
  return {
    title: getText(title).replace(TITLE, "").trim(),
    to: recipients["אל"],
    da: recipients["דע"],
    ...date,
  }
}

/**
 * Takes out the closing of a letter with the name and the signature under it,
 * which the site writes from the settings.
 */
export const takeClosing = (body: HTMLElement) => {
  const lines = [...body.children]
  const last = lines.slice(-(MAX_LINES_AFTER_CLOSING + 1))
  const closing = [...last]
    .reverse()
    .find((line) => line.tagName === "P" && CLOSING.test(getText(line)))
  if (!closing) {
    return
  }
  const after = last.slice(last.indexOf(closing) + 1)
  const isSignature = (line: Element) =>
    line.tagName === "P" && getText(line).trim().length <= MAX_SIGNATURE_LINE
  if (after.every(isSignature)) {
    closing.remove()
    after.forEach((line) => line.remove())
  }
}
