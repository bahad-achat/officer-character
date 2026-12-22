import { describe, expect, it } from "vitest"
import {
  ADDED_PARTS,
  AddedPart,
  findPartOfField,
  getAddedParts,
  getPartEntries,
  getPartsPlan,
  getTemplateParts,
  insertPart,
  movePart,
} from "./documentParts"
import type { OCDocument } from "./models"
import { TEMPLATE_PARTS } from "./templates/parts"
import { TEMPLATES } from "./templates"

const createDocument = (
  parts: AddedPart[] = [],
  changes: Partial<OCDocument> = {},
): OCDocument => ({
  type: "debrief",
  modificationDate: "2026-01-01T00:00:00.000Z",
  parameters: { [ADDED_PARTS]: parts },
  ...changes,
})

const withParts = (document: OCDocument, parts: AddedPart[] | undefined) => ({
  ...document,
  parameters: { ...document.parameters, [ADDED_PARTS]: parts },
})

const getOrder = (document: OCDocument) =>
  getPartEntries(document).map(({ part, added }) => part?.title ?? added!.id)

describe("the parts of the templates", () => {
  it.each(Object.keys(TEMPLATE_PARTS))("%s names existing fields", (type) => {
    const names = TEMPLATES[type].parameters.map(({ name }) => name)
    const fields = getTemplateParts(type).flatMap((part) => part.fields)
    expect(names).toEqual(expect.arrayContaining(fields))
    expect(new Set(fields).size).toBe(fields.length)
  })
})

describe("getPartEntries", () => {
  it("puts an added part before the one that it was added before", () => {
    const document = createDocument([
      { id: "end" },
      { id: "middle", before: "מסקנות" },
    ])
    expect(getOrder(document)).toEqual([
      "כללי",
      "ממצאים",
      "middle",
      "מסקנות",
      "לקחים",
      "המלצות",
      "end",
    ])
  })

  it("keeps a part whose place doesn't exist in another template", () => {
    const document = createDocument([{ id: "a", before: "לקחים" }], {
      type: "meeting-summary",
    })
    expect(getOrder(document).at(-1)).toBe("a")
  })
})

describe("movePart", () => {
  it("goes over one part at a time, in both directions", () => {
    let document = createDocument([{ id: "a" }])
    document = withParts(document, movePart(document, "a", -1))
    expect(getAddedParts(document)).toEqual([{ id: "a", before: "המלצות" }])
    document = withParts(document, movePart(document, "a", 1))
    expect(getAddedParts(document)).toEqual([{ id: "a", before: undefined }])
  })

  it("skips parts that aren't on the page", () => {
    const document = createDocument([{ id: "a" }], { hiddenParts: ["המלצות"] })
    expect(movePart(document, "a", -1)).toEqual([{ id: "a", before: "לקחים" }])
  })

  it("stops at the ends", () => {
    expect(movePart(createDocument([{ id: "a" }]), "a", 1)).toBeUndefined()
    expect(
      movePart(createDocument([{ id: "a", before: "כללי" }]), "a", -1),
    ).toBeUndefined()
  })
})

describe("insertPart", () => {
  it("adds after another part, or at the end", () => {
    const document = createDocument([{ id: "a" }])
    const [first] = getPartEntries(document)
    expect(insertPart(document, first, { id: "b" })).toEqual([
      { id: "b", before: "ממצאים" },
      { id: "a", before: undefined },
    ])
    expect(insertPart(document, undefined, { id: "b" })).toEqual([
      { id: "a", before: undefined },
      { id: "b", before: undefined },
    ])
  })
})

describe("findPartOfField", () => {
  it("finds the part of both kinds of fields", () => {
    const document = createDocument([{ id: "a" }])
    expect(findPartOfField(document, ["causes"])?.part?.title).toBe("מסקנות")
    expect(findPartOfField(document, [ADDED_PARTS, 0, "title"])).toEqual({
      added: { id: "a" },
    })
  })
})

describe("getPartsPlan", () => {
  it("gives the compiler places instead of titles", () => {
    const document = createDocument(
      [{ id: "a", before: "לקחים" }, { id: "b" }],
      { hiddenParts: ["כללי", "חלק שלא קיים"] },
    )
    expect(
      getPartsPlan(document, [{ title: " א ", content: "תוכן" }, {}]),
    ).toMatchObject({
      kind: "items",
      hidden: [0],
      added: [
        { title: "א", content: "תוכן", before: 3 },
        { title: "", content: "", before: null },
      ],
    })
  })

  it("adds nothing to pages with a fixed design", () => {
    expect(
      getPartsPlan(createDocument([{ id: "a" }], { type: "form-870" }), [{}])
        .added,
    ).toEqual([])
  })
})

describe("added parts that were saved in a broken way", () => {
  const withParts = (parts: unknown): OCDocument => ({
    type: "work",
    modificationDate: "",
    parameters: { [ADDED_PARTS]: parts },
  })

  it("are the same list when all of them are whole", () => {
    const parts = [{ id: "a", title: "כותרת", content: "{}", before: "x" }]
    expect(getAddedParts(withParts(parts))).toBe(parts)
  })

  it("keep their places, with only what can be read", () => {
    expect(
      getAddedParts(
        withParts([null, { id: 1, title: "כותרת" }, { title: 5, content: 7 }]),
      ),
    ).toEqual([
      { id: "part-0" },
      { id: "part-1", title: "כותרת" },
      { id: "part-2" },
    ])
  })

  it("are no parts when they aren't a list", () => {
    expect(getAddedParts(withParts("x"))).toEqual([])
    expect(getAddedParts(withParts(null))).toEqual([])
    expect(getAddedParts({ type: "work", modificationDate: "" })).toEqual([])
  })

  it("don't break the plan of the page", () => {
    expect(getPartsPlan(withParts([null, { id: "a" }]), []).added).toEqual([
      { title: "", content: "", before: null },
      { title: "", content: "", before: null },
    ])
  })
})
