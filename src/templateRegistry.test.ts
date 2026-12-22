import { beforeEach, describe, expect, it } from "vitest"
import { getTemplates, readCustomFormats } from "./templateRegistry"

const save = (formats: unknown) =>
  localStorage.setItem("Custom Formats", JSON.stringify(formats))

describe("formats that a person added", () => {
  beforeEach(() => localStorage.clear())

  it("are read as they are when they're whole", () => {
    const format = {
      group: "צה״לי",
      name: "שלי",
      color: "red",
      parameters: [{ name: "x", label: "שדה" }],
    }
    save({ mine: format })
    expect(readCustomFormats()).toEqual({ mine: format })
  })

  it("get what they lack, so that the site opens", () => {
    save({ mine: { name: "שלי" }, bare: {} })
    expect(readCustomFormats()).toEqual({
      mine: { name: "שלי", group: "כללי", color: "gray", parameters: [] },
      bare: { name: "bare", group: "כללי", color: "gray", parameters: [] },
    })
  })

  it("leave out what isn't a format or a field", () => {
    save({
      none: null,
      text: "x",
      mine: { name: "שלי", parameters: [{ name: "x" }, {}, null, "y"] },
    })
    expect(Object.keys(readCustomFormats())).toEqual(["mine"])
    expect(readCustomFormats().mine.parameters).toEqual([{ name: "x" }])
  })

  it("are nothing when what is saved isn't a list of formats", () => {
    for (const saved of [null, [], "text", 5]) {
      save(saved)
      expect(readCustomFormats()).toEqual({})
    }
    localStorage.setItem("Custom Formats", "{broken")
    expect(readCustomFormats()).toEqual({})
  })

  it("never hide the site's own formats", () => {
    save({ mine: {} })
    const templates = getTemplates()
    expect(templates.work.name).toBe("עבודה")
    expect(templates.mine.parameters.map(({ name }) => name)).toEqual([
      "added-parts",
    ])
  })
})
