import { doc, runTransaction } from "firebase/firestore"
import { firestore } from "../firebase"
import { getLocalStorage, setLocalStorage } from "../hooks"
import type { OCDocuments } from "../models"
import type { Settings } from "../pages/SettingsPage"
import { keepGoogleCopy } from "../safetyCopies"
import {
  fitPlan,
  GoogleData,
  planSettings,
  planSync,
  SharedSettings,
  SYNCED_SETTINGS,
  SyncedDates,
  SyncPlan,
  toComparable,
  toGoogleData,
} from "./plan"
import { applySync, getOpenDocuments, SYNC_KEY } from "./state"

/** Reads and writes the copy of the documents in the person's Google account. */

// Firestore's limit for everything that one person has, with some room for how
// it counts.
const MAX_BYTES = 1_000_000
const TIMEOUT_MS = 30_000

/** An error with a message for the person. */
export class SyncError extends Error {}

/** What this browser remembers from its last sync. */
interface LastSync {
  user?: string
  documents?: Record<string, SyncedDates>
  settings?: SharedSettings
}

const getLastSync = () => getLocalStorage<LastSync>(SYNC_KEY)

/** Whose documents were synced in this browser last. */
export const getSyncedUser = () => getLastSync().user

const saveLastSync = (last: LastSync) => {
  try {
    setLocalStorage(SYNC_KEY, last)
  } catch (ignored) {
    // The storage is full. The next sync will keep more copies, and that's all.
  }
}

// Without a connection Firebase waits for one forever.
const withTimeout = async <T>(promise: Promise<T>) => {
  if (!navigator.onLine) {
    throw new SyncError("אין חיבור לאינטרנט. המסמכים שמורים בדפדפן כרגיל.")
  }
  let timer: number | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(
      () => reject(new SyncError("אין תשובה מ-Google. ננסה שוב בעוד רגע.")),
      TIMEOUT_MS,
    )
  })
  try {
    return await Promise.race([promise, timeout])
  } finally {
    clearTimeout(timer)
  }
}

const pickShared = (settings: Settings): SharedSettings =>
  Object.fromEntries(
    SYNCED_SETTINGS.filter((key) => settings[key] !== undefined).map((key) => [
      key,
      settings[key],
    ]),
  )

/**
 * Changes the documents here by the plan. Those that the person changed or
 * opened meanwhile are newer than it, and wait for the next sync.
 *
 * @returns the dates to remember
 */
const applyPlan = async (
  { here, dates }: SyncPlan,
  local: OCDocuments,
  synced: Record<string, SyncedDates>,
) => {
  const open = await getOpenDocuments()
  // From here on nothing waits, so nothing can change in the middle.
  const current = getLocalStorage<OCDocuments>("Documents")
  const documents = { ...current }
  const newDates = { ...dates }
  let changed = false
  for (const [name, document] of Object.entries(here)) {
    const isNewer =
      current[name]?.modificationDate !== local[name]?.modificationDate
    if (isNewer || (open.has(name) && current[name])) {
      if (synced[name]) {
        newDates[name] = synced[name]
      } else {
        delete newDates[name]
      }
      continue
    }
    changed = true
    if (document) {
      documents[name] = document
    } else {
      delete documents[name]
    }
  }
  if (changed) {
    try {
      applySync(() => setLocalStorage("Documents", documents))
    } catch (e) {
      throw new SyncError("אין מספיק מקום בדפדפן למסמכים מ-Google.")
    }
  }
  return newDates
}

export type SyncResult = Pick<SyncPlan, "copies" | "tooLarge"> & {
  // Documents that aren't in Google, by a choice that may be from elsewhere.
  notSaved: string[]
}

/** Brings what is new from Google, and saves there what is new here. */
export const syncWithGoogle = async (user: string): Promise<SyncResult> => {
  const last = getLastSync()
  const isSameUser = last.user === user
  const synced = (isSameUser && last.documents) || {}
  const settings = pickShared(getLocalStorage<Settings>("Settings"))
  const open = await getOpenDocuments()
  const reference = doc(firestore, `/users/${user}`)

  const { local, plan, newSettings } = await withTimeout(
    // Two computers that save together don't write over each other.
    runTransaction(firestore, async (transaction) => {
      const google = ((await transaction.get(reference)).data() ??
        {}) as GoogleData
      const local = getLocalStorage<OCDocuments>("Documents")
      if (!local || typeof local !== "object" || Array.isArray(local)) {
        // Documents that can't be read here aren't a reason to delete any.
        throw new SyncError("המסמכים שבדפדפן לא נקראים, ולכן לא סונכרנו.")
      }
      if (google.format === undefined && google.documents) {
        // The first change that this site makes to what the old one saved.
        await keepGoogleCopy(user, google.documents)
      }
      const now = new Date().toISOString()
      const plan = fitPlan(
        planSync({ local, google, synced, open, now }),
        google,
        synced,
        MAX_BYTES,
      )
      const { here, there } = planSettings(
        settings,
        google,
        isSameUser ? last.settings : undefined,
      )
      const data = { ...google, ...there, ...toGoogleData(plan) }
      if (toComparable(data) !== toComparable(google)) {
        transaction.set(reference, data)
      }
      return { local, plan, newSettings: here }
    }),
  )

  const documents = await applyPlan(plan, local, synced)
  if (Object.keys(newSettings).length > 0) {
    applySync(() =>
      setLocalStorage("Settings", {
        ...getLocalStorage<Settings>("Settings"),
        ...newSettings,
      }),
    )
  }
  saveLastSync({ user, documents, settings: { ...settings, ...newSettings } })
  return {
    copies: plan.copies,
    tooLarge: plan.tooLarge,
    notSaved: Object.keys(plan.notSaved),
  }
}
