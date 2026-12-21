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

  useEffect(() => {
    if (localStorage.getItem(key) === null && defaultValue) {
      try {
        localStorage.setItem(key, JSON.stringify(defaultValue))
      } catch (ignored) {
        // The storage is full, and the default is used anyway.
      }
    }

    const listener = (e: StorageEvent) => {
      if (e.key === key && !isOwnChange.current) {
        if (e.newValue) {
          setValue(JSON.parse(e.newValue))
        } else {
          setValue(defaultValue ?? null)
        }
      }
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
      defer(
        saveTask(key),
        () => {
          try {
            save(JSON.stringify(newValue))
          } catch (ignored) {
            // The person was told, and the change is kept in the page.
          }
        },
        saveDelay,
      )
      return
    }

    cancelDeferred(saveTask(key))
    const serialized = JSON.stringify(newValue)
    // React ignores an object that was changed in place, so it gets a copy.
    setValue(newValue === value ? JSON.parse(serialized) : newValue)
    save(serialized)
  }

  return [value, userSetValue]
}
