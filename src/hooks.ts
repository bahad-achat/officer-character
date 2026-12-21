import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { cancelDeferred, defer, flushDeferred } from "./deferred"
import { showFailureMessage } from "./ui-utilities"

const saveTask = (key: string) => "save:" + key

export const getLocalStorage = <T>(key: string, defaultValue = {}): T => {
  flushDeferred(saveTask(key))
  try {
    return JSON.parse(localStorage.getItem(key) ?? JSON.stringify(defaultValue))
  } catch (e) {
    const value = localStorage.getItem(key)
    if (value !== null) {
      try {
        localStorage.setItem(key, JSON.stringify(value))
      } catch (ignored) {
        // The storage is full, and the value can be read anyway.
      }
      return value as T
    }
    throw e
  }
}

export const setLocalStorage = (key: string, item: any) => {
  cancelDeferred(saveTask(key))
  const newValue = JSON.stringify(item)
  localStorage.setItem(key, newValue)
  window.dispatchEvent(new StorageEvent("storage", { key, newValue }))
}

let saveFailed = false
const saveListeners = new Set<() => void>()
const setSaveFailed = (failed: boolean) => {
  if (failed !== saveFailed) {
    saveFailed = failed
    saveListeners.forEach((listener) => listener())
  }
}

/** Whether the last change couldn't be saved, since the storage is full. */
export const useSaveFailed = () =>
  useSyncExternalStore(
    (listener) => {
      saveListeners.add(listener)
      return () => saveListeners.delete(listener)
    },
    () => saveFailed,
  )

type Entries = Record<string, unknown>
const isEntries = (value: unknown): value is Entries =>
  !!value && typeof value === "object" && !Array.isArray(value)

/**
 * Puts the entries that changed between two values into a third one, so that
 * saving one document never undoes what another tab did to the rest.
 */
export const applyChanges = <T>(before: T, after: T, onto: T): T => {
  if (!isEntries(before) || !isEntries(after) || !isEntries(onto)) {
    return after
  }
  const result: Entries = { ...onto }
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (after[key] === before[key]) {
      continue
    }
    if (key in after) {
      result[key] = after[key]
    } else {
      delete result[key]
    }
  }
  return result as T
}

export const useLocalStorage = <T>({
  key,
  defaultValue,
  saveDelay,
}: {
  key: string
  defaultValue?: any
  // Saves shortly after the change instead of immediately, for large values
  // that change on every key press. A changed value must be a new object.
  saveDelay?: number
}): [T, React.Dispatch<React.SetStateAction<T>>] => {
  // The initializer only runs once: parsing every document is expensive, so it
  // must not happen on every render. It also fixes non-JSON string values.
  const [value, setValue] = useState<T>(() =>
    getLocalStorage(key, defaultValue ?? null),
  )
  const isOwnChange = useRef(false)
  // What is in the storage, and a newer value that waits to be saved there.
  const [initial] = useState(() => ({ value, text: localStorage.getItem(key) }))
  const stored = useRef(initial)
  const pending = useRef<{ value: T }>()
  const latestValue = useRef(value)
  latestValue.current = value

  useEffect(() => {
    if (localStorage.getItem(key) === null && defaultValue) {
      try {
        localStorage.setItem(key, JSON.stringify(defaultValue))
      } catch (ignored) {
        // The storage is full, and the default is used anyway.
      }
    }

    const listener = (e: StorageEvent) => {
      if (e.key !== key || isOwnChange.current) {
        return
      }
      let newValue: T = e.newValue
        ? JSON.parse(e.newValue)
        : (defaultValue ?? null)
      const before = stored.current.value
      stored.current = { value: newValue, text: e.newValue }
      if (pending.current) {
        newValue = applyChanges(before, pending.current.value, newValue)
        pending.current.value = newValue
      }
      setValue(newValue)
    }

    window.addEventListener("storage", listener)

    return () => window.removeEventListener("storage", listener)
  }, [key])

  const save = (serialized: string) => {
    try {
      localStorage.setItem(key, serialized)
      setSaveFailed(false)
    } catch (e) {
      setSaveFailed(true)
      showFailureMessage(
        "השינוי לא נשמר כי האחסון בדפדפן מלא. מומלץ להוריד גיבוי ולמחוק מסמכים או תמונות שאינם נחוצים.",
      )
      throw e
    }
    isOwnChange.current = true
    try {
      window.dispatchEvent(
        new StorageEvent("storage", { key, newValue: serialized }),
      )
    } finally {
      isOwnChange.current = false
    }
  }

  const savePending = () => {
    if (!pending.current) {
      return
    }
    let { value } = pending.current
    // Another tab may have saved, and its event is still on its way.
    const text = localStorage.getItem(key)
    if (text !== null && text !== stored.current.text) {
      const newer = JSON.parse(text)
      value = applyChanges(stored.current.value, value, newer)
      stored.current = { value: newer, text }
    }
    const serialized = JSON.stringify(value)
    try {
      save(serialized)
      stored.current = { value, text: serialized }
      pending.current = undefined
      if (value !== latestValue.current) {
        setValue(value)
      }
    } catch (ignored) {
      // The person was told, and the change is kept in the page.
    }
  }

  const userSetValue = (newValue: any) => {
    if (typeof newValue === "function") {
      newValue = newValue(getLocalStorage(key, defaultValue ?? null))
    }
    if (newValue === undefined) {
      setValue(newValue)
      return
    }

    if (saveDelay !== undefined) {
      setValue(newValue)
      pending.current = { value: newValue }
      defer(saveTask(key), savePending, saveDelay)
      return
    }

    cancelDeferred(saveTask(key))
    pending.current = undefined
    const serialized = JSON.stringify(newValue)
    // React ignores an object that was changed in place, so it gets a copy.
    setValue(newValue === value ? JSON.parse(serialized) : newValue)
    save(serialized)
    stored.current = { value: newValue, text: serialized }
  }

  return [value, userSetValue]
}
