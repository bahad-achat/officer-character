import { describe, expect, it } from "vitest"
import { convertWordLists } from "./paste"

// The way Word writes an item of a list when it's copied.
const item = (text: string, list: string, level: number, marker: string) =>
  `<p class=MsoListParagraph dir=RTL style='margin-right:36.0pt;text-indent:-18.0pt;mso-list:${list} level${level} lfo1;direction:rtl'><![if !supportLists]><span style='font-family:Symbol'><span style='mso-list:Ignore'>${marker}<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp; </span></span></span><![endif]><span lang=HE>${text}</span></p>`

const getStructure = (html: string) => {
  const body = window.document.createElement("body")
  body.innerHTML = convertWordLists(html)
  const read = (element: Element): string =>
    element.matches("ol, ul")
      ? `${element.localName}(${[...element.children].map(read).join(",")})`
      : element.localName === "li"
        ? [...element.children].map(read).join("")
        : (element.textContent ?? "").trim()
  return [...body.children].map(read).join(" ")
}

describe("convertWordLists", () => {
  it("leaves other texts as they are", () => {
    expect(convertWordLists("<p>טקסט</p>")).toBe("<p>טקסט</p>")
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
