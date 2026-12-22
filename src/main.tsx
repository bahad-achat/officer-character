import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App.tsx"
import { startAutoSyncIfUsed } from "./sync/autoSync"
import { initializeTypst } from "./typst"
import { registerSW } from "virtual:pwa-register"

import "@mantine/core/styles.css"
import "@mantine/dropzone/styles.css"
import "@mantine/notifications/styles.css"
import "@mantine/dates/styles.css"
import "@mantine/tiptap/styles.css"
import "./index.css"
import { getLocalStorage, setLocalStorage } from "./hooks.ts"
import { Settings } from "./pages/SettingsPage.tsx"
import { OCDocuments } from "./models.ts"
import "./oldSite.ts"
import { keepSafetyCopies } from "./safetyCopies.ts"

const performMigrations = () => {
  const settings = getLocalStorage<Settings>("Settings")
  let dirty = false
  const signature = getLocalStorage<string>("Signature", "")
  const signatureExtension = getLocalStorage<string>("Signature Extension", "")
  if (signature !== "") {
    settings.signature = signature
    dirty = true
  }
  if (signatureExtension !== "") {
    settings.signatureExtension = signatureExtension
    dirty = true
  }

  if (dirty) {
    const old = ["Signature", "Signature Extension"].map(
      (key) => [key, localStorage.getItem(key)] as const,
    )
    // Removed first, since a full storage has no room for both copies.
    old.forEach(([key]) => localStorage.removeItem(key))
    try {
      setLocalStorage("Settings", settings)
    } catch (e) {
      old.forEach(([key, value]) => value && localStorage.setItem(key, value))
      throw e
    }
  }

  dirty = false
  let documents = getLocalStorage<OCDocuments>("Documents")
  if (documents === null) {
    // Nothing was saved in it, and the pages expect a list.
    documents = {}
    dirty = true
  }
  for (const documentName in documents) {
    // An entry may be empty, or a file that was saved there by mistake.
    if (typeof documents[documentName]?.to === "string") {
      documents[documentName].to = [documents[documentName].to]
      dirty = true
    }
  }

  if (dirty) {
    setLocalStorage("Documents", documents)
  }
}

// The site must open even when the storage is full, so that documents can be
// exported or deleted.
try {
  // What is saved is copied before anything here changes it.
  keepSafetyCopies()
} catch (e) {
  console.error("Failed to keep a safety copy", e)
}
try {
  performMigrations()
} catch (e) {
  console.error("Failed to update the saved data", e)
}
const UPDATE_INTERVAL_MS = 60 * 60 * 1000

if (window.location.pathname.startsWith("/documents/")) {
  // Starts downloading the editor right away, without waiting for React.
  import("./pages/DocumentPage").catch(() => {})
}

// The service worker's library also loads the page again after an update, but it
// misses one that was already on its way when the library was loaded.
let hadWorker = !!navigator.serviceWorker?.controller
navigator.serviceWorker?.addEventListener("controllerchange", () => {
  if (hadWorker) {
    window.location.reload()
  }
  hadWorker = true
})

// A compiler that doesn't load must not keep the site from being updated.
const MAX_COMPILER_WAIT_MS = 30_000
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

let started = false
// Loading the compiler keeps the processor busy, so it starts only once the
// page is visible. The service worker, which downloads the whole app for
// offline use, comes last so that the two don't compete over the network.
const onPageShown = () => {
  if (started) {
    return
  }
  started = true
  // The offer of the old site in index.html is for when this doesn't happen.
  window.siteShown = true
  document.getElementById("old-site-offer")?.remove()
  setTimeout(() =>
    Promise.race([initializeTypst(), wait(MAX_COMPILER_WAIT_MS)]).finally(
      () => {
        startAutoSyncIfUsed()
        registerSW({
          onRegistered(registration) {
            if (!registration) {
              return
            }
            // Offline there is nothing to check, and it isn't an error.
            const update = () => registration.update().catch(() => {})
            update()
            setInterval(update, UPDATE_INTERVAL_MS)
          },
        })
      },
    ),
  )
}

// After an update, an open page may ask for code that no longer exists.
window.addEventListener("vite:preloadError", (e) => {
  const key = "Reloaded After Update"
  const lastReload = Number(sessionStorage.getItem(key) ?? 0)
  if (navigator.onLine && Date.now() - lastReload > 60 * 1000) {
    e.preventDefault()
    sessionStorage.setItem(key, Date.now().toString())
    window.location.reload()
  }
})

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App onPageShown={onPageShown} />
  </React.StrictMode>,
)
