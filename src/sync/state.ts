import { useEffect } from "react"
import type { OCDocument } from "../models"

/** What the rest of the site shares with the sync, without loading Firebase. */

export const SYNC_KEY = "Google Sync"

/**
 * Google keeps the documents as they are, so classified ones only get there
 * when the person asks for it.
 */
export const isKeptInGoogle = ({ keepInGoogle, secretness }: OCDocument) =>
  keepInGoogle ?? (secretness === undefined || secretness === 'בלמ"ס')

/** Tells changes that a sync makes here from those that a person makes. */
let isApplying = false

export const isApplyingSync = () => isApplying

export const applySync = (change: () => void) => {
  isApplying = true
  try {
    change()
  } finally {
    isApplying = false
  }
}

const OPEN_LOCK = "open-document:"

/** Tells a sync, in this tab or in another one, not to replace a document. */
export const useOpenDocument = (name: string) =>
  useEffect(() => {
    if (!navigator.locks) {
      return
    }
    const controller = new AbortController()
    let close: (() => void) | undefined
    navigator.locks
      .request(
        OPEN_LOCK + name,
        { mode: "shared", signal: controller.signal },
        () => new Promise<void>((resolve) => (close = resolve)),
      )
      // It was closed before the browser answered.
      .catch(() => {})
    return () => {
      controller.abort()
      close?.()
    }
  }, [name])

/** The documents that are open in any of the browser's tabs. */
export const getOpenDocuments = async (): Promise<ReadonlySet<string>> => {
  const locks = await navigator.locks?.query()
  const open = (locks?.held ?? []).flatMap(({ name }) =>
    name?.startsWith(OPEN_LOCK) ? [name.slice(OPEN_LOCK.length)] : [],
  )
  // This tab may have just opened one.
  const match = /^\/documents\/([^/]+)$/.exec(window.location.pathname)
  return new Set(match ? [...open, decodeURIComponent(match[1])] : open)
}
