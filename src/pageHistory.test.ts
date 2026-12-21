import { describe, expect, it } from "vitest"
import { PageChange, PageHistory } from "./pageHistory"

const createChange = (changes: Partial<PageChange>): PageChange => ({
  key: "title",
  before: "",
  after: "א",
  selectionBefore: [0, 0],
  selectionAfter: [1, 1],
  growth: 1,
  composing: false,
  time: 0,
  ...changes,
})

describe("PageHistory", () => {
  it("undoes letters that were typed together at once", () => {
    const history = new PageHistory()
    history.record(createChange({}))
    history.record(createChange({ before: "א", after: "אב", time: 100 }))
    history.record(createChange({ before: "אב", after: "אבג", time: 2000 }))
    expect(history.undo(() => true)?.value).toBe("אב")
    expect(history.undo(() => true)?.value).toBe("")
    expect(history.canUndo).toBe(false)
    expect(history.redo(() => true)?.value).toBe("אב")
  })

  it("never undoes a field that was changed elsewhere since", () => {
    const history = new PageHistory()
    history.record(createChange({ key: "a" }))
    history.record(createChange({ key: "b", time: 2000 }))
    expect(history.undo((key) => key === "a")?.key).toBe("a")
  })

  it("forgets what was undone once something else is written", () => {
    const history = new PageHistory()
    history.record(createChange({}))
    history.undo(() => true)
    history.record(createChange({ after: "ב", time: 2000 }))
    expect(history.canRedo).toBe(false)
  })
})
