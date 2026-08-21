import { OCDocuments } from "./models"
import { arraysEqual } from "./utilities"

export const getPeople = (documents: OCDocuments) => {
  const list = new Set<string>()
  for (const document of Object.values(documents)) {
    // Backwards compatibility with string da's.
    if (typeof document?.da === "string") {
      document.da = (document.da as string).split(",").map((x) => x.trim())
    }

    for (const to of document.to ?? []) {
      list.add(to)
    }
    for (const da of document.da ?? []) {
      list.add(da)
    }
  }

  return [...list].sort()
}

export const findPersonErrors = (person: string | undefined) => {
  if (!person) {
    return
  }
  person = person.replace(/״/g, '"')

  if (person.includes("/")) {
    return "יש לציין הייררכייה באמצעות מקפים ולא /, למשל: בה״ד 1 - מגמת נחשון ולא: בה״ד 1/מגמת נחשון"
  }

  if (
    person.includes('סג"ן') ||
    person.includes('סג"נ') ||
    person.includes('סר"ן') ||
    person.includes('סר"נ')
  ) {
    return "יש לכתוב סגן/סרן ולא סג״ן/סר״ן/סג״נ/סר״נ"
  }

  if (person.includes('אל"מ')) {
    return "יש לכתוב אל״ם ולא אל״מ"
  }

  if (person.includes('סג"מ')) {
    return "יש לכתוב סג״ם ולא סג״מ"
  }
}

export const getRank = (person: string) => {
  return person.split("-").at(-1)!.trim().split(" ")[0].replace("״", '"')
}

export const rankLists = [
  [
    "שוחר",
    "שוחרת",
    "צוער",
    "צוערת",
    "טוראי",
    'רב"ט',
    "סמל",
    'רס"ל',
    'רס"ר',
    "רס״ם",
    'רס"ב',
    'רנ"ם',
    'רנ"ג',
  ],
  [
    "שוחר",
    "שוחרת",
    "צוער",
    "צוערת",
    "טוראי",
    'רב"ט',
    "סמל",
    'סג"ם',
    'קמ"א',
    "סגן",
    'קא"ב',
    "סרן",
    'רס"ן',
    'סא"ל',
    'אל"ם',
    'תא"ל',
    "אלוף",
    'רא"ל',
  ],
]



/** Checks that the array is sorted by rank and valid */
export const findPersonListErrors = (people: string[]): string | undefined => {
  for (const person of people) {
    const error = findPersonErrors(person)
    if (error) {
      return error
    }
  }

  const ranks = people.map(getRank)
  for (const rankList of rankLists) {
    const indices = ranks
      .map((r) => rankList.indexOf(r))
      .filter((x) => x !== -1)
    if (
      !arraysEqual(
        [...indices].sort((a, b) => b - a),
        indices,
      )
    ) {
      return "הרשימה צריכה להיות ממוינת לפי דרגה!"
    }
  }
  return
}
