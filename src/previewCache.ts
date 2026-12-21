import type { PreviewPage } from "./typstClient"

/**
 * How the first pages of every document looked the last time they were drawn,
 * kept in the browser. Opening a document shows them at once, while the
 * compiler is still loading.
 */

const DATABASE = "page-snapshots"
const STORE = "snapshots"
const TIME_INDEX = "time"
const MAX_DOCUMENTS = 12
const MAX_PAGES = 2
// Pictures can make a page very large.
const MAX_LENGTH = 1_500_000

export interface PageSnapshot {
  name: string
  // When the document was changed last, so that an older look isn't shown.
  date: string
  time: number
  shared: string
  pages: PreviewPage[]
}

const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () =>
      request.result
        .createObjectStore(STORE, { keyPath: "name" })
        .createIndex(TIME_INDEX, "time")
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

/** Runs requests on the snapshots, and waits until all of them are done. */
const transact = async <T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
) => {
  const database = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode)
      const request = run(transaction.objectStore(STORE))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    database.close()
  }
}

/** @returns the look of the document as it is now, if it was kept */
export const loadSnapshot = async (name: string, date: string) => {
  try {
    const snapshot = await transact<PageSnapshot | undefined>(
      "readonly",
      (store) => store.get(name),
    )
    return snapshot?.date === date ? snapshot : undefined
  } catch (e) {
    // Private windows of some browsers have no place for it.
    return undefined
  }
}

/** A document that is deleted leaves nothing behind. */
export const deleteSnapshot = (name: string) =>
  transact("readwrite", (store) => store.delete(name)).catch(() => {})

export const saveSnapshot = async (
  name: string,
  date: string,
  pages: PreviewPage[],
  shared: string,
) => {
  const kept = pages.slice(0, MAX_PAGES)
  const length = kept.reduce(
    (sum, page) => sum + page.svg.length,
    shared.length,
  )
  if (kept.length === 0 || length > MAX_LENGTH) {
    return
  }
  const snapshot: PageSnapshot = {
    name,
    date,
    time: Date.now(),
    shared,
    pages: kept,
  }
  try {
    await transact("readwrite", (store) => {
      const request = store.put(snapshot)
      // Only the documents that were opened lately are kept.
      const count = store.count()
      count.onsuccess = () => {
        let extra = count.result - MAX_DOCUMENTS
        const oldest = store.index(TIME_INDEX).openCursor()
        oldest.onsuccess = () => {
          if (extra-- > 0 && oldest.result) {
            oldest.result.delete()
            oldest.result.continue()
          }
        }
      }
      return request
    })
  } catch (e) {
    console.warn("Failed to keep the look of the page", e)
  }
}
