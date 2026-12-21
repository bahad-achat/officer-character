import { describe, expect, it } from "vitest"
import { cleanWordHtml } from "./paste"

// An item of a list, exactly as Word 365 puts it in the clipboard.
const item = (text: string, list: string, level: number, marker: string) =>
  `<p class=MsoListParagraphCxSpMiddle dir=RTL style='margin-top:0in;margin-right:
.5in;margin-bottom:8.0pt;margin-left:0in;mso-add-space:auto;text-align:right;
text-indent:-.25in;mso-list:${list} level${level} lfo1;direction:rtl;unicode-bidi:embed'><![if !supportLists]><span
style='font-family:Symbol;mso-fareast-font-family:Symbol;mso-bidi-font-family:
Symbol'><span style='mso-list:Ignore'>${marker}<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp;
</span></span></span><![endif]><span dir=RTL></span><span lang=HE
style='font-family:"Arial",sans-serif;mso-ascii-font-family:Aptos'>${text}</span><span
dir=LTR><o:p></o:p></span></p>`

const getStructure = (html: string) => {
  const body = window.document.createElement("body")
  body.innerHTML = cleanWordHtml(html)
  const read = (element: Element): string =>
    element.matches("ol, ul")
      ? `${element.localName}(${[...element.children].map(read).join(",")})`
      : element.localName === "li"
        ? [...element.children].map(read).join("")
        : (element.textContent ?? "").trim()
  return [...body.children].map(read).join(" ")
}

describe("cleanWordHtml", () => {
  it("doesn't keep Hebrew paragraphs apart from the others", () => {
    const html = cleanWordHtml(
      "<p class=MsoNormal dir=RTL style='text-align:right;direction:rtl'>עברית</p><p class=MsoNormal style='text-align:center'>אמצע</p>",
    )
    expect(html).not.toContain("right")
    expect(html).toContain("center")
  })

  it("leaves other texts as they are", () => {
    expect(cleanWordHtml("<p>טקסט</p>")).toBe("<p>טקסט</p>")
  })

  it("makes lists with their levels, without the typed numbers", () => {
    expect(
      getStructure(
        "<p class=MsoNormal>פתיחה</p>" +
          item("ראשון", "l0", 1, "1.") +
          item("פנימי", "l0", 2, "א.") +
          item("עוד פנימי", "l0", 2, "ב.") +
          item("שני", "l0", 1, "2.") +
          "<p class=MsoNormal>סוף</p>",
      ),
    ).toBe("פתיחה ol(ראשוןol(פנימי,עוד פנימי),שני) סוף")
  })

  it("tells bullets from numbers", () => {
    expect(
      getStructure(
        item("תבליט", "l1", 1, "·") +
          item("מרובע", "l1", 1, "o") +
          item("מספר", "l0", 1, "1)"),
      ),
    ).toBe("ul(תבליט,מרובע) ol(מספר)")
  })

  it("starts a new list after another paragraph", () => {
    expect(
      getStructure(
        item("א", "l0", 1, "1.") + "<p>באמצע</p>" + item("ב", "l0", 1, "2."),
      ),
    ).toBe("ol(א) באמצע ol(ב)")
  })
})
