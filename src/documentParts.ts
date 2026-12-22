import type { OCDocument } from "./models"
import {
  FIXED_TEMPLATES,
  HEADING_TEMPLATES,
  TEMPLATE_PARTS,
  TemplatePart,
} from "./templates/parts"
import type { TemplateParameter } from "./typst"

/** Parts that people add to a document, between those of its template. */

export const ADDED_PARTS = "added-parts"

export interface AddedPart {
  id: string
  title?: string
  content?: string
  // The title of the template's part that comes after it, or nothing when it's
  // at the end.
  before?: string
}

/** Every template has this field, so the page and the files treat it alike. */
export const addedPartsParameter: TemplateParameter = {
  name: ADDED_PARTS,
  label: "חלק",
  variadic: true,
  isOptional: true,
  children: [
    { name: "title", label: "כותרת החלק" },
    { name: "content", label: "תוכן החלק", isTypst: true },
  ],
}

export const canAddParts = (type: string) => !FIXED_TEMPLATES.includes(type)

export const getTemplateParts = (type: string): TemplatePart[] =>
  TEMPLATE_PARTS[type] ?? []

const isText = (value: unknown) =>
  value === undefined || typeof value === "string"

const isPart = (part: unknown): part is AddedPart => {
  if (!part || typeof part !== "object") {
    return false
  }
  const { id, title, content, before } = part as Record<string, unknown>
  return (
    typeof id === "string" && isText(title) && isText(content) && isText(before)
  )
}

/** A part that was saved in a way that the site can't read keeps its place. */
const toPart = (part: unknown, index: number): AddedPart => {
  const fields = (part && typeof part === "object" ? part : {}) as Record<
    string,
    unknown
  >
  const text = (key: string) =>
    typeof fields[key] === "string" ? { [key]: fields[key] } : {}
  return {
    id: typeof fields.id === "string" ? fields.id : `part-${index}`,
    ...text("title"),
    ...text("content"),
    ...text("before"),
  }
}

export const getAddedParts = ({ parameters }: OCDocument): AddedPart[] => {
  const parts = parameters?.[ADDED_PARTS]
  if (!Array.isArray(parts)) {
    return []
  }
  return parts.every(isPart) ? parts : parts.map(toPart)
}

export const createPart = (before?: string): AddedPart => ({
  id: Math.random().toString(36).slice(2),
  before,
})

/** A part of the document, of its template or an added one. */
export type PartEntry =
  | { part: TemplatePart; added?: undefined }
  | { added: AddedPart; part?: undefined }

/** All of the parts, in the order that they have on the page. */
export const getPartEntries = (document: OCDocument): PartEntry[] => {
  const parts = getTemplateParts(document.type)
  const added = getAddedParts(document)
  const entries: PartEntry[] = parts.flatMap((part) => [
    ...added
      .filter(({ before }) => before === part.title)
      .map((added) => ({ added })),
    { part },
  ])
  return [
    ...entries,
    // Also those whose part doesn't exist, after the document's type changed.
    ...added
      .filter(({ before }) => !parts.some(({ title }) => title === before))
      .map((added) => ({ added })),
  ]
}

/** What is saved, after the entries changed their order. */
const toAddedParts = (entries: PartEntry[]) =>
  entries.flatMap(({ added }, i) =>
    added
      ? [
          {
            ...added,
            before: entries.slice(i + 1).find(({ part }) => part)?.part?.title,
          },
        ]
      : [],
  )

const isShown = ({ hiddenParts }: OCDocument, { part, added }: PartEntry) =>
  !!added || (part.fields.length > 0 && !hiddenParts?.includes(part.title))

/** Moves a part over the closest one that is on the page. */
export const movePart = (
  document: OCDocument,
  id: string,
  direction: -1 | 1,
): AddedPart[] | undefined => {
  const entries = getPartEntries(document)
  const from = entries.findIndex(({ added }) => added?.id === id)
  let to = from + direction
  while (entries[to] && !isShown(document, entries[to])) {
    to += direction
  }
  if (from === -1 || !entries[to]) {
    return undefined
  }
  const [entry] = entries.splice(from, 1)
  entries.splice(to, 0, entry)
  return toAddedParts(entries)
}

/** Adds a part after another one, or at the end. */
export const insertPart = (
  document: OCDocument,
  after: PartEntry | undefined,
  part = createPart(),
): AddedPart[] => {
  const entries = getPartEntries(document)
  const index = after
    ? entries.findIndex(({ part, added }) =>
        added ? added.id === after.added?.id : part === after.part,
      )
    : entries.length - 1
  entries.splice(index + 1, 0, { added: part })
  return toAddedParts(entries)
}

/** The part that a field of the document is in. */
export const findPartOfField = (
  document: OCDocument,
  [name, index]: (string | number)[],
): PartEntry | undefined =>
  name === ADDED_PARTS
    ? { added: getAddedParts(document)[index as number] }
    : getPartEntries(document).find(({ part }) =>
        part?.fields.includes(name as string),
      )

/** What the compiler needs in order to put everything in its place. */
export const getPartsPlan = (
  document: OCDocument,
  // The parts with their text in the language of the compiler.
  texts: { title?: string; content?: string }[],
) => {
  const parts = getTemplateParts(document.type)
  const places = new Map(parts.map(({ title }, i) => [title, i]))
  const headings = HEADING_TEMPLATES[document.type]
  return {
    kind: headings ? "headings" : parts.length > 0 ? "items" : "end",
    nested: headings?.nested ?? false,
    titles: parts.map(({ title }) => title),
    hidden: (document.hiddenParts ?? []).flatMap(
      (title) => places.get(title) ?? [],
    ),
    added: canAddParts(document.type)
      ? getAddedParts(document).map(({ before }, i) => ({
          title: texts[i]?.title?.trim() ?? "",
          content: texts[i]?.content ?? "",
          before: places.get(before ?? "") ?? null,
        }))
      : [],
  }
}
