import { describe, expect, it } from "vitest"
import { nestItemContents } from "./lists"
import { ITEM_CONTENT_END, ITEM_CONTENT_START } from "./prepare"

const start = (level: number) =>
  `<p class="${ITEM_CONTENT_START}${level}">-</p>`
const END = `<p class="${ITEM_CONTENT_END}">-</p>`

const nest = (html: string) => {
  const body = window.document.createElement("body")
  body.innerHTML = html
  nestItemContents(body)
  return body.innerHTML
}

describe("nestItemContents", () => {
  it("puts paragraphs inside the item, and the numbers go on", () => {
    expect(
      nest(
        `<ol><li>א</li></ol>${start(1)}<p>גוף</p><p>עוד</p>${END}<ol><li>ב</li></ol><p>סוף</p>`,
      ),
    ).toBe("<ol><li>א<p>גוף</p><p>עוד</p></li><li>ב</li></ol><p>סוף</p>")
  })

  it("goes on after bullets and a table", () => {
    expect(
      nest(
        `<ol><li>א</li></ol>${start(1)}<ul><li>תבליט</li></ul><table></table>${END}<ol><li>ב</li></ol>`,
      ),
    ).toBe(
      "<ol><li>א<ul><li>תבליט</li></ul><table></table></li><li>ב</li></ol>",
    )
  })

  it("goes on after empty lines, which aren't kept", () => {
    expect(
      nest(`<ol><li>א</li></ol>${start(1)}${END}<ol><li>ב</li></ol>`),
    ).toBe("<ol><li>א</li><li>ב</li></ol>")
  })

  it("continues an inner list, whatever holds its next part", () => {
    expect(
      nest(
        `<ol><li>1<ol><li>א</li></ol></li></ol>${start(2)}<p>גוף</p>${END}<ul><li><ol><li>ב</li></ol></li></ul><ol><li>2</li></ol>`,
      ),
    ).toBe(
      "<ol><li>1<ol><li>א<p>גוף</p></li><li>ב</li></ol></li><li>2</li></ol>",
    )
  })

  it("continues lists of several levels after one break", () => {
    expect(
      nest(
        `<ol><li>1<ol><li>א</li></ol></li></ol>${start(2)}<p>גוף</p>${END}<ul><li><ul><li><ol><li>i</li><li>ii</li></ol></li></ul><ol><li>ב</li></ol></li></ul>${start(2)}<p>גוף ב</p>${END}<ol><li>2</li></ol>`,
      ),
    ).toBe(
      "<ol><li>1<ol><li>א<p>גוף</p><ol><li>i</li><li>ii</li></ol></li><li>ב<p>גוף ב</p></li></ol></li><li>2</li></ol>",
    )
  })

  it("moves what is inside of an inner item first", () => {
    expect(
      nest(
        `<ol><li>1</li></ol>${start(1)}<ul><li>א</li></ul>${start(1)}<p>של א</p>${END}<ul><li>ב</li></ul>${END}<ol><li>2</li></ol>`,
      ),
    ).toBe(
      "<ol><li>1<ul><li>א<p>של א</p></li><li>ב</li></ul></li><li>2</li></ol>",
    )
  })

  it("leaves what has no list before it, without the marks", () => {
    expect(nest(`<p>א</p>${start(1)}<p>ב</p>${END}`)).toBe("<p>א</p><p>ב</p>")
  })

  it("takes a list out of one that only holds it", () => {
    expect(nest("<ul><li><ol><li>א</li></ol></li></ul>")).toBe(
      "<ol><li>א</li></ol>",
    )
  })
})
