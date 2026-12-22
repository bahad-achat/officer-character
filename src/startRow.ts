import {
  MantineColorScheme,
  MantineTheme,
  parseThemeColor,
  useMantineTheme,
} from "@mantine/core"
import { useColorScheme } from "@mantine/hooks"
import { useEffect } from "react"
import { isSavedByMistake, OCDocuments } from "./models"
import { getTemplates } from "./templateRegistry"
import { TEMPLATES } from "./templates"

// On the main page, for starting right away.
const SHOWN_TYPES = 5
// The same kinds are in index.html, for the first visit.
export const COMMON_TYPES = [
  "work",
  "debrief",
  "meeting-summary",
  "plan-approval",
  "risk-management",
]

// What index.html draws while the site is loading.
export const START_ROW_KEY = "Start Row"

export interface StartRowItem {
  type: string
  name: string
  color: string
  hasPicture: boolean
}

declare global {
  interface Window {
    // A kind that was pressed before the site was ready to open it.
    startChoice?: { type?: string }
  }
}

/** The kinds of the latest documents, from the last one. */
export const getRecentTypes = (documents: OCDocuments, max: number) => {
  const templates = getTemplates()
  const time = (date: string) => new Date(date).getTime() || 0
  const types = Object.values(documents)
    .filter((document) => !isSavedByMistake(document))
    .sort((a, b) => time(b.modificationDate) - time(a.modificationDate))
    .map(({ type }) => type)
    .filter((type) => templates[type] !== undefined)
  return [...new Set(types)].slice(0, max)
}

/** The kinds that the main page starts with: the ones this person uses. */
export const getStartTypes = (documents: OCDocuments) =>
  [
    ...new Set([...getRecentTypes(documents, SHOWN_TYPES), ...COMMON_TYPES]),
  ].slice(0, SHOWN_TYPES)

export const getPictureUrl = (type: string) =>
  `/templates/${encodeURIComponent(type)}.webp`

/** Keeps the row for the next visit, where it's seen before the site loads. */
export const saveStartRow = (
  documents: OCDocuments,
  theme: MantineTheme,
  colorScheme: MantineColorScheme,
) => {
  const templates = getTemplates()
  const row: StartRowItem[] = getStartTypes(documents).map((type) => ({
    type,
    name: templates[type].name,
    color: parseThemeColor({ color: templates[type].color, theme, colorScheme })
      .value,
    hasPicture: TEMPLATES[type] !== undefined,
  }))
  const value = JSON.stringify(row)
  try {
    if (localStorage.getItem(START_ROW_KEY) !== value) {
      localStorage.setItem(START_ROW_KEY, value)
    }
  } catch (ignored) {
    // The storage is full, and then the row is only seen a moment later.
  }
}

/**
 * Keeps the row up to date while a page is shown.
 *
 * @param key changes when the row may have changed
 */
export const useStartRowMemory = (documents: OCDocuments, key: string) => {
  const theme = useMantineTheme()
  const colorScheme = useColorScheme()
  useEffect(
    () => saveStartRow(documents, theme, colorScheme),
    [key, colorScheme],
  )
}

// Pictures that were asked for stay in memory, so that they are seen at once.
const loaded: HTMLImageElement[] = []

/** Asks for the pictures of all the kinds, before their list is opened. */
export const loadPictures = () => {
  if (loaded.length > 0) {
    return
  }
  for (const type of Object.keys(TEMPLATES)) {
    const image = new Image()
    // Ahead of the large files that the site keeps for working offline.
    image.fetchPriority = "high"
    image.src = getPictureUrl(type)
    loaded.push(image)
  }
}
