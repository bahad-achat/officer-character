/**
 * Copies of everything that is saved in the browser, kept apart from it: as it
 * was when the renewed site first opened here, and once on each of the last
 * days that it changed. Whatever happens to the saved documents, they can be
 * brought back. A copy is never changed after it was made.
 */

const DATABASE = "safety-copies"
const COPIES = "copies"
const DATA = "data"
export const FIRST_COPY = "first"
const DAY_PREFIX = "day:"
const GOOGLE_PREFIX = "google:"
export const MAX_DAYS = 7
// The copies from the renewal aren't needed forever, and hold deleted documents.
const RENEWAL_COPY_MS = 90 * 24 * 60 * 60 * 1000

/** The storage of the browser as it is: every key with its text. */
export type StoredData = Record<string, string>

export interface SafetyCopy {
  id: string
  kind: "first" | "day" | "google"
  time: number
  // How many documents it has.
  count: number
  // The first one is only a mark when there was nothing to keep.
  isEmpty?: boolean
}

export const captureStorage = (): StoredData => {
  const data: StoredData = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)!
    data[key] = localStorage.getItem(key) ?? ""
  }
  return data
}

const countDocuments = (text: string | undefined) => {
  try {
    const documents = JSON.parse(text ?? "{}")
    return documents && typeof documents === "object"
      ? Object.keys(documents).length
      : 0
  } catch (ignored) {
    // Whatever is there is kept as it is.
    return text ? 1 : 0
  }
}

const toDay = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-")

/** What a person made, and not what the site remembers about the browser. */
const WORK_KEYS = ["Documents", "Settings", "Custom Formats"]

interface CopyChoice {
  add: SafetyCopy[]
  remove: string[]
  // Copies that are emptied, and stay as a mark that they were made.
  empty: SafetyCopy[]
}

/**
 * Decides which copies to make of the storage as it is now, and which old ones
 * to let go.
 *
 * @param latest the storage in the newest daily copy
 */
export const chooseCopies = (
  copies: SafetyCopy[],
  latest: StoredData | undefined,
  data: StoredData,
  now: Date,
): CopyChoice => {
  const choice: CopyChoice = { add: [], remove: [], empty: [] }
  const time = now.getTime()
  const count = countDocuments(data.Documents)
  const hasWork = WORK_KEYS.some((key) => key in data)

  if (!copies.some(({ id }) => id === FIRST_COPY)) {
    choice.add.push({
      id: FIRST_COPY,
      kind: "first",
      time,
      count,
      ...(hasWork ? {} : { isEmpty: true }),
    })
  }
  for (const copy of copies) {
    if (copy.isEmpty || time - copy.time <= RENEWAL_COPY_MS) {
      continue
    }
    if (copy.kind === "first") {
      // Without the mark, the first copy would be made again.
      choice.empty.push({ ...copy, isEmpty: true })
    } else if (copy.kind === "google") {
      choice.remove.push(copy.id)
    }
  }

  const days = copies
    .filter(({ kind }) => kind === "day")
    .sort((a, b) => b.time - a.time)
  const day = DAY_PREFIX + toDay(now)
  const isSame = !!latest && WORK_KEYS.every((key) => latest[key] === data[key])
  if (count > 0 && !days.some(({ id }) => id === day) && !isSame) {
    choice.add.push({ id: day, kind: "day", time, count })
    choice.remove.push(...days.slice(MAX_DAYS - 1).map(({ id }) => id))
  }
  return choice
}

const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(COPIES, { keyPath: "id" })
      request.result.createObjectStore(DATA)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

/** Runs requests on the copies, and waits until all of them are done. */
const transact = async <T>(
  mode: IDBTransactionMode,
  run: (copies: IDBObjectStore, data: IDBObjectStore) => IDBRequest<T>,
) => {
  const database = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction([COPIES, DATA], mode)
      const request = run(
        transaction.objectStore(COPIES),
        transaction.objectStore(DATA),
      )
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    database.close()
  }
}

const readCopies = () =>
  transact<SafetyCopy[]>("readonly", (copies) => copies.getAll())

export const getSafetyCopyData = (id: string) =>
  transact<StoredData | undefined>("readonly", (_, data) => data.get(id))

/** Never writes over a copy that exists. */
const addCopy = (copy: SafetyCopy, stored: StoredData) =>
  transact("readwrite", (copies, data) => {
    data.add(copy.isEmpty ? {} : stored, copy.id)
    return copies.add(copy)
  })

/**
 * Keeps the storage as it was when the page was opened. It's called before
 * anything else reads or changes the storage.
 */
export const keepSafetyCopies = (data = captureStorage(), now = new Date()) => {
  const run = async () => {
    try {
      const copies = await readCopies()
      const [newest] = copies
        .filter(({ kind }) => kind === "day")
        .sort((a, b) => b.time - a.time)
      const latest = newest && (await getSafetyCopyData(newest.id))
      const choice = chooseCopies(copies, latest, data, now)
      for (const copy of choice.add) {
        await addCopy(copy, data)
      }
      // Only after the new one is safely there.
      for (const id of choice.remove) {
        await transact("readwrite", (copies, stored) => {
          stored.delete(id)
          return copies.delete(id)
        })
      }
      for (const copy of choice.empty) {
        await transact("readwrite", (copies, stored) => {
          stored.put({}, copy.id)
          return copies.put(copy)
        })
      }
    } catch (e) {
      // Private windows of some browsers have no place for it.
      console.error("Failed to keep a safety copy", e)
    }
  }
  // The page is drawn first.
  return new Promise<void>((resolve) =>
    window.setTimeout(() => run().then(resolve), 0),
  )
}

/**
 * Keeps what a person had in Google before this site first changed it. The old
 * site saves there in another way.
 */
export const keepGoogleCopy = async (user: string, documents: object) => {
  try {
    const id = GOOGLE_PREFIX + user
    if ((await readCopies()).some((copy) => copy.id === id)) {
      return
    }
    await addCopy(
      {
        id,
        kind: "google",
        time: Date.now(),
        count: Object.keys(documents).length,
      },
      { Documents: JSON.stringify(documents) },
    )
  } catch (e) {
    console.error("Failed to keep a copy of what was in Google", e)
  }
}

/** The copies that have something in them: the days from the newest, then the rest. */
export const listSafetyCopies = async () => {
  const order = { day: 0, first: 1, google: 2 }
  return (await readCopies())
    .filter(({ isEmpty }) => !isEmpty)
    .sort((a, b) => order[a.kind] - order[b.kind] || b.time - a.time)
}

/**
 * For a person who wants nothing to be left in the browser. The mark of the
 * first copy stays, since what is saved later isn't from before the renewal.
 */
export const deleteSafetyCopies = () =>
  transact("readwrite", (copies, data) => {
    data.clear()
    copies.clear()
    const mark: SafetyCopy = {
      id: FIRST_COPY,
      kind: "first",
      time: Date.now(),
      count: 0,
      isEmpty: true,
    }
    return copies.put(mark)
  })
