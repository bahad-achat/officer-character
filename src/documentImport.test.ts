import { describe, expect, it } from "vitest"
import { importBackup } from "./documentImport"

const doc = (text: string) => ({
  type: "work",
  modificationDate: "2026-12-01T10:00:00.000Z",
  parameters: { content: text },
})

describe("a backup of one document", () => {
  it("is added under the name of its file", () => {
    const result = importBackup({}, "תחקיר", doc("א"))
    expect(result).toEqual({
      documents: { תחקיר: doc("א") },
      added: ["תחקיר"],
      isWhole: false,
    })
  })

  it("never replaces another document with the same name", () => {
    const result = importBackup({ a: doc("חדש") }, "a", doc("ישן"))
    expect(result?.documents).toEqual({
      a: doc("חדש"),
      "a (מעותק)": doc("ישן"),
    })
  })

  it("isn't added twice", () => {
    expect(importBackup({ a: doc("א") }, "a", doc("א"))?.added).toEqual([])
  })
})

describe("a backup of the whole storage", () => {
  const storage = {
    Documents: JSON.stringify({ a: doc("א"), b: doc("ב"), junk: { x: 1 } }),
    Settings: JSON.stringify({ fullName: "ישראל" }),
  }

  it("brings its documents, and isn't a document itself", () => {
    const result = importBackup({ a: doc("א") }, "localStorage", storage)
    expect(result).toEqual({
      documents: { a: doc("א"), b: doc("ב") },
      added: ["b"],
      isWhole: true,
    })
  })

  it("may hold the documents as they are", () => {
    const result = importBackup({}, "x", { Documents: { a: doc("א") } })
    expect(result?.added).toEqual(["a"])
  })

  it("adds nothing when its documents can't be read", () => {
    const result = importBackup({}, "x", { Documents: "{" })
    expect(result).toEqual({ documents: {}, added: [], isWhole: true })
  })
})

describe("a file that isn't a backup", () => {
  it.each([
    ["nothing", undefined],
    ["a text", "שלום"],
    ["a list", [doc("א")]],
    ["a format of documents", { myFormat: { name: "פורמט", parameters: [] } }],
    ["a document without a kind", { parameters: {} }],
  ])("isn't added: %s", (_, content) => {
    expect(importBackup({}, "x", content)).toBeUndefined()
  })
})
