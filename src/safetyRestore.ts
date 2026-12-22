import { getLocalStorage, setLocalStorage } from "./hooks"
import type { OCDocument, OCDocuments } from "./models"
import { getSafetyCopyData, StoredData } from "./safetyCopies"
import { toComparable } from "./sync/plan"
import { SYNC_KEY } from "./sync/state"

/** Brings documents back from a safety copy, without taking anything away. */

const COPY_NAME = "מעותק"
// The dates of an old sync would make what comes back look deleted, and the
// choice of the old site isn't part of the work.
const NOT_RESTORED = ["Documents", SYNC_KEY, "Site Version"]

const isDocuments = (value: unknown): value is OCDocuments =>
  !!value && typeof value === "object" && !Array.isArray(value)

const isSame = (a: OCDocument, b: OCDocument) =>
  toComparable({ ...a, modificationDate: "" }) ===
  toComparable({ ...b, modificationDate: "" })

/**
 * Adds the documents of a copy to those that are here. One that is missing
 * here comes back, and one that changed since comes back next to the one that
 * is here, under another name.
 */
export const mergeCopy = (current: OCDocuments, copy: OCDocuments) => {
  const documents = { ...current }
  const added: string[] = []
  for (const [name, document] of Object.entries(copy)) {
    if (!(name in documents)) {
      documents[name] = document
      added.push(name)
      continue
    }
    const wasBrought = Object.entries(documents).some(
      ([other, existing]) =>
        (other === name || other.startsWith(`${name} (${COPY_NAME}`)) &&
        isSame(existing, document),
    )
    if (wasBrought) {
      continue
    }
    let other = `${name} (${COPY_NAME})`
    for (let i = 2; other in documents; i++) {
      other = `${name} (${COPY_NAME} ${i})`
    }
    documents[other] = document
    added.push(other)
  }
  return { documents, added }
}

const isEntries = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value)

/**
 * What to save so that nothing of the copy is missing here: all of it when
 * there is nothing here, and only the missing fields of settings and the like.
 *
 * @returns nothing when what is here stays as it is
 */
export const mergeMissing = (here: unknown, copy: unknown): unknown => {
  if (copy === undefined || copy === null) {
    return undefined
  }
  if (here === undefined || here === null) {
    return copy
  }
  if (!isEntries(here) || !isEntries(copy)) {
    return undefined
  }
  return Object.keys(copy).some((key) => !(key in here))
    ? { ...copy, ...here }
    : undefined
}

const parse = (text: string | undefined): unknown => {
  try {
    return JSON.parse(text ?? "null")
  } catch (ignored) {
    return undefined
  }
}

export class RestoreError extends Error {}

/** @returns the names of the documents that came back */
export const restoreSafetyCopy = async (id: string) => {
  let data: StoredData | undefined
  try {
    data = await getSafetyCopyData(id)
  } catch (ignored) {}
  if (!data) {
    throw new RestoreError("העותק לא נמצא בדפדפן.")
  }

  let current: unknown
  try {
    current = getLocalStorage("Documents")
  } catch (ignored) {}
  const copy = parse(data.Documents)
  const { documents, added } = mergeCopy(
    isDocuments(current) ? current : {},
    isDocuments(copy) ? copy : {},
  )
  try {
    if (added.length > 0 || !isDocuments(current)) {
      setLocalStorage("Documents", documents)
    }
    // Whatever else is missing here, like the settings with the signature.
    for (const [key, text] of Object.entries(data)) {
      if (NOT_RESTORED.includes(key)) {
        continue
      }
      const here = localStorage.getItem(key)
      const value = mergeMissing(
        here === null ? undefined : parse(here),
        parse(text),
      )
      if (value !== undefined) {
        setLocalStorage(key, value)
      }
    }
  } catch (e) {
    throw new RestoreError(
      "אין בדפדפן מספיק מקום לכל המסמכים שבעותק. אפשר להוריד את העותק כקובץ.",
    )
  }
  return added
}
