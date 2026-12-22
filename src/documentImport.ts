import { isDocument, OCDocuments } from "./models"
import { mergeCopy } from "./safetyRestore"

/** What a backup file that was dropped on the list of documents brings. */

const parse = (value: unknown): unknown => {
  if (typeof value !== "string") {
    return value
  }
  try {
    return JSON.parse(value)
  } catch (ignored) {
    return undefined
  }
}

/** The documents of a backup of the whole storage, from the settings page. */
const getStoredDocuments = (content: unknown): OCDocuments | undefined => {
  if (!content || typeof content !== "object" || !("Documents" in content)) {
    return undefined
  }
  const documents = parse(content.Documents)
  return documents && typeof documents === "object"
    ? Object.fromEntries(
        Object.entries(documents).filter(([, document]) =>
          isDocument(document),
        ),
      )
    : {}
}

export interface ImportedBackup {
  documents: OCDocuments
  added: string[]
  // Whether the file holds everything that a browser had, and not one document.
  isWhole: boolean
}

/**
 * Adds a backup to the documents, without replacing any of them: a document
 * that is here already under the same name, and says something else, stays
 * next to the one from the file.
 *
 * @returns nothing when the file isn't a backup
 */
export const importBackup = (
  current: OCDocuments,
  name: string,
  content: unknown,
): ImportedBackup | undefined => {
  const stored = getStoredDocuments(content)
  if (!stored && !isDocument(content)) {
    return undefined
  }
  return {
    ...mergeCopy(current, stored ?? { [name]: content as OCDocuments[string] }),
    isWhole: !!stored,
  }
}
