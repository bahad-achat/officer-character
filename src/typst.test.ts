import { describe, expect, it } from "vitest"
import { tiptapToTypst } from "./typst"

const paragraph = (text?: string) => ({
  type: "paragraph",
  content: text === undefined ? undefined : [{ type: "text", text }],
})
const document = (...content: object[]) => ({ type: "doc", content })

describe("an empty line of a text", () => {
  it("is a line of its own, as tall as the others", () => {
    const text = tiptapToTypst(
      document(paragraph("first"), paragraph(), paragraph("last")),
    )
    expect(text).toBe('#"first"\n\n~\n\n#"last"\n\n')
  })

  it("is the same with no letters and with only spaces", () => {
    const empty = { type: "paragraph", content: [] }
    const text = tiptapToTypst(
      document(paragraph("first"), empty, paragraph("  ")),
    )
    expect(text).toBe('#"first"\n\n~\n\n~\n\n')
  })

  it("keeps its side", () => {
    const centered = { type: "paragraph", attrs: { textAlign: "center" } }
    expect(tiptapToTypst(document(paragraph("first"), centered))).toBe(
      '#"first"\n\n#align(center)[~\n\n]',
    )
  })

  it("keeps a line break that is alone in its line", () => {
    const broken = { type: "paragraph", content: [{ type: "hardBreak" }] }
    expect(tiptapToTypst(document(paragraph("first"), broken))).toBe(
      '#"first"\n\n#linebreak()\n\n',
    )
  })

  it("leaves a text with no letters at all empty", () => {
    expect(tiptapToTypst(document(paragraph(), paragraph()))).toBe("")
  })
})
