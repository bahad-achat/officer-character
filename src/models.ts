import { Settings } from "./pages/SettingsPage"

export interface OCDocument {
  type: string
  modificationDate: string

  title?: string
  secretness?: string
  date?: string
  afterSunset?: boolean
  to?: string[]
  da?: string[]
  forCivillians?: boolean
  parameters?: Record<string, any>
  // The titles of the template's parts that were taken out of the document.
  hiddenParts?: string[]
  settings?: Settings
  overrideSettings?: boolean
  // Whether it's synced with Google, when the person chose it.
  keepInGoogle?: boolean
}

export interface OCDocuments {
  [documentName: string]: OCDocument
}

/** Whether a file holds a document, as a backup of one does. */
export const isDocument = (value: unknown): value is OCDocument =>
  !!value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  typeof (value as OCDocument).type === "string"

/**
 * Whether a saved entry can't be a document: the old site saved any file that
 * was dropped on the list as one, also a backup of the whole storage. Only
 * what surely isn't a document counts, since such an entry isn't shown.
 */
export const isSavedByMistake = (value: unknown) =>
  !value ||
  typeof value !== "object" ||
  Array.isArray(value) ||
  (typeof (value as OCDocument).type !== "string" && "Documents" in value)

export interface OCPracticeInfo {
  remainingQuestionIndices: number[]
  // Whether to automatically restart practicing
  autoRestart?: boolean
}

export interface OCQuestionStatistics {
  success?: number
  fail?: number
}

export interface OCPracticeStatistics {
  streak?: number
  questionStatistics?: Record<number, OCQuestionStatistics>
}

export interface OCSessionStatistics {
  startDate?: string
  endDate?: string
  mistakes?: Record<number, number[]>
  correct?: number[]
}

export const getDefaultRank = (settings: Settings) => {
  return settings.sex === "נקבה" ? "צוערת" : "צוער"
}

export const getDefaultJobTitle = (settings: Settings) => {
  const pluga =
    settings.pluga && settings.pluga.trim() !== "" ? settings.pluga : "X"
  const rankStr = settings.sex === "נקבה" ? "צוערת" : "צוער"

  if (settings.preset === "alon") {
    return `${rankStr} פלוגה ${pluga}\nבית הספר לקצינים`
  } else if (settings.preset === "erez") {
    return `${rankStr} פלוגה ${pluga}\nבית הספר לקצינים`
  } else if (settings.preset === "brosh") {
    return `${rankStr} קורס קצינים`
  }
  return rankStr + " בבית הספר לקצינים"
}

export const getDefaultSenderDetails = (settings: Settings) => {
  const broshPluga =
    settings.pluga && settings.pluga.trim() !== "" ? settings.pluga : "X"

  if (settings.preset === "alon") {
    return `בית הספר לקצינים\nבה"ד 1\nמגמת מומחים\nגדוד אלון\nטלפון מטכל"י: 03-9876443\nטלפון אזרחי: 03-1928376`
  } else if (settings.preset === "erez") {
    return `בית הספר לקצינים\nבה"ד 1\nגדוד ארז\nטלפון מטכל"י: 03-9876443\nטלפון אזרחי: 03-1928376`
  } else if (settings.preset === "brosh") {
    return `בית הספר לקצינים\nגדוד ברוש\nפלוגה ${broshPluga}\nטלפון מטכל"י: 03-9876443\nטלפון אזרחי: 03-1928376\nמספר פקס: 03-1928376`
  }
  return `בית הספר לקצינים\nע״ש רא״ל לסקוב\nענף ההדרכה\nטלפון מטכ״לי: 03-9876443\nטלפון אזרחי: 03-1928376\nמספר פקס: 03-1928376`
}
