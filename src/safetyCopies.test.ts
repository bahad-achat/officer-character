import { describe, expect, it } from "vitest"
import type { OCDocuments } from "./models"
import {
  chooseCopies,
  FIRST_COPY,
  MAX_DAYS,
  SafetyCopy,
  StoredData,
} from "./safetyCopies"
import { mergeCopy, mergeMissing } from "./safetyRestore"

const NOW = new Date(2026, 11, 22, 9, 30)
const DAY_MS = 24 * 60 * 60 * 1000
const doc = (text: string, date = "2026-12-01T10:00:00.000Z") => ({
  type: "work",
  modificationDate: date,
  parameters: { content: text },
})
const store = (documents: OCDocuments, more: StoredData = {}): StoredData => ({
  Documents: JSON.stringify(documents),
  ...more,
})
const first: SafetyCopy = {
  id: FIRST_COPY,
  kind: "first",
  time: NOW.getTime() - DAY_MS,
  count: 1,
}
const day = (daysAgo: number): SafetyCopy => {
  const date = new Date(NOW.getTime() - daysAgo * DAY_MS)
  return {
    id: `day:2026-12-${String(date.getDate()).padStart(2, "0")}`,
    kind: "day",
    time: date.getTime(),
    count: 1,
  }
}

describe("choosing the safety copies", () => {
  it("keeps what the old site saved, the first time", () => {
    const { add, remove } = chooseCopies(
      [],
      undefined,
      store({ a: doc("x"), b: doc("y") }),
      NOW,
    )
    expect(add).toEqual([
      { id: FIRST_COPY, kind: "first", time: NOW.getTime(), count: 2 },
      { id: "day:2026-12-22", kind: "day", time: NOW.getTime(), count: 2 },
    ])
    expect(remove).toEqual([])
  })

  it("only marks a browser that has nothing saved", () => {
    const { add } = chooseCopies([], undefined, { "Is Tutorial": "true" }, NOW)
    expect(add).toEqual([
      {
        id: FIRST_COPY,
        kind: "first",
        time: NOW.getTime(),
        count: 0,
        isEmpty: true,
      },
    ])
  })

  it("keeps settings without documents in the first copy", () => {
    const { add } = chooseCopies([], undefined, { Settings: "{}" }, NOW)
    expect(add).toEqual([
      { id: FIRST_COPY, kind: "first", time: NOW.getTime(), count: 0 },
    ])
  })

  it("never makes the first copy twice", () => {
    const mark = { ...first, isEmpty: true }
    for (const existing of [first, mark]) {
      const { add } = chooseCopies(
        [existing],
        undefined,
        store({ a: doc("x") }),
        NOW,
      )
      expect(add.map(({ id }) => id)).toEqual(["day:2026-12-22"])
    }
  })

  it("makes one copy a day", () => {
    const { add, remove } = chooseCopies(
      [first, day(0)],
      store({ a: doc("old") }),
      store({ a: doc("new") }),
      NOW,
    )
    expect(add).toEqual([])
    expect(remove).toEqual([])
  })

  it("makes no copy of what the last one has", () => {
    const data = store({ a: doc("x") }, { Settings: '{"rank":"סגן"}' })
    expect(chooseCopies([first, day(1)], { ...data }, data, NOW).add).toEqual(
      [],
    )
    expect(
      chooseCopies(
        [first, day(1)],
        { ...data, Settings: "{}" },
        data,
        NOW,
      ).add.map(({ id }) => id),
    ).toEqual(["day:2026-12-22"])
  })

  it("makes no copy of an empty list, so that a full one isn't pushed out", () => {
    const { add, remove } = chooseCopies(
      [first, day(1)],
      store({ a: doc("x") }),
      store({}),
      NOW,
    )
    expect(add).toEqual([])
    expect(remove).toEqual([])
  })

  it("lets go of the oldest day when there are too many", () => {
    const days = Array.from({ length: MAX_DAYS }, (_, i) => day(i + 1))
    const { add, remove } = chooseCopies(
      [first, ...days],
      store({ a: doc("old") }),
      store({ a: doc("new") }),
      NOW,
    )
    expect(add.map(({ id }) => id)).toEqual(["day:2026-12-22"])
    expect(remove).toEqual([day(MAX_DAYS).id])
  })

  it("empties the copy from the renewal after three months, and keeps its mark", () => {
    const old = { ...first, time: NOW.getTime() - 91 * DAY_MS }
    const google: SafetyCopy = { ...old, id: "google:someone", kind: "google" }
    const { add, remove, empty } = chooseCopies(
      [old, google, day(0)],
      undefined,
      store({ a: doc("x") }),
      NOW,
    )
    expect(add).toEqual([])
    expect(remove).toEqual(["google:someone"])
    expect(empty).toEqual([{ ...old, isEmpty: true }])
  })

  it("keeps documents that can't be read as they are", () => {
    const { add } = chooseCopies([], undefined, { Documents: "{broken" }, NOW)
    expect(add.map(({ id, count }) => [id, count])).toEqual([
      [FIRST_COPY, 1],
      ["day:2026-12-22", 1],
    ])
  })
})

describe("bringing a copy back", () => {
  it("brings back what is missing, and leaves the rest", () => {
    const current = { a: doc("here") }
    const { documents, added } = mergeCopy(current, {
      a: doc("here", "2026-11-01T00:00:00.000Z"),
      b: doc("lost"),
    })
    expect(added).toEqual(["b"])
    expect(documents).toEqual({ a: current.a, b: doc("lost") })
  })

  it("puts a document that changed since next to the one that is here", () => {
    const { documents, added } = mergeCopy(
      { a: doc("new text") },
      { a: doc("old text") },
    )
    expect(added).toEqual(["a (מעותק)"])
    expect(documents).toEqual({
      a: doc("new text"),
      "a (מעותק)": doc("old text"),
    })
  })

  it("doesn't bring the same document back twice", () => {
    const once = mergeCopy({ a: doc("new") }, { a: doc("old") }).documents
    const twice = mergeCopy(once, { a: doc("old") })
    expect(twice.added).toEqual([])
    expect(twice.documents).toEqual(once)
  })

  it("gives another name when the name of the copy is taken", () => {
    const { added } = mergeCopy(
      { a: doc("new"), "a (מעותק)": doc("other") },
      { a: doc("old") },
    )
    expect(added).toEqual(["a (מעותק 2)"])
  })

  it("brings everything back to an empty list, and never removes", () => {
    const copy = { a: doc("x"), b: doc("y") }
    expect(mergeCopy({}, copy)).toEqual({ documents: copy, added: ["a", "b"] })
    expect(mergeCopy(copy, {})).toEqual({ documents: copy, added: [] })
  })

  it("brings back settings that are missing, and keeps those that are here", () => {
    const copy = { fullName: "דנה", signature: "abc" }
    expect(mergeMissing(undefined, copy)).toEqual(copy)
    expect(mergeMissing(null, copy)).toEqual(copy)
    expect(mergeMissing({}, copy)).toEqual(copy)
    expect(mergeMissing({ fullName: "רות" }, copy)).toEqual({
      fullName: "רות",
      signature: "abc",
    })
  })

  it("leaves what is here when nothing is missing", () => {
    expect(mergeMissing({ fullName: "רות" }, { fullName: "דנה" })).toBe(
      undefined,
    )
    expect(mergeMissing(false, true)).toBe(undefined)
    expect(mergeMissing("here", { a: 1 })).toBe(undefined)
    expect(mergeMissing({ a: 1 }, undefined)).toBe(undefined)
    expect(mergeMissing([1], [1, 2])).toBe(undefined)
  })
})
