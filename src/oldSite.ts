import { setLocalStorage } from "./hooks"

/**
 * The site as it was before it was renewed is kept next to the new one. Both
 * use the same saved documents, and the choice between them is remembered:
 * index.html sends whoever chose the old one straight to it.
 */
export const OLD_SITE_URL = "/old/index.html"
export const SITE_VERSION_KEY = "Site Version"

export const chooseOldSite = () => setLocalStorage(SITE_VERSION_KEY, "old")

export const openOldSite = () => {
  chooseOldSite()
  window.location.href = OLD_SITE_URL
}

declare global {
  interface Window {
    // Set once the site is on the screen, for the offer in index.html.
    siteShown?: boolean
  }
}
