import { useSyncExternalStore } from "react"
import { getLocalStorage, setLocalStorage } from "./hooks"
import type { OCDocuments } from "./models"
import { syncState } from "./syncState"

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
  state: "off" | "waiting" | "syncing" | "synced" | "failed" | "asking"
  time?: number
  message?: string
}

let status: SyncStatus = { state: "off" }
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

export const isAutoSyncOn = () =>
  !getLocalStorage<boolean>(OFF_KEY, false as any)

let timer: number | undefined
let waitingSince: number | undefined
let running = false
let shownTooLarge = ""

const schedule = (delay = DELAY_MS) => {
  if (!status.user || !isAutoSyncOn() || status.state === "asking") {
    return
  }
  waitingSince ??= Date.now()
  clearTimeout(timer)
  timer = window.setTimeout(
    syncNow,
    Math.max(0, Math.min(delay, waitingSince + MAX_WAIT_MS - Date.now())),
  )
}

const getOpenDocument = () => {
  const match = /^\/documents\/([^/]+)$/.exec(window.location.pathname)
  return match ? decodeURIComponent(match[1]) : undefined
}

/** Only one tab of the browser syncs at a time. */
const withLock = (run: () => Promise<void>): Promise<unknown> =>
  navigator.locks ? navigator.locks.request("google-sync", run) : run()

export const syncNow = async () => {
  const { user } = status
  clearTimeout(timer)
  if (!user || running) {
    return
  }
  if (!navigator.onLine) {
    setStatus({ state: "waiting" })
    return
  }
  running = true
  waitingSince = undefined
  setStatus({ state: "syncing" })
  try {
    await withLock(async () => {
      const { syncWithGoogle } = await import("./googleSync")
      {
        const { copies, tooLarge } = await syncWithGoogle(
          user,
          getOpenDocument(),
        )
        const { showFailureMessage, showSuccessMessage } = await import(
          "./ui-utilities"
        )
        if (copies.length > 0) {
          showSuccessMessage(
            `נערך גם כאן וגם במכשיר אחר, ושתי הגרסאות נשמרו: ${copies.join(", ")}`,
          )
        }
        if (tooLarge.length > 0 && tooLarge.join() !== shownTooLarge) {
          showFailureMessage(
            `אין ב-Google מספיק מקום בשביל ${tooLarge.map((name) => `"${name}"`).join(", ")}, כנראה בגלל תמונות. ${tooLarge.length === 1 ? "המסמך שמור" : "המסמכים שמורים"} רק בדפדפן הזה.`,
          )
        }
        shownTooLarge = tooLarge.join()
      }
    })
    setStatus({ state: "synced", time: Date.now(), message: undefined })
  } catch (e) {
    console.error("Failed to sync with Google", e)
    const { SyncError } = await import("./googleSync")
    setStatus({
      state: "failed",
      message:
        e instanceof SyncError ? e.message : "הסנכרון עם Google לא הצליח.",
    })
  } finally {
    running = false
    if (status.state === "failed" || waitingSince !== undefined) {
      schedule(status.state === "failed" ? DELAY_MS * 4 : DELAY_MS)
    }
  }
}

export const setAutoSync = (on: boolean) => {
  setLocalStorage(OFF_KEY, !on)
  if (on) {
    setStatus({ state: "waiting" })
    syncNow()
  } else {
    clearTimeout(timer)
    waitingSince = undefined
    setStatus({ state: "off" })
  }
}

/** Another person's documents are in this browser, so nothing is mixed yet. */
export const acceptOtherDocuments = () => {
  setStatus({ state: "waiting" })
  syncNow()
}

const onUser = async (user: string | undefined) => {
  if (user === status.user) {
    return
  }
  if (!user) {
    clearTimeout(timer)
    setStatus({ user: undefined, state: "off", time: undefined })
    return
  }
  const { getSyncedUser } = await import("./googleSync")
  const last = getSyncedUser()
  const hasDocuments =
    Object.keys(getLocalStorage<OCDocuments>("Documents")).length > 0
  setStatus({
    user,
    state: !isAutoSyncOn()
      ? "off"
      : last !== undefined && last !== user && hasDocuments
        ? "asking"
        : "waiting",
  })
  if (status.state !== "waiting") {
    return
  }
  if (last === undefined && !isSigningIn) {
    // Signed in when saving was only by hand, so it doesn't come as a surprise.
    const { showSuccessMessage } = await import("./ui-utilities")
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
    if (
      (e.key === "Documents" || e.key === "Settings") &&
      !syncState.isApplying
    ) {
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
    import("./firebase"),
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
