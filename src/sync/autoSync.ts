import { useSyncExternalStore } from "react"
import { getLocalStorage, setLocalStorage } from "../hooks"
import type { OCDocuments } from "../models"
import { showFailureMessage, showSuccessMessage } from "../ui-utilities"
import type { SyncResult } from "./google"
import { isApplyingSync } from "./state"

/**
 * Keeps the documents of a person who signed in with Google synced by itself.
 * Firebase is large, so it's only loaded for those who did.
 */

const OFF_KEY = "Google Sync Off"
const DELAY_MS = Number(import.meta.env.VITE_SYNC_DELAY ?? 15_000)
// Someone who writes without stopping is saved as well.
const MAX_WAIT_MS = DELAY_MS * 4

export interface SyncStatus {
  user?: string
  // Whether it happens by itself. By hand it's always possible.
  isOn: boolean
  // Asking whether to add the documents of another person to this account.
  state: "idle" | "waiting" | "syncing" | "synced" | "failed" | "asking"
  time?: number
  message?: string
  // Documents that the person chose, here or elsewhere, not to keep in Google.
  notSaved: string[]
}

export const isAutoSyncOn = () => !getLocalStorage<boolean>(OFF_KEY, false)

let status: SyncStatus = { isOn: isAutoSyncOn(), state: "idle", notSaved: [] }
const listeners = new Set<() => void>()
const setStatus = (changes: Partial<SyncStatus>) => {
  status = { ...status, ...changes }
  listeners.forEach((listener) => listener())
}

export const useSyncStatus = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => status,
  )

let timer: number | undefined
let waitingSince: number | undefined
let isRunning = false
let hasOtherDocuments = false

const cancelScheduled = () => {
  clearTimeout(timer)
  waitingSince = undefined
}

const schedule = (delay = DELAY_MS) => {
  if (!status.user || !status.isOn || status.state === "asking") {
    return
  }
  waitingSince ??= Date.now()
  clearTimeout(timer)
  timer = window.setTimeout(
    syncNow,
    Math.max(0, Math.min(delay, waitingSince + MAX_WAIT_MS - Date.now())),
  )
}

/** Only one tab of the browser syncs at a time. */
const withLock = <T>(run: () => Promise<T>): Promise<T> =>
  navigator.locks ? navigator.locks.request("google-sync", run) : run()

let shownTooLarge = ""
const showResult = ({ copies, tooLarge }: SyncResult) => {
  if (copies.length > 0) {
    showSuccessMessage(
      `היו שתי גרסאות שונות, כאן וב-Google, ושתיהן נשמרו: ${copies.join(", ")}`,
    )
  }
  if (tooLarge.length > 0 && tooLarge.join() !== shownTooLarge) {
    showFailureMessage(
      `אין ב-Google מספיק מקום בשביל ${tooLarge.map((name) => `"${name}"`).join(", ")}, כנראה בגלל תמונות. ${tooLarge.length === 1 ? "המסמך שמור" : "המסמכים שמורים"} רק בדפדפן הזה.`,
    )
  }
  shownTooLarge = tooLarge.join()
}

export const syncNow = async () => {
  const { user } = status
  if (!user || isRunning) {
    return
  }
  if (hasOtherDocuments) {
    setStatus({ state: "asking" })
    return
  }
  if (!navigator.onLine) {
    setStatus({ state: "waiting" })
    return
  }
  cancelScheduled()
  isRunning = true
  setStatus({ state: "syncing" })
  const { SyncError, syncWithGoogle } = await import("./google")
  let result: Partial<SyncStatus>
  try {
    const synced = await withLock(() => syncWithGoogle(user))
    showResult(synced)
    result = {
      state: "synced",
      time: Date.now(),
      message: undefined,
      notSaved: synced.notSaved,
    }
  } catch (e) {
    console.error("Failed to sync with Google", e)
    result = {
      state: "failed",
      message:
        e instanceof SyncError ? e.message : "הסנכרון עם Google לא הצליח.",
    }
  }
  isRunning = false
  if (status.user !== user) {
    // Someone else signed in meanwhile, and their documents wait.
    schedule(0)
    return
  }
  setStatus(result)
  if (result.state === "failed") {
    schedule(DELAY_MS * 4)
  } else if (waitingSince !== undefined) {
    schedule()
  }
}

export const setAutoSync = (isOn: boolean) => {
  setLocalStorage(OFF_KEY, !isOn)
  if (isOn) {
    setStatus({ isOn, state: "waiting" })
    syncNow()
  } else {
    cancelScheduled()
    setStatus({ isOn, state: "idle", message: undefined })
  }
}

/** Another person's documents are in this browser, so nothing is mixed yet. */
export const acceptOtherDocuments = () => {
  hasOtherDocuments = false
  setStatus({ state: "waiting" })
  syncNow()
}

const onUser = async (user: string | undefined) => {
  if (user === status.user) {
    return
  }
  cancelScheduled()
  setStatus({
    user,
    state: "idle",
    time: undefined,
    message: undefined,
    notSaved: [],
  })
  if (!user) {
    return
  }
  const { getSyncedUser } = await import("./google")
  const last = getSyncedUser()
  hasOtherDocuments =
    last !== undefined &&
    last !== user &&
    Object.keys(getLocalStorage<OCDocuments>("Documents")).length > 0
  if (!status.isOn) {
    return
  }
  if (last === undefined && !isSigningIn) {
    // Signed in when saving was only by hand, so it doesn't come as a surprise.
    setStatus({ state: "waiting" })
    showSuccessMessage(
      "מעכשיו המסמכים שלכם נשמרים ב-Google מעצמם, ומגיעים לכל מכשיר שמחובר לחשבון. אפשר לכבות את זה בהגדרות.",
    )
    schedule(DELAY_MS * 2)
    return
  }
  syncNow()
}

let isSigningIn = false
/** Someone who signs in now reads next to the button what it does. */
export const setSigningIn = () => {
  isSigningIn = true
}

/** Brings what is new, unless it was just done. */
export const syncIfOld = () => {
  if (Date.now() - (status.time ?? 0) > DELAY_MS) {
    schedule(0)
  }
}

let isStarted = false
/** Starts watching for changes, once it's known that Google is used. */
export const startAutoSync = async () => {
  if (isStarted) {
    return
  }
  isStarted = true
  window.addEventListener("storage", (e) => {
    if ((e.key === "Documents" || e.key === "Settings") && !isApplyingSync()) {
      schedule()
    }
  })
  window.addEventListener("online", () => schedule(0))
  window.document.addEventListener("visibilitychange", () => {
    // Saves before leaving, and brings what is new when coming back.
    if (
      window.document.visibilityState === "hidden"
        ? waitingSince !== undefined
        : Date.now() - (status.time ?? 0) > DELAY_MS * 2
    ) {
      schedule(0)
    }
  })
  const [{ onAuthStateChanged }, { auth }] = await Promise.all([
    import("firebase/auth"),
    import("../firebase"),
  ])
  onAuthStateChanged(auth, (user) => onUser(user?.uid))
}

/** Loads Firebase only for a person who signed in here before. */
export const startAutoSyncIfUsed = async () => {
  try {
    const wasUsed =
      localStorage.getItem("Google Sync") !== null ||
      (await indexedDB.databases?.())?.some(
        ({ name }) => name === "firebaseLocalStorageDb",
      )
    if (wasUsed) {
      await startAutoSync()
    }
  } catch (e) {
    console.error("Failed to start syncing", e)
  }
}
