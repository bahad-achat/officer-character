import { doc, getDoc, runTransaction, setDoc } from "firebase/firestore"
import { firestore } from "./firebase"
import { getLocalStorage, setLocalStorage } from "./hooks"
import { OCDocument, OCDocuments } from "./models"
import type { Settings } from "./pages/SettingsPage"
import { applySync, isKeptInGoogle } from "./syncState"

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
  // When documents were deleted on purpose, so that other computers delete them
  // too. A document that is only missing is never deleted anywhere.
  deleted?: Record<string, string>
  // Documents that the person chose not to keep in Google.
  notSaved?: Record<string, boolean>
  // The old site saves everything over what there was, and without this.
  format?: number
}

const FORMAT = 2

/** The last change of a document, here and in Google, as of the last sync. */
type SyncedDates = [here: string, google: string]

interface LastSync {
  user?: string
  documents?: Record<string, SyncedDates | string>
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

const getDate = (document: OCDocument) => document.modificationDate ?? ""
const getTime = (document: OCDocument) => new Date(getDate(document)).getTime()

/** Whose documents were synced in this browser last. */
export const getSyncedUser = () => getLocalStorage<LastSync>(SYNC_KEY).user

const getSyncedDates = (user: string): Record<string, SyncedDates> => {
  const last = getLocalStorage<LastSync>(SYNC_KEY)
  return last.user === user
    ? Object.fromEntries(
        Object.entries(last.documents ?? {}).map(([name, dates]) => [
          name,
          typeof dates === "string" ? [dates, dates] : dates,
        ]),
      )
    : {}
}

const getLastSync = (user: string) =>
  Object.fromEntries(
    Object.entries(getSyncedDates(user)).map(([name, [, date]]) => [
      name,
      date,
    ]),
  )

const saveSyncedDates = (
  user: string,
  documents: Record<string, SyncedDates>,
) => {
  try {
    setLocalStorage(SYNC_KEY, { user, documents } satisfies LastSync)
  } catch (ignored) {
    // The storage is full. The next sync will keep more copies, and that's all.
  }
}

const rememberSync = (user: string, documents: OCDocuments) =>
  saveSyncedDates(
    user,
    Object.fromEntries(
      Object.entries(documents).map(([name, document]) => [
        name,
        [getDate(document), getDate(document)],
      ]),
    ),
  )

export const forgetSync = () => localStorage.removeItem(SYNC_KEY)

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

  // Those that the person chose not to keep there aren't sent by hand either.
  const data: GoogleData = {
    documents: Object.fromEntries(
      Object.entries(documents).filter(
        ([, { keepInGoogle }]) => keepInGoogle !== false,
      ),
    ),
  }
  for (const key of SETTINGS_TO_SYNC) {
    const value = settings[key]
    if (
      value !== undefined &&
      !(key === "logos" && !(value as string[]).every(isSharedLogo))
    ) {
      Object.assign(data, { [key]: value })
    }
  }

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

// ---- Syncing by itself

export interface SyncPlan {
  // What changes here: a document, or null when it's deleted.
  here: Record<string, OCDocument | null>
  google: OCDocuments
  deleted: Record<string, string>
  notSaved: Record<string, boolean>
  dates: Record<string, SyncedDates>
  copies: string[]
}

const MAX_DELETED = 200

/** Everything that a person wrote or chose in a document, in small pieces. */
const getTexts = (value: unknown): string[] => {
  if (typeof value === "string") {
    try {
      const content = JSON.parse(value)
      if (content && typeof content === "object") {
        return getTexts(content)
      }
    } catch (ignored) {}
    return value.trim() === "" ? [] : [value.trim()]
  }
  return value && typeof value === "object"
    ? Object.values(value).flatMap(getTexts)
    : value === undefined || value === null
      ? []
      : [String(value)]
}

/**
 * Whether a document is an earlier version of another one, that has everything
 * that is written in it, so nothing is lost without it.
 */
const isOlderPart = (older: OCDocument, newer: OCDocument) => {
  if (!(getTime(older) <= getTime(newer))) {
    return false
  }
  const { modificationDate: _, ...rest } = older
  const { modificationDate: __, ...newerRest } = newer
  // Between the pieces, so that two of them don't become one by accident.
  const all = getTexts(newerRest).join("\n")
  return getTexts(rest).every((text) => all.includes(text))
}

/**
 * Decides what a sync changes on both sides, by what changed on each of them
 * since the last one.
 *
 * @param open a document that is being edited, which isn't replaced meanwhile
 */
export const planSync = (
  local: OCDocuments,
  {
    documents: google = {},
    deleted = {},
    notSaved = {},
    format,
  }: Pick<GoogleData, "documents" | "deleted" | "notSaved" | "format">,
  synced: Record<string, SyncedDates>,
  open: string | undefined,
  now: string,
): SyncPlan => {
  const plan: SyncPlan = {
    here: {},
    google: { ...google },
    deleted: { ...deleted },
    notSaved: { ...notSaved },
    dates: {},
    copies: [],
  }
  // The old site doesn't know what changed in other places since it last loaded
  // the documents, so what it saves never replaces anything.
  const wasOverwritten = format === undefined
  const upload = (name: string, document: OCDocument) => {
    plan.google[name] = document
    delete plan.deleted[name]
    plan.dates[name] = [getDate(document), getDate(document)]
  }
  const download = (name: string, document: OCDocument) => {
    plan.here[name] = document
    plan.dates[name] = [getDate(document), getDate(document)]
  }

  for (const name of new Set([
    ...Object.keys(local),
    ...Object.keys(google),
    ...Object.keys(synced),
  ])) {
    const ours: OCDocument | undefined = local[name]
    const theirs: OCDocument | undefined = google[name]
    const last = synced[name]
    const keep = () => {
      if (last) {
        plan.dates[name] = last
      }
    }

    if (ours?.keepInGoogle === false) {
      delete plan.google[name]
      plan.notSaved[name] = true
      continue
    }
    if (ours?.keepInGoogle === true) {
      delete plan.notSaved[name]
    }
    if (plan.notSaved[name] || (ours && !isKeptInGoogle(ours))) {
      // What is in Google already stays there until the person says otherwise.
      keep()
      continue
    }

    const changedHere = !!ours && (!last || getDate(ours) !== last[0])
    const changedThere = !!theirs && (!last || getDate(theirs) !== last[1])
    if (ours && theirs) {
      const isOutdated =
        wasOverwritten ||
        (!!last && !!theirs && getTime(theirs) < new Date(last[1]).getTime())
      const both = changedThere && (changedHere || isOutdated)
      if (isSame(ours, theirs)) {
        plan.dates[name] = [getDate(ours), getDate(theirs)]
      } else if (both && isOlderPart(theirs, ours)) {
        upload(name, ours)
      } else if (both && isOlderPart(ours, theirs)) {
        if (name === open) {
          keep()
        } else {
          download(name, theirs)
        }
      } else if (both) {
        // An earlier sync, maybe on another computer, may have kept it already.
        const copies = { ...local, ...plan.google, ...plan.here }
        const isKept = (document: OCDocument) =>
          Object.entries(copies).some(
            ([other, copy]) =>
              other.startsWith(`${name} (מ-Google`) &&
              copy !== null &&
              isSame(copy, document),
          )
        if (isKept(ours) && name !== open) {
          download(name, theirs)
          continue
        }
        if (!isKept(theirs)) {
          let copy = `${name} (מ-Google)`
          for (let i = 2; copies[copy] !== undefined; i++) {
            copy = `${name} (מ-Google ${i})`
          }
          plan.here[copy] = theirs
          upload(copy, theirs)
          plan.copies.push(copy)
        }
        upload(name, ours)
      } else if (changedHere) {
        upload(name, ours)
      } else if (changedThere && name !== open) {
        download(name, theirs)
      } else {
        keep()
      }
    } else if (ours) {
      if (deleted[name] !== undefined && last && !changedHere) {
        if (name === open) {
          keep()
        } else {
          plan.here[name] = null
        }
      } else {
        upload(name, ours)
      }
    } else if (theirs) {
      if (last && !changedThere) {
        delete plan.google[name]
        plan.deleted[name] = now
      } else {
        download(name, theirs)
      }
    }
  }
  plan.deleted = Object.fromEntries(
    Object.entries(plan.deleted)
      .sort(([, a], [, b]) => (a < b ? 1 : -1))
      .slice(0, MAX_DELETED),
  )
  return plan
}

const getSize = (value: unknown) =>
  new TextEncoder().encode(JSON.stringify(value)).length

export interface SyncResult {
  copies: string[]
  downloaded: number
  // Documents that Google has no room for. They're only here.
  tooLarge: string[]
}

/** Brings what is new from Google, and saves there what is new here. */
export const syncWithGoogle = async (
  user: string,
  open?: string,
): Promise<SyncResult> => {
  const settings = getLocalStorage<Settings>("Settings")
  const sharedSettings = Object.fromEntries(
    SETTINGS_TO_SYNC.filter(
      (key) =>
        settings[key] !== undefined &&
        !(key === "logos" && !(settings.logos as string[]).every(isSharedLogo)),
    ).map((key) => [key, settings[key]]),
  )
  const { local, plan, tooLarge, google } = await withTimeout(
    // Two computers that save together don't write over each other.
    runTransaction(firestore, async (transaction) => {
      const google =
        ((await transaction.get(getReference(user))).data() as
          | GoogleData
          | undefined) ?? {}
      const local = getLocalStorage<OCDocuments>("Documents")
      const plan = planSync(
        local,
        google,
        getSyncedDates(user),
        open,
        new Date().toISOString(),
      )

      const tooLarge: string[] = []
      const getData = () => ({
        ...google,
        ...sharedSettings,
        documents: plan.google,
        deleted: plan.deleted,
        notSaved: plan.notSaved,
        format: FORMAT,
      })
      while (getSize(getData()) > MAX_BYTES) {
        const largest = Object.keys(plan.google)
          .filter((name) => plan.google[name] !== google.documents?.[name])
          .sort((a, b) => getSize(plan.google[b]) - getSize(plan.google[a]))[0]
        if (largest === undefined) {
          break
        }
        tooLarge.push(largest)
        const before = google.documents?.[largest]
        if (before) {
          plan.google[largest] = before
        } else {
          delete plan.google[largest]
        }
        delete plan.dates[largest]
      }

      const data = getData()
      const withoutOrder = (value: unknown): string =>
        JSON.stringify(value, (_, part) =>
          part && typeof part === "object" && !Array.isArray(part)
            ? Object.fromEntries(
                Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)),
              )
            : part,
        )
      if (
        withoutOrder(data) !==
        withoutOrder({
          ...google,
          documents: google.documents ?? {},
          deleted: google.deleted ?? {},
          notSaved: google.notSaved ?? {},
        })
      ) {
        transaction.set(getReference(user), data)
      }
      return { local, plan, tooLarge, google }
    }),
  )

  // The person may have gone on writing meanwhile, and that is newer.
  const current = getLocalStorage<OCDocuments>("Documents")
  const before = getSyncedDates(user)
  const updated = { ...current }
  let downloaded = 0
  for (const [name, document] of Object.entries(plan.here)) {
    if (current[name]?.modificationDate !== local[name]?.modificationDate) {
      if (before[name]) {
        plan.dates[name] = before[name]
      } else {
        delete plan.dates[name]
      }
      continue
    }
    if (document) {
      updated[name] = document
      downloaded++
    } else {
      delete updated[name]
    }
  }
  if (Object.keys(plan.here).length > 0) {
    try {
      applySync(() => setLocalStorage("Documents", updated))
    } catch (e) {
      throw new SyncError("אין מספיק מקום בדפדפן למסמכים מ-Google.")
    }
  }
  saveSyncedDates(user, plan.dates)

  // On a new computer the details come as well, and never replace others.
  const missing = SETTINGS_TO_SYNC.filter(
    (key) => settings[key] === undefined && google[key] !== undefined,
  )
  if (missing.length > 0) {
    applySync(() =>
      setLocalStorage("Settings", {
        ...getLocalStorage<Settings>("Settings"),
        ...Object.fromEntries(missing.map((key) => [key, google[key]])),
      }),
    )
  }
  return { copies: plan.copies, downloaded, tooLarge }
}
