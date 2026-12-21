import { describe, expect, it } from "vitest"
import { applyChanges } from "./hooks"

describe("applyChanges", () => {
  const a = { text: "א" }
  const b = { text: "ב" }

  it("keeps what another tab changed, added and deleted", () => {
    const edited = { text: "א ערוך" }
    const newer = { text: "ב מהמחשב השני" }
    const added = { text: "חדש" }
    expect(
      applyChanges(
        { a, b, c: a },
        { a: edited, b, c: a },
        { a, b: newer, added },
      ),
    ).toEqual({ a: edited, b: newer, added })
  })

  it("passes a deletion on", () => {
    expect(applyChanges({ a, b }, { b }, { a, b })).toEqual({ b })
  })

  it("replaces values that aren't made of entries", () => {
    expect(applyChanges<unknown>(1, 2, 3)).toBe(2)
    expect(applyChanges<unknown>([1], [2], [3])).toEqual([2])
  })
})
