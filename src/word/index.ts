import { showFailureMessage } from "../ui-utilities"

// The Word libraries are large, so they're only loaded when they're needed.
export const loadWordExport = () => import("./export")
export const loadWordImport = () => import("./import")

export const WORD_EXTENSION = ".docx"
export const WORD_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

export const isWordFile = (file: File) =>
  file.type === WORD_MIME_TYPE ||
  file.name.toLowerCase().endsWith(WORD_EXTENSION)

export const showWordImportFailure = (e: unknown) => {
  console.error("Failed to import a Word file", e)
  if (e instanceof DOMException && e.name === "QuotaExceededError") {
    // The file is fine, and the user was already told that the storage is full.
    return
  }
  showFailureMessage(
    "לא ניתן לקרוא את הקובץ. יש לוודא שזהו קובץ Word תקין מסוג docx (קובצי doc ישנים יש לשמור מחדש כ-docx).",
  )
}

export const showSkippedImages = (count: number) => {
  if (count > 0) {
    showFailureMessage(
      `הטקסט יובא, אבל ${count} תמונות בפורמט לא נתמך לא יובאו.`,
    )
  }
}
