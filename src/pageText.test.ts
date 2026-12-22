import { describe, expect, it } from "vitest"
import { alignField, PageStream } from "./pageText"

const stream = (text: string): PageStream => ({
  text,
  pageStarts: [0],
  pages: [],
})

/** The text of the stream that the letters of the field were matched to. */
const read = (letters: string, text: string, ends?: number[]) =>
  [...alignField(letters, stream(text), 0, new Set(ends))]
    .map((place) => (place === -1 ? "?" : text[place]))
    .join("")

const places = (letters: string, text: string) => [
  ...alignField(letters, stream(text), 0),
]

describe("alignField", () => {
  it("finds a field that is all there", () => {
    expect(places("שלוםעולם", "שלוםעולם")).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
  })

  it("skips the header of a page in the middle of a paragraph", () => {
    const letters = "שבחילכלפעילותמסתיימתדרגהלאפוטרת"
    const text = "שבחילכלפעילותמסתיימת" + "שמור3" + "דרגהלאפוטרת"
    expect(places(letters, text).slice(20, 24)).toEqual([25, 26, 27, 28])
  })

  it("doesn't take a letter of the header for the next letter of the text", () => {
    // The page ends before a word that starts like the header.
    const letters = "שבחילכלפעילותמסתיימתבתחקירודרגהלאפוטרת"
    const header = "בלמס3"
    const text = "שבחילכלפעילותמסתיימת" + header + "בתחקירודרגהלאפוטרת"
    const map = places(letters, text)
    expect(map[20]).toBe(20 + header.length)
    expect(map.every((place, letter) => text[place] === letters[letter])).toBe(
      true,
    )
    // One after the other, with only the header between them.
    expect(map.slice(0, 20)).toEqual(Array.from({ length: 20 }, (_, i) => i))
    expect(map.slice(20)).toEqual(Array.from({ length: 18 }, (_, i) => 25 + i))
  })

  it("doesn't take the number of the page for a number in the text", () => {
    const letters = "ראובשנת3000היו"
    const text = "ראובשנת" + "בלמס3" + "3000היו"
    expect(places(letters, text).slice(7)).toEqual([12, 13, 14, 15, 16, 17, 18])
  })

  it("stays in its place when the same words come again later", () => {
    // The page ends between two words that are said again right after.
    const phrase = "במנהיגותמעצבתהפקודמאמין"
    const letters = phrase + "וגם" + phrase + "סוף"
    const text =
      "במנהיגות" + "בלמס2" + "מעצבתהפקודמאמין" + "וגם" + phrase + "סוף"
    const map = places(letters, text)
    expect(map.includes(-1)).toBe(false)
    expect(map.slice(0, 8)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(map[8]).toBe(13)
    for (let letter = 9; letter < map.length; letter++) {
      expect(map[letter]).toBe(map[letter - 1] + 1)
    }
  })

  it("leaves out a letter that isn't on the page", () => {
    expect(read("אבגדהוזחטי", "אבגדהזחטי")).toBe("אבגדה?זחטי")
  })

  it("skips a number that the template puts before a paragraph", () => {
    const letters = "פסקהראשונהפסקהשנייה"
    const text = "1פסקהראשונה2פסקהשנייה"
    expect(read(letters, text, [9])).toBe(letters)
  })
})
