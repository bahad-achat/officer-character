import { describe, expect, it } from "vitest"
import { assessRisk, updateRiskAssessments } from "./riskAssessment"

const change = (before: object, after: object, others: object[] = []) =>
  (
    updateRiskAssessments(
      { risk: [...others, before] },
      { risk: [...others, after] },
    ).risk as object[]
  ).at(-1)

describe("the assessment of a risk", () => {
  it("follows the table", () => {
    const table = [
      ["חמורה", [10, 9, 7, 3]],
      ["בינונית", [9, 8, 6, 1]],
      ["זניחה", [5, 4, 2, 0]],
    ] as const
    const probabilities = ["גבוהה", "בינונית", "נמוכה", "זניחה"]
    for (const [severity, row] of table) {
      row.forEach((assessment, i) =>
        expect(assessRisk(probabilities[i], severity)).toBe(String(assessment)),
      )
    }
  })

  it("reads short forms and any kind of apostrophe", () => {
    expect(assessRisk("ג'", "ח'")).toBe("10")
    expect(assessRisk("נ׳", " ב׳ ")).toBe("6")
    expect(assessRisk("ז'", "בינונית")).toBe("1")
  })

  it("doesn't guess what the table doesn't have", () => {
    expect(assessRisk("ג'", "A")).toBeUndefined()
    expect(assessRisk("", "חמורה")).toBeUndefined()
    expect(assessRisk(undefined, undefined)).toBeUndefined()
  })
})

describe("a change of a risk", () => {
  it("fills in the assessment when both are known", () => {
    expect(
      change(
        { "probability-1": "גבוהה" },
        { "probability-1": "גבוהה", "danger-level-1": "חמורה" },
      ),
    ).toMatchObject({ "assessment-1": "10" })
  })

  it("follows a later change, in each round by itself", () => {
    const before = {
      "probability-1": "גבוהה",
      "danger-level-1": "חמורה",
      "assessment-1": "10",
      "probability-2": "גבוהה",
      "danger-level-2": "חמורה",
      "assessment-2": "10",
    }
    expect(change(before, { ...before, "probability-2": "זניחה" })).toEqual({
      ...before,
      "probability-2": "זניחה",
      "assessment-2": "3",
    })
  })

  it("takes its own assessment back when one is deleted", () => {
    const before = {
      "probability-1": "ב'",
      "danger-level-1": "ב'",
      "assessment-1": "8",
    }
    expect(change(before, { ...before, "probability-1": "" })).toMatchObject({
      "assessment-1": "",
    })
  })

  it("keeps an assessment that was typed", () => {
    const before = {
      "probability-1": "ב'",
      "danger-level-1": "ב'",
      "assessment-1": "5",
    }
    expect(change(before, { ...before, "probability-1": "ג'" })).toMatchObject({
      "assessment-1": "5",
    })
    // Typing the assessment itself is never corrected.
    expect(change(before, { ...before, "assessment-1": "2" })).toMatchObject({
      "assessment-1": "2",
    })
  })

  it("leaves a document from before the table as it was written", () => {
    const old = {
      stage: "לפני",
      "probability-1": "ג'",
      "danger-level-1": "A",
      "assessment-1": "7",
      "probability-2": "נ'",
      "danger-level-2": "A",
      "assessment-2": "",
    }
    expect(change(old, { ...old, stage: "אחרי" })).toEqual({
      ...old,
      stage: "אחרי",
    })
    expect(change(old, { ...old, "probability-2": "ז'" })).toEqual({
      ...old,
      "probability-2": "ז'",
    })
  })

  it("leaves risks that are added, removed or moved", () => {
    const a = {
      "probability-1": "ג'",
      "danger-level-1": "ח'",
      "assessment-1": "",
    }
    const b = {
      "probability-1": "ז'",
      "danger-level-1": "ז'",
      "assessment-1": "4",
    }
    const cases = [
      [
        [a, b],
        [b, a],
      ],
      [[a, b], [b]],
      [[a], [a, b]],
    ]
    for (const [before, after] of cases) {
      const next = { risk: after }
      expect(updateRiskAssessments({ risk: before }, next)).toBe(next)
    }
  })

  it("leaves documents without risks", () => {
    const next = { title: "a" }
    expect(updateRiskAssessments({}, next)).toBe(next)
  })
})
