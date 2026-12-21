import type { OCDocument } from "./models"

/**
 * Google keeps the documents as they are, so classified ones only get there
 * when the person asks for it.
 */
export const isKeptInGoogle = ({ keepInGoogle, secretness }: OCDocument) =>
  keepInGoogle ?? (secretness === undefined || secretness === 'בלמ"ס')

/** Tells changes that a sync makes here from those that a person makes. */
export const syncState = { isApplying: false }

export const applySync = (change: () => void) => {
  syncState.isApplying = true
  try {
    change()
  } finally {
    syncState.isApplying = false
  }
}
