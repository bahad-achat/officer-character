import { isSavedByMistake, OCDocument, OCDocuments } from "../models"
import type { Settings } from "../pages/SettingsPage"
import { isKeptInGoogle } from "./state"

/**
 * Decides what a sync changes, here and in Google. Work is never thrown away:
 * whatever changed in two places is kept twice, and a document that is only
 * missing is never deleted anywhere.
 */

export const SYNCED_SETTINGS = [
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
] as const satisfies (keyof Settings)[]

export type SharedSettings = Partial<
  Record<(typeof SYNCED_SETTINGS)[number], unknown>
>

/** Everything that a person has in Google. */
export interface GoogleData extends SharedSettings {
  documents?: OCDocuments
  // When documents were deleted on purpose, so that other computers delete them
  // too.
  deleted?: Record<string, string>
  // When the person chose not to keep documents in Google.
  notSaved?: Record<string, string>
  // The old site saves everything over what there was, and without this.
  format?: number
}

export const FORMAT = 2

/** The last change of a document, here and in Google, as of the last sync. */
export type SyncedDates = [here: string, google: string]

export interface SyncPlan {
  // What changes here: a document, or null when it's deleted.
  here: Record<string, OCDocument | null>
  google: OCDocuments
  deleted: Record<string, string>
  notSaved: Record<string, string>
  dates: Record<string, SyncedDates>
  // The second versions of documents that changed in both places.
  copies: string[]
  // Documents that Google has no room for. They're only here.
  tooLarge: string[]
}

const MAX_DELETED = 200

// How the second version of a document is called, now and in the first days.
const COPY_NAME = "גרסה נוספת"
const COPY_NAMES = [COPY_NAME, "מ-Google"]

const getDate = (document: OCDocument) => document.modificationDate ?? ""
const getTime = (document: OCDocument) => new Date(getDate(document)).getTime()

/** The value with the keys of its objects in order, to compare it as text. */
export const toComparable = (value: unknown): string =>
  JSON.stringify(value, (_, part) =>
    part && typeof part === "object" && !Array.isArray(part)
      ? Object.fromEntries(
          Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)),
        )
      : part,
  )

/** Whether two documents say the same, whenever they were changed. */
const isSame = (a: OCDocument, b: OCDocument) =>
  toComparable({ ...a, modificationDate: "" }) ===
  toComparable({ ...b, modificationDate: "" })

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

interface PlanInput {
  local: OCDocuments
  google: GoogleData
  synced: Record<string, SyncedDates>
  // Documents that are being edited, which aren't replaced meanwhile.
  open: ReadonlySet<string>
  now: string
}

export const planSync = ({
  local,
  google: { documents: google = {}, deleted = {}, notSaved = {}, format },
  synced,
  open,
  now,
}: PlanInput): SyncPlan => {
  const plan: SyncPlan = {
    here: {},
    google: { ...google },
    deleted: { ...deleted },
    notSaved: { ...notSaved },
    dates: {},
    copies: [],
    tooLarge: [],
  }
  // The old site doesn't know what changed in other places since it last loaded
  // the documents, so what it saves never replaces anything.
  const wasOverwritten = format === undefined

  const upload = (name: string, document: OCDocument) => {
    plan.google[name] = document
    delete plan.deleted[name]
    delete plan.notSaved[name]
    plan.dates[name] = [getDate(document), getDate(document)]
  }
  const download = (name: string, document: OCDocument) => {
    plan.here[name] = document
    plan.dates[name] = [getDate(document), getDate(document)]
  }

  /** Both sides changed: keeps the one from here, and a copy of the other. */
  const keepBoth = (name: string, ours: OCDocument, theirs: OCDocument) => {
    // An earlier sync, maybe on another computer, may have kept it already.
    const all = { ...local, ...plan.google, ...plan.here }
    const isKept = (document: OCDocument) =>
      Object.entries(all).some(
        ([other, copy]) =>
          COPY_NAMES.some((kind) => other.startsWith(`${name} (${kind}`)) &&
          copy !== null &&
          isSame(copy, document),
      )
    if (isKept(ours) && !open.has(name)) {
      download(name, theirs)
      return
    }
    if (!isKept(theirs)) {
      let copy = `${name} (${COPY_NAME})`
      for (let i = 2; all[copy] !== undefined; i++) {
        copy = `${name} (${COPY_NAME} ${i})`
      }
      plan.here[copy] = theirs
      upload(copy, theirs)
      plan.copies.push(copy)
    }
    upload(name, ours)
  }

  const planDocument = (name: string) => {
    const ours: OCDocument | undefined = local[name]
    const theirs: OCDocument | undefined = google[name]
    const last: SyncedDates | undefined = synced[name]
    const keep = () => {
      if (last) {
        plan.dates[name] = last
      }
    }

    // A file that was added as a document by mistake stays where it is, and
    // isn't brought to other places.
    if (
      (ours && isSavedByMistake(ours)) ||
      (theirs && isSavedByMistake(theirs))
    ) {
      keep()
      return
    }

    if (ours?.keepInGoogle === false) {
      // Another document may have got the same name in another place since.
      const isOurs =
        !theirs || !!last || isSame(theirs, ours) || isOlderPart(theirs, ours)
      if (isOurs) {
        delete plan.google[name]
        plan.notSaved[name] ??= now
      }
      return
    }
    // One that was created here after that choice is a different document.
    const isChoiceForOurs =
      ours?.keepInGoogle === undefined &&
      name in notSaved &&
      (!!last || !(ours && getDate(ours) > notSaved[name]))
    if (ours && (isChoiceForOurs || !isKeptInGoogle(ours))) {
      // What is in Google already stays there until the person says otherwise.
      keep()
      return
    }

    const changedHere = !!ours && (!last || getDate(ours) !== last[0])
    const changedThere = !!theirs && (!last || getDate(theirs) !== last[1])
    if (ours && theirs) {
      const isOutdated =
        wasOverwritten ||
        (!!last && getTime(theirs) < new Date(last[1]).getTime())
      const both = changedThere && (changedHere || isOutdated)
      if (isSame(ours, theirs)) {
        plan.dates[name] = [getDate(ours), getDate(theirs)]
      } else if (both && isOlderPart(theirs, ours)) {
        upload(name, ours)
      } else if (both && !isOlderPart(ours, theirs)) {
        keepBoth(name, ours, theirs)
      } else if (changedThere) {
        if (open.has(name)) {
          keep()
        } else {
          download(name, theirs)
        }
      } else if (changedHere) {
        upload(name, ours)
      } else {
        keep()
      }
    } else if (ours) {
      const wasDeleted = name in deleted && !!last && !changedHere
      if (!wasDeleted) {
        upload(name, ours)
      } else if (open.has(name)) {
        keep()
      } else {
        plan.here[name] = null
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

  new Set([
    ...Object.keys(local),
    ...Object.keys(google),
    ...Object.keys(synced),
  ]).forEach(planDocument)

  plan.deleted = Object.fromEntries(
    Object.entries(plan.deleted)
      .sort(([, a], [, b]) => (a < b ? 1 : -1))
      .slice(0, MAX_DELETED),
  )
  return plan
}

const getSize = (value: unknown) =>
  new TextEncoder().encode(JSON.stringify(value)).length

/**
 * Leaves out the largest documents that this sync adds or changes, until the
 * rest fits. What Google had of them stays as it was.
 */
export const fitPlan = (
  plan: SyncPlan,
  google: GoogleData,
  synced: Record<string, SyncedDates>,
  maxBytes: number,
): SyncPlan => {
  const result: SyncPlan = {
    ...plan,
    google: { ...plan.google },
    dates: { ...plan.dates },
    tooLarge: [],
  }
  while (getSize({ ...google, ...toGoogleData(result) }) > maxBytes) {
    const [largest] = Object.keys(result.google)
      .filter((name) => result.google[name] !== google.documents?.[name])
      .sort((a, b) => getSize(result.google[b]) - getSize(result.google[a]))
    if (largest === undefined) {
      break
    }
    result.tooLarge.push(largest)
    const before = google.documents?.[largest]
    if (before) {
      result.google[largest] = before
    } else {
      delete result.google[largest]
    }
    // It's still changed only here since the last sync that it was in.
    if (synced[largest]) {
      result.dates[largest] = synced[largest]
    } else {
      delete result.dates[largest]
    }
  }
  return result
}

export const toGoogleData = ({
  google,
  deleted,
  notSaved,
}: SyncPlan): GoogleData => ({
  documents: google,
  deleted,
  notSaved,
  format: FORMAT,
})

/** Only the site's own logos exist in every browser. */
const isShared = (key: keyof SharedSettings, value: unknown) =>
  value !== undefined &&
  (key !== "logos" ||
    (value as string[]).every(
      (logo) => logo.startsWith("/") || logo.startsWith("http"),
    ))

/**
 * Settings that changed on one side are copied to the other. The first time,
 * those that are here stay, and only missing ones are brought.
 */
export const planSettings = (
  local: SharedSettings,
  google: SharedSettings,
  last: SharedSettings | undefined,
) => {
  const here: SharedSettings = {}
  const there: SharedSettings = {}
  for (const key of SYNCED_SETTINGS) {
    const isChanged = (value: unknown) =>
      !last || toComparable(value) !== toComparable(last[key])
    if (local[key] !== undefined && isChanged(local[key])) {
      if (isShared(key, local[key])) {
        there[key] = local[key]
      }
    } else if (google[key] !== undefined && isChanged(google[key])) {
      here[key] = google[key]
    }
  }
  return { here, there }
}
