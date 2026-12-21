// Pages of the version before are loaded again with the new one. They can't
// always do it by themselves: an old page may have failed to start.
let isUpdate = false

self.addEventListener("install", () => {
  isUpdate = !!self.registration.active
})

const reloadPages = async () => {
  const pages = await self.clients.matchAll({ type: "window" })
  for (const page of pages) {
    // A page that is closing, or in another site by now, is left alone.
    page.navigate(page.url).catch(() => {})
  }
}

self.addEventListener("activate", (event) => {
  if (!isUpdate) {
    return
  }
  // The pages are served only once this is over, so it doesn't wait for them.
  event.waitUntil(
    self.clients.claim().then(() => {
      reloadPages()
    }),
  )
})
