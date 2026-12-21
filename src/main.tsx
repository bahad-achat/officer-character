import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App.tsx"
import { startAutoSyncIfUsed } from "./autoSync"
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
  const documents = getLocalStorage<OCDocuments>("Documents")
  for (const documentName in documents) {
    if (typeof documents[documentName].to === "string") {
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
  performMigrations()
} catch (e) {
  console.error("Failed to update the saved data", e)
}
const UPDATE_INTERVAL_MS = 60 * 60 * 1000

if (window.location.pathname.startsWith("/documents/")) {
  // Starts downloading the editor right away, without waiting for React.
  import("./pages/DocumentPage").catch(() => {})
}

let started = false
// Loading the compiler keeps the processor busy, so it starts only once the
// page is visible. The service worker, which downloads the whole app for
// offline use, comes last so that the two don't compete over the network.
const onPageShown = () => {
  if (started) {
    return
  }
  started = true
  setTimeout(() =>
    initializeTypst().finally(() => {
      startAutoSyncIfUsed()
      registerSW({
        onRegistered(r) {
          r &&
            setInterval(() => {
              r.update()
            }, UPDATE_INTERVAL_MS)
        },
      })
    }),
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
