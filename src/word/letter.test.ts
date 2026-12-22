import { describe, expect, it } from "vitest"
import { takeClosing, takeProperties } from "./letter"

const parse = (html: string) => {
  const body = window.document.createElement("body")
  body.innerHTML = html
  return body
}

const row = (...cells: string[]) =>
  `<tr>${cells.map((cell) => `<td><p>${cell}</p></td>`).join("")}</tr>`

// A letter that Word made from a PDF of the site: the head is a table.
const HEAD = `
<p><img src="data:image/png;base64,AAAA" /><img src="data:image/png;base64,BBBB" /></p>
<table>
${row("בית", "הספר", "לקצינים")}
${row("בה״ד", "", "1")}
${row("טלפון", "מטכל״י:", "03-9876443")}
${row("", "", "")}
${row("ט׳", "בטבת", "התשפ״ז")}
${row("19", "בדצמבר", "2026")}
</table>
<p>אל: מפקד צוות 16</p>
<p>דע: מ״פ</p>
<p>שלום רב,</p>
<p>הנדון: <strong>מטלת מנהיגות</strong></p>`

const TEXT = `<ol><li><p>רקע</p></li></ol><p>טקסט של המסמך.</p>`

describe("the head of a letter", () => {
  it("goes to the fields, and out of the text", () => {
    const body = parse(HEAD + TEXT)
    const properties = takeProperties(body)
    expect(properties.title).toBe("מטלת מנהיגות")
    expect(properties.to).toEqual(["מפקד צוות 16"])
    expect(properties.da).toEqual(["מ״פ"])
    expect(new Date(properties.date!).getMonth()).toBe(11)
    expect(new Date(properties.date!).getDate()).toBe(19)
    expect(body.querySelector("img, table")).toBeNull()
    expect(body.textContent).not.toMatch(/בה״ד|טלפון|בדצמבר|שלום רב|הנדון/)
    expect(body.innerHTML.trim()).toBe(TEXT)
  })

  it("reads a date that is written in paragraphs", () => {
    const body = parse(
      `<p>בה״ד 1</p><p>ט׳ בטבת התשפ״ז<br />19 בדצמבר 2026</p><p>הנדון: א</p><p>טקסט</p>`,
    )
    const { date } = takeProperties(body)
    expect(new Date(date!).getFullYear()).toBe(2026)
    expect(body.innerHTML).toBe("<p>טקסט</p>")
  })

  it("keeps a long paragraph that is before the title", () => {
    const long = "משפט ארוך שמישהו כתב לפני הנדון. ".repeat(5)
    const body = parse(`<p>${long}</p><p>הנדון: א</p><p>טקסט</p>`)
    takeProperties(body)
    expect(body.children).toHaveLength(2)
    expect(body.textContent).toContain("משפט ארוך")
  })

  it("keeps a table of text that is before the title", () => {
    const cell = "תא שיש בו משפט שלם וארוך, ולא שם או מספר של יחידה"
    const body = parse(
      `<table>${row(cell, cell)}</table><p>הנדון: א</p><p>טקסט</p>`,
    )
    takeProperties(body)
    expect(body.querySelector("table")).not.toBeNull()
  })

  it("leaves a file without a title as it is", () => {
    const html = `<p><img src="data:image/png;base64,AAAA"></p><p>אל: מישהו</p><p>טקסט</p>`
    const body = parse(html)
    expect(takeProperties(body)).toEqual({})
    expect(body.innerHTML).toBe(html)
  })

  it("leaves everything that is after the title", () => {
    const after = `<p>קצר</p><table>${row("א", "ב")}</table><p><img src="data:image/png;base64,AAAA"></p>`
    const body = parse(`<p>הנדון: א</p>${after}`)
    takeProperties(body)
    expect(body.innerHTML).toBe(after)
  })
})

describe("the closing of a letter", () => {
  it("is taken out with the name and the signature", () => {
    const body = parse(
      `<p>טקסט</p><p>בברכה,</p><p><img src="data:image/png;base64,AAAA"></p><p>רוני יונה, סגן</p><p>מפקד צוות 16</p>`,
    )
    takeClosing(body)
    expect(body.innerHTML).toBe("<p>טקסט</p>")
  })

  it("stays when text comes after it", () => {
    const html = `<p>בברכה,</p><p>${"ועוד משפט ארוך שבא אחרי הברכה ואינו חתימה. ".repeat(3)}</p>`
    const body = parse(html)
    takeClosing(body)
    expect(body.innerHTML).toBe(html)
  })

  it("stays when it's in the middle of the text", () => {
    const html = `<p>בברכה,</p>${"<p>שורה</p>".repeat(8)}`
    const body = parse(html)
    takeClosing(body)
    expect(body.innerHTML).toBe(html)
  })
})
