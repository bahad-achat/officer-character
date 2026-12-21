import { doc, getDoc, setDoc } from "firebase/firestore"
import { firestore } from "./firebase"
import { getLocalStorage, setLocalStorage } from "./hooks"
import { OCDocument, OCDocuments } from "./models"
import type { Settings } from "./pages/SettingsPage"

/**
 * Keeps a copy of the documents in the person's Google account. Work is never
 * thrown away: whatever changed in two places is kept twice.
 */

const SETTINGS_TO_SYNC: (keyof Settings)[] = [
  "rank",
  "jobTitle",
  "slogan",
  "senderDetails",
  "fullName",
  "logos",
  "sex",
  "signatureWidth",
  "useDavidCLM",
  "compact",
  "lineDistance",
  "preset",
  "pluga",
  "greeting",
  "authorBorder",
]

// Firestore's limit for everything that one person has, with some room for how
// it counts.
const MAX_BYTES = 1_000_000
const TIMEOUT_MS = 30_000
const SYNC_KEY = "Google Sync"

/** An error with a message for the person. */
export class SyncError extends Error {}

interface GoogleData extends Partial<Settings> {
  documents?: OCDocuments
}

/** When every document was changed last, as of the last sync. */
interface LastSync {
  user?: string
  documents?: Record<string, string>
}

const isSame = (a: OCDocument, b: OCDocument) => {
  const sorted = (value: any): any =>
    Array.isArray(value)
      ? value.map(sorted)
      : value && typeof value === "object"
        ? Object.fromEntries(
            Object.keys(value)
              .sort()
              .map((key) => [key, sorted(value[key])]),
          )
        : value
  const content = ({ modificationDate, ...rest }: OCDocument) =>
    JSON.stringify(sorted(rest))
  return content(a) === content(b)
}

const getLastSync = (user: string) => {
  const last = getLocalStorage<LastSync>(SYNC_KEY)
  return (last.user === user && last.documents) || {}
}

const rememberSync = (user: string, documents: OCDocuments) => {
  try {
    setLocalStorage(SYNC_KEY, {
      user,
      documents: Object.fromEntries(
        Object.entries(documents).map(([name, { modificationDate }]) => [
          name,
          modificationDate ?? "",
        ]),
      ),
    } satisfies LastSync)
  } catch (ignored) {
    // The storage is full. The next sync will keep more copies, and that's all.
  }
}

// Without a connection Firebase waits for one forever.
const withTimeout = <T>(promise: Promise<T>) =>
  Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      const offline = "אין חיבור לאינטרנט. המסמכים שמורים בדפדפן כרגיל."
      if (!navigator.onLine) {
        reject(new SyncError(offline))
      }
      setTimeout(
        () => reject(new SyncError("אין תשובה מגוגל, אנא נסו שנית.")),
        TIMEOUT_MS,
      )
    }),
  ])

const getReference = (user: string) => doc(firestore, `/users/${user}`)

const read = async (user: string) =>
  (await withTimeout(getDoc(getReference(user)))).data() as
    | GoogleData
    | undefined

export interface MergeResult {
  documents: OCDocuments
  added: string[]
  updated: string[]
  // Documents that changed in both places, by the names of their copies.
  copies: string[]
}

export const mergeDocuments = (
  local: OCDocuments,
  google: OCDocuments,
  lastSync: Record<string, string>,
): MergeResult => {
  const result: MergeResult = {
    documents: { ...local },
    added: [],
    updated: [],
    copies: [],
  }
  for (const [name, theirs] of Object.entries(google)) {
    const ours = local[name]
    if (!ours) {
      result.documents[name] = theirs
      result.added.push(name)
    } else if (isSame(ours, theirs)) {
      continue
    } else if (lastSync[name] === (ours.modificationDate ?? "")) {
      // Only Google's changed since.
      result.documents[name] = theirs
      result.updated.push(name)
    } else if (lastSync[name] !== (theirs.modificationDate ?? "")) {
      let copy = `${name} (מ-Google)`
      for (
        let i = 2;
        result.documents[copy] && !isSame(result.documents[copy], theirs);
        i++
      ) {
        copy = `${name} (מ-Google ${i})`
      }
      if (!result.documents[copy]) {
        result.documents[copy] = theirs
        result.copies.push(copy)
      }
    }
  }
  return result
}

/** What is only in Google, or newer there, and saving would delete. */
export const findUnseen = (
  local: OCDocuments,
  google: OCDocuments,
  lastSync: Record<string, string>,
) =>
  Object.entries(google)
    .filter(
      ([name, theirs]) =>
        lastSync[name] !== (theirs.modificationDate ?? "") &&
        !(local[name] && isSame(local[name], theirs)),
    )
    .map(([name]) => name)

/** Only the site's own logos exist in every browser. */
const isSharedLogo = (logo: string) =>
  logo.startsWith("/") || logo.startsWith("http")

export const downloadFromGoogle = async (user: string, settings: Settings) => {
  const data = await read(user)
  if (!data) {
    throw new SyncError("עוד לא נשמרו מסמכים בחשבון הזה.")
  }
  const google = data.documents ?? {}
  const result = mergeDocuments(
    getLocalStorage<OCDocuments>("Documents"),
    google,
    getLastSync(user),
  )
  try {
    setLocalStorage("Documents", result.documents)
  } catch (e) {
    throw new SyncError(
      "אין מספיק מקום בדפדפן למסמכים מגוגל. שום דבר לא השתנה.",
    )
  }
  rememberSync(user, google)

  const newSettings: any = { ...settings }
  for (const key of SETTINGS_TO_SYNC) {
    const value = data[key]
    if (
      value !== undefined &&
      !(key === "logos" && !(value as string[]).every(isSharedLogo))
    ) {
      newSettings[key] = value
    }
  }
  return { ...result, settings: newSettings as Settings }
}

/**
 * @param resolveUnseen asked when Google has documents that saving would
 * delete. Whether to bring them here first, or undefined to do nothing.
 * @returns whether it was saved
 */
export const saveToGoogle = async (
  user: string,
  settings: Settings,
  resolveUnseen: (names: string[]) => Promise<boolean | undefined>,
) => {
  const google = (await read(user))?.documents ?? {}
  let documents = getLocalStorage<OCDocuments>("Documents")
  const unseen = findUnseen(documents, google, getLastSync(user))
  if (unseen.length > 0) {
    const bring = await resolveUnseen(unseen)
    if (bring === undefined) {
      return false
    }
    if (bring) {
      // Only what wasn't seen: the rest was deleted here on purpose.
      documents = mergeDocuments(
        getLocalStorage<OCDocuments>("Documents"),
        Object.fromEntries(unseen.map((name) => [name, google[name]])),
        getLastSync(user),
      ).documents
      try {
        setLocalStorage("Documents", documents)
      } catch (e) {
        throw new SyncError(
          "אין מספיק מקום בדפדפן למסמכים מגוגל. שום דבר לא השתנה.",
        )
      }
    }
  }

  const data: any = { documents }
  for (const key of SETTINGS_TO_SYNC) {
    const value = settings[key]
    if (
      value !== undefined &&
      !(key === "logos" && !(value as string[]).every(isSharedLogo))
    ) {
      data[key] = value
    }
  }

  const getSize = (value: any) =>
    new TextEncoder().encode(JSON.stringify(value)).length
  const size = getSize(data)
  if (size > MAX_BYTES) {
    const [largest] = Object.entries(documents).sort(
      ([, a], [, b]) => getSize(b) - getSize(a),
    )[0]
    throw new SyncError(
      `המסמכים שוקלים ${(size / 1_000_000).toFixed(1)}MB, ובגוגל יש מקום ל-1MB. הכי הרבה תופס "${largest}", כנראה בגלל תמונות. שום דבר לא נמחק, ואפשר לשמור את המסמכים עם "הורדת גיבוי".`,
    )
  }
  await withTimeout(setDoc(getReference(user), data))
  rememberSync(user, documents)
  return true
}
