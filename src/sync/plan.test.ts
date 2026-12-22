import { describe, expect, it } from "vitest"
import type { OCDocument, OCDocuments } from "../models"
import {
  fitPlan,
  FORMAT,
  GoogleData,
  planSettings,
  planSync,
  SyncedDates,
} from "./plan"

const at = (day: number) => `2026-05-0${day}T00:00:00.000Z`
const NOW = at(9)

const createDocument = (
  text: string,
  day: number,
  changes: Partial<OCDocument> = {},
): OCDocument => ({
  type: "work",
  modificationDate: at(day),
  parameters: { content: text },
  ...changes,
})

const plan = ({
  local = {},
  documents = {},
  synced = {},
  open = [],
  ...google
}: {
  local?: OCDocuments
  documents?: OCDocuments
  synced?: Record<string, SyncedDates>
  open?: string[]
} & Omit<GoogleData, "documents">) =>
  planSync({
    local,
    google: { format: FORMAT, ...google, documents },
    synced,
    open: new Set(open),
    now: NOW,
  })

const day = (n: number): SyncedDates => [at(n), at(n)]

describe("a change on one side", () => {
  it("uploads what is new or changed here", () => {
    const local = { a: createDocument("חדש", 2), b: createDocument("ב", 1) }
    const result = plan({
      local,
      documents: { a: createDocument("א", 1) },
      synced: { a: day(1) },
    })
    expect(result.google).toEqual(local)
    expect(result.here).toEqual({})
  })

  it("downloads what is new or changed in Google", () => {
    const documents = { a: createDocument("חדש", 2), b: createDocument("ב", 1) }
    const result = plan({
      local: { a: createDocument("א", 1) },
      documents,
      synced: { a: day(1) },
    })
    expect(result.here).toEqual(documents)
    expect(result.copies).toEqual([])
  })

  it("doesn't replace a document that is open", () => {
    const result = plan({
      local: { a: createDocument("א", 1) },
      documents: { a: createDocument("חדש", 2) },
      synced: { a: day(1) },
      open: ["a"],
    })
    expect(result.here).toEqual({})
    // So the next sync still knows that it has to be downloaded.
    expect(result.dates.a).toEqual(day(1))
  })
})

describe("a change on both sides", () => {
  it("keeps both versions", () => {
    const ours = createDocument("שלי", 3)
    const theirs = createDocument("שלהם", 2)
    const result = plan({
      local: { a: ours },
      documents: { a: theirs },
      synced: { a: day(1) },
    })
    expect(result.google).toEqual({ a: ours, "a (גרסה נוספת)": theirs })
    expect(result.here).toEqual({ "a (גרסה נוספת)": theirs })
    expect(result.copies).toEqual(["a (גרסה נוספת)"])
  })

  it("doesn't copy an earlier version that has nothing else", () => {
    const ours = createDocument("התחלה והמשך", 3)
    const result = plan({
      local: { a: ours },
      documents: { a: createDocument("התחלה", 1) },
    })
    expect(result.google).toEqual({ a: ours })
    expect(result.copies).toEqual([])
  })

  it.each(["a (גרסה נוספת)", "a (מ-Google)"])(
    "doesn't keep the same version twice, as %s",
    (copy) => {
      const ours = createDocument("שלי", 3)
      const theirs = createDocument("שלהם", 4)
      const result = plan({
        local: { a: ours },
        documents: { a: theirs, [copy]: ours },
      })
      expect(result.copies).toEqual([])
      expect(result.here.a).toEqual(theirs)
    },
  )

  it("gives a third version a name of its own", () => {
    const ours = createDocument("שלי", 3)
    const theirs = createDocument("שלהם", 4)
    const result = plan({
      local: { a: ours, "a (גרסה נוספת)": createDocument("אחר", 1) },
      documents: { a: theirs },
    })
    expect(result.copies).toEqual(["a (גרסה נוספת 2)"])
  })
})

describe("a file that was saved as a document by mistake", () => {
  // What the old site saved when a backup of the storage was dropped on it.
  const backup = { Documents: "{}", Settings: "{}" } as unknown as OCDocument

  it("isn't brought from Google", () => {
    const result = plan({ documents: { localStorage: backup } })
    expect(result.here).toEqual({})
    expect(result.google).toEqual({ localStorage: backup })
  })

  it("isn't sent to Google", () => {
    const result = plan({ local: { localStorage: backup } })
    expect(result.google).toEqual({})
    expect(result.here).toEqual({})
  })

  it("stays on both sides after it was synced", () => {
    const result = plan({
      local: { localStorage: backup },
      documents: { localStorage: backup },
      synced: { localStorage: ["", ""] },
    })
    expect(result.here).toEqual({})
    expect(result.google).toEqual({ localStorage: backup })
    expect(result.deleted).toEqual({})
  })

  it("isn't deleted from Google when it's missing here", () => {
    const result = plan({
      documents: { localStorage: backup },
      synced: { localStorage: ["", ""] },
    })
    expect(result.google).toEqual({ localStorage: backup })
    expect(result.deleted).toEqual({})
  })

  it("isn't anything else that has no kind, which is synced as before", () => {
    const odd = { title: "בלי סוג", parameters: {} } as unknown as OCDocument
    const here = plan({ local: { a: odd } })
    expect(here.google).toEqual({ a: odd })
    const there = plan({ documents: { a: odd } })
    expect(there.here).toEqual({ a: odd })
  })

  it("doesn't stop the documents next to it", () => {
    const real = createDocument("טקסט", 2)
    const result = plan({
      local: { a: real, localStorage: backup },
      documents: { localStorage: null as unknown as OCDocument },
    })
    expect(result.google.a).toEqual(real)
  })
})

describe("the old site", () => {
  it("never replaces a newer text with what it saved", () => {
    const ours = createDocument("טקסט וגם חלק חדש", 5)
    const result = plan({
      local: { a: ours },
      documents: { a: createDocument("טקסט", 2) },
      synced: { a: day(5) },
      format: undefined,
    })
    expect(result.here).toEqual({})
    expect(result.google.a).toEqual(ours)
  })

  it("keeps both when it edited an outdated version", () => {
    const ours = createDocument("נוסף בחדש", 5)
    const theirs = createDocument("נוסף בישן", 7)
    const result = plan({
      local: { a: ours },
      documents: { a: theirs },
      synced: { a: day(5) },
      format: undefined,
    })
    expect(result.google).toEqual({ a: ours, "a (גרסה נוספת)": theirs })
  })
})

describe("deleting", () => {
  it("passes a deletion on", () => {
    const here = plan({
      documents: { a: createDocument("א", 1) },
      synced: { a: day(1) },
    })
    expect(here.google).toEqual({})
    expect(here.deleted).toEqual({ a: NOW })
    const there = plan({
      local: { a: createDocument("א", 1) },
      synced: { a: day(1) },
      deleted: here.deleted,
    })
    expect(there.here).toEqual({ a: null })
  })

  it("brings back a document that was edited since", () => {
    const local = { a: createDocument("נערך", 3) }
    const result = plan({ local, synced: { a: day(1) }, deleted: { a: at(2) } })
    expect(result.google).toEqual(local)
    expect(result.deleted).toEqual({})
  })

  it("brings back a document from a backup", () => {
    const local = { a: createDocument("מהגיבוי", 1) }
    // The backup is restored without the dates of the last sync.
    expect(plan({ local, deleted: { a: at(2) } }).google).toEqual(local)
  })

  it("never deletes what is only missing from Google", () => {
    const local = { a: createDocument("א", 1) }
    const result = plan({ local, synced: { a: day(1) } })
    expect(result.here).toEqual({})
    expect(result.google).toEqual(local)
  })
})

describe("documents that aren't kept in Google", () => {
  it("doesn't send classified ones unless asked", () => {
    const classified = createDocument("א", 1, { secretness: "שמור" })
    expect(plan({ local: { a: classified } }).google).toEqual({})
    const asked = { ...classified, keepInGoogle: true }
    expect(plan({ local: { a: asked } }).google).toEqual({ a: asked })
  })

  it("removes one that the person chose, and other computers don't return it", () => {
    const first = plan({
      local: { a: createDocument("א", 2, { keepInGoogle: false }) },
      documents: { a: createDocument("א", 1) },
      synced: { a: day(1) },
    })
    expect(first.google).toEqual({})
    expect(first.notSaved).toEqual({ a: NOW })
    const other = plan({
      local: { a: createDocument("א", 1) },
      synced: { a: day(1) },
      notSaved: first.notSaved,
    })
    expect(other.google).toEqual({})
    expect(other.here).toEqual({})
  })

  it("sends a new document that got the same name later", () => {
    const local = { a: createDocument("מסמך אחר", 5) }
    const result = plan({ local, notSaved: { a: at(3) } })
    expect(result.google).toEqual(local)
    expect(result.notSaved).toEqual({})
  })

  it("leaves another person's choice of a name alone", () => {
    const theirs = createDocument("מסמך אחר", 5)
    const result = plan({
      local: { a: createDocument("פרטי", 2, { keepInGoogle: false }) },
      documents: { a: theirs },
    })
    expect(result.google).toEqual({ a: theirs })
    expect(result.here).toEqual({})
  })
})

describe("fitPlan", () => {
  const large = "x".repeat(5000)

  it("leaves out what has no room, and keeps the rest", () => {
    const local = { a: createDocument(large, 1), b: createDocument("ב", 1) }
    const google = { format: FORMAT }
    const result = fitPlan(plan({ local }), google, {}, 2000)
    expect(result.google).toEqual({ b: local.b })
    expect(result.tooLarge).toEqual(["a"])
    expect(result.dates.a).toBeUndefined()
  })

  it("remembers the last sync of a document that grew too large", () => {
    const before = createDocument("לפני", 1)
    const google = { format: FORMAT, documents: { a: before } }
    const synced = { a: day(1) }
    const local = { a: createDocument("אחר " + large, 2) }
    const result = fitPlan(
      plan({ local, ...google, synced }),
      google,
      synced,
      2000,
    )
    expect(result.google).toEqual({ a: before })
    // Otherwise the next sync would take the old version for a change of others.
    const next = plan({ local, ...google, synced: result.dates })
    expect(next.copies).toEqual([])
  })
})

describe("planSettings", () => {
  it("keeps what is here the first time, and brings what is missing", () => {
    expect(
      planSettings(
        { rank: "סרן" },
        { rank: "סגן", fullName: "דנה" },
        undefined,
      ),
    ).toEqual({ here: { fullName: "דנה" }, there: { rank: "סרן" } })
  })

  it("brings a change from another computer instead of undoing it", () => {
    expect(
      planSettings({ rank: "סגן" }, { rank: "סרן" }, { rank: "סגן" }),
    ).toEqual({ here: { rank: "סרן" }, there: {} })
  })

  it("doesn't send logos that only this browser has", () => {
    expect(planSettings({ logos: ["my-logo"] }, {}, undefined).there).toEqual(
      {},
    )
  })
})
