import { readFileSync } from "fs"
import { describe, expect, it } from "vitest"
import { OCDocuments } from "./models"
import { COMMON_TYPES, getStartTypes } from "./startRow"
import { cssVariablesResolver, theme } from "./theme"

const document = (type: string, day: number) => ({
  type,
  modificationDate: new Date(2026, 0, day).toISOString(),
})

describe("getStartTypes", () => {
  it("shows the usual kinds to someone new", () => {
    expect(getStartTypes({})).toEqual(COMMON_TYPES)
  })

  it("starts with the kinds of the latest documents", () => {
    const documents = {
      a: document("form-870", 1),
      b: document("debrief", 3),
      c: document("form-870", 2),
      d: document("a kind that was removed", 4),
    } as OCDocuments
    expect(getStartTypes(documents)).toEqual([
      "debrief",
      "form-870",
      "work",
      "meeting-summary",
      "plan-approval",
    ])
  })
})

// index.html draws the bar and the row before the site is loaded, so it has
// its own copy of a few values.
describe("index.html", () => {
  const html = readFileSync("index.html", "utf8")
  const plain = (text: string) => text.replace(/["'\s]/g, "")

  it("asks for the pictures of the usual kinds", () => {
    const list = COMMON_TYPES.map((type) => `"${type}",`).join("")
    expect(plain(html)).toContain(plain(list))
  })

  it("has the colors of the theme", () => {
    const [light, dark] = html
      .slice(html.indexOf("<style>"), html.indexOf("</style>"))
      .split("@media (prefers-color-scheme: dark)")
    const colors = cssVariablesResolver(theme as never)
    const check = (css: string, values: Record<string, string>) => {
      const names = [...css.matchAll(/(--[\w-]+):/g)].map((match) => match[1])
      expect(names.length).toBeGreaterThan(4)
      for (const name of names) {
        expect(plain(css)).toContain(plain(`${name}:${values[name]};`))
      }
      expect(plain(css)).toContain(
        plain(`color:${values["--mantine-color-text"]};`),
      )
    }
    check(light, colors.light)
    check(dark, colors.dark)
    expect(plain(light)).toContain(
      plain(`html{background:${colors.light["--mantine-color-body"]};`),
    )
    expect(plain(dark)).toContain(
      plain(`html{background:${theme.colors!.dark![7]};`),
    )
    expect(plain(light)).toContain(plain(`font-family:${theme.fontFamily};`))
  })
})
