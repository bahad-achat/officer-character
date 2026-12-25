import { canonicalize, onlySpecificAllowed } from "./errorChecking"
import type { TemplateParameter } from "./typst"

/**
 * The risk assessment is read from a table, by how probable the risk is and
 * how severe. Both may be written as a word or as its first letter, which is
 * how the probability was written before the table was built in.
 */
const PROBABILITIES = [
  ["גבוהה", "ג'"],
  ["בינונית", "ב'"],
  ["נמוכה", "נ'"],
  ["זניחה", "ז'"],
]
// The severity used to be a letter, explained as "קל, בינוני, חמור": A is the
// lightest and C the most severe. Documents written that way still count.
const SEVERITIES = [
  ["חמורה", "ח'", "C"],
  ["בינונית", "ב'", "B"],
  ["זניחה", "ז'", "A"],
]

// A row for every severity, and a column for every probability.
const ASSESSMENTS = [
  [10, 9, 7, 3],
  [9, 8, 6, 1],
  [5, 4, 2, 0],
]

const find = (names: string[][], value: unknown) => {
  const text = typeof value === "string" ? canonicalize(value).trim() : ""
  return names.findIndex((forms) => forms.includes(text))
}

export const assessRisk = (probability: unknown, severity: unknown) => {
  const column = find(PROBABILITIES, probability)
  const row = find(SEVERITIES, severity)
  return column === -1 || row === -1
    ? undefined
    : String(ASSESSMENTS[row][column])
}

type Risk = Record<string, unknown>

const ROUNDS = ["1", "2"]

const assessRound = (risk: Risk, round: string) =>
  assessRisk(risk[`probability-${round}`], risk[`danger-level-${round}`])

/**
 * Keeps the assessment of a risk in step with its probability and severity.
 * An assessment that was typed and isn't the one of the table is left as it
 * is, and so is every risk that wasn't changed just now.
 */
const updateRisk = (previous: Risk, next: Risk) => {
  let updated = next
  for (const round of ROUNDS) {
    const key = `assessment-${round}`
    const before = assessRound(previous, round)
    const after = assessRound(next, round)
    const typed = String(next[key] ?? "").trim()
    if (
      before === after ||
      next[key] !== previous[key] ||
      (typed !== "" && typed !== before)
    ) {
      continue
    }
    updated = { ...updated, [key]: after ?? "" }
  }
  return updated
}

const isRisk = (value: unknown): value is Risk =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** Called with the fields of a document before and after a change. */
export const updateRiskAssessments = (
  previous: Record<string, unknown>,
  next: Record<string, unknown>,
) => {
  const before: unknown = previous.risk
  const after: unknown = next.risk
  if (
    before === after ||
    !Array.isArray(before) ||
    !Array.isArray(after) ||
    before.length !== after.length
  ) {
    return next
  }
  // A change of one risk is someone typing in it. Anything else moves risks
  // around, and they come with what they had.
  const changed = after.flatMap((risk, index) =>
    risk === before[index] ? [] : [index],
  )
  if (changed.length !== 1) {
    return next
  }
  const [index] = changed
  if (!isRisk(before[index]) || !isRisk(after[index])) {
    return next
  }
  const updated = updateRisk(before[index], after[index])
  return updated === after[index]
    ? next
    : { ...next, risk: after.map((risk, i) => (i === index ? updated : risk)) }
}

const ASSESSMENT_TUTORIAL =
  "מחושבת לבד מהסבירות ומהחומרה לפי הטבלה: 0–4 סיכון קביל, 5–8 בינוני, 9 גבוה, 10 בלתי קביל"

const getRound = (round: string, name: string, severityNote = "") => [
  {
    name: `probability-${round}`,
    label: `סבירות ${name}`,
    placeholder: "בינונית",
    errorChecker: (v: string) =>
      onlySpecificAllowed(v.trim(), PROBABILITIES.flat()),
    tutorial: "גבוהה, בינונית, נמוכה או זניחה. אפשר גם בקיצור: ג', ב', נ', ז'",
  },
  {
    name: `danger-level-${round}`,
    label: `חומרה ${name}`,
    placeholder: "בינונית",
    errorChecker: (v: string) =>
      onlySpecificAllowed(
        v.trim(),
        SEVERITIES.flat(),
        "חייב להיות אחת מבין חמורה, בינונית, זניחה, ח', ב', ז'!",
      ),
    tutorial: `חמורה, בינונית או זניחה. אפשר גם בקיצור: ח', ב', ז'.${severityNote}`,
  },
  {
    name: `assessment-${round}`,
    label: `הערכת סיכון ${name}`,
    errorChecker: (v: string) =>
      onlySpecificAllowed(
        v.trim(),
        ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
        "הערכת הסיכון חייבת להיות בין 0-10!",
      ),
    tutorial: ASSESSMENT_TUTORIAL,
  },
]

/** The list of risks, which is the same in every template that has one. */
export const RISK_PARAMETER: TemplateParameter = {
  name: "risk",
  label: "סיכון",
  variadic: true,
  children: [
    {
      name: "stage",
      label: "שלב במשימה",
      placeholder: "לפני הסיור",
      tutorial: "ביחס למופע - לפני/במהלך/אחרי האירוע",
    },
    {
      name: "danger",
      label: "סכנה",
      tutorial: "הגורם הכללי",
      placeholder: "עייפות",
    },
    {
      name: "risk",
      label: "סיכון",
      tutorial: "הדבר הספציפי שנובע מהסכנה",
      placeholder: "תאונה",
    },
    {
      name: "cause-5m",
      label: "גורם 5M",
      tutorial: "מקום, משימה, פו״ש, אדם, אמל״ח",
    },
    ...getRound("1", "ראשונה"),
    {
      name: "preventive-measures",
      label: "פעילות מתקנת",
      placeholder: "הקפדה על שעות מנוחה ושינה",
    },
    ...getRound("2", "שנייה", " החומרה לא משתנה אחרי פעילות מתקנת!"),
    {
      name: "responsible",
      label: "אחראי/ת לביצוע",
      tutorial: "נרצה להיות ספציפיים!",
    },
  ],
}
