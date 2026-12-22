import {
  Button,
  getThemeColor,
  TextInput,
  useMantineTheme,
} from "@mantine/core"
import { modals } from "@mantine/modals"
import {
  FormEvent,
  KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useNavigate } from "react-router-dom"
import { getLocalStorage, setLocalStorage } from "../hooks"
import { OCDocuments } from "../models"
import {
  getNameToTemplateMap,
  getTemplates,
  getTemplatesByGroup,
} from "../templateRegistry"
import { TEMPLATES } from "../templates"
import { TEMPLATE_GROUPS } from "../typst"
import { getPictureUrl, getRecentTypes } from "../startRow"
import { showFailureMessage } from "../ui-utilities"
import Icon from "./Icon"

const MAX_RECENT = 3

export const documentUrl = (name: string) =>
  `/documents/${encodeURIComponent(name)}`

/** A name that no document has yet, like "תחקיר (2)". */
const getFreeName = (name: string, documents: OCDocuments) => {
  let result = name
  for (let i = 2; documents[result] !== undefined; i++) {
    result = `${name} (${i})`
  }
  return result
}

/** How the first page of a kind of document looks. */
export const TemplatePage = ({
  type,
  eager,
}: {
  type: string
  // Whether it's seen as soon as the site opens.
  eager?: boolean
}) => {
  const theme = useMantineTheme()
  const template = getTemplates()[type]
  return (
    <span className="template-page">
      {TEMPLATES[type] ? (
        // The pictures are small and already asked for: see loadPictures.
        <img
          src={getPictureUrl(type)}
          alt=""
          decoding={eager ? "sync" : "async"}
          // React 18 only knows the name in small letters.
          {...{ fetchpriority: "high" }}
          draggable={false}
        />
      ) : (
        // Formats that people added themselves have no picture.
        <span className="template-plain">
          <Icon icon="file-lines" size={32} />
        </span>
      )}
      <span
        className="template-color"
        style={{ background: getThemeColor(template.color, theme) }}
      />
    </span>
  )
}

// A keyboard that opens by itself would hide half of the list.
const IS_TOUCH = window.matchMedia("(pointer: coarse)").matches

const GALLERY_ID = "new-document-kind"
const NAME_ID = "new-document-name"

const ARROWS: Record<string, [x: number, y: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/** The arrows move between the kinds, by where they are on the screen. */
const moveBetweenKinds = (e: KeyboardEvent<HTMLElement>) => {
  const direction = ARROWS[e.key]
  const from = window.document.activeElement
  if (!direction || !from?.matches("button.template")) {
    return
  }
  e.preventDefault()
  const [x, y] = direction
  const start = from.getBoundingClientRect()
  let closest: HTMLElement | undefined
  let best = Infinity
  for (const kind of e.currentTarget.querySelectorAll<HTMLElement>(
    "button.template",
  )) {
    const rect = kind.getBoundingClientRect()
    const along = x ? (rect.left - start.left) * x : (rect.top - start.top) * y
    const across = Math.abs(x ? rect.top - start.top : rect.left - start.left)
    // To the sides only in the same row, and up and down to the closest row.
    if (along < 1 || (x !== 0 && across > start.height / 2)) {
      continue
    }
    const distance = along * 1000 + across
    if (distance < best) {
      best = distance
      closest = kind
    }
  }
  closest?.focus()
}

/** Choosing what kind of document to write. Its name is asked afterwards. */
const TemplateGallery = ({ name }: { name?: string }) => {
  const templates = useMemo(getTemplates, [])
  const documents = useMemo(() => getLocalStorage<OCDocuments>("Documents"), [])
  const [search, setSearch] = useState("")

  const sections = useMemo(() => {
    const byGroup = getTemplatesByGroup()
    const query = search.trim()
    const matches = (type: string, group: string) =>
      templates[type].name.includes(query) || group.includes(query)
    const recent = getRecentTypes(documents, MAX_RECENT)
    return [
      // Only helps when there is something to skip.
      ...(query === "" && recent.length > 0
        ? [{ group: "האחרונים שלך", types: recent }]
        : []),
      ...[...new Set([...TEMPLATE_GROUPS, ...Object.keys(byGroup)])].map(
        (group) => ({
          group,
          types: (byGroup[group] ?? [])
            .filter((type) => matches(type, group))
            .sort((a, b) => templates[a].name.localeCompare(templates[b].name)),
        }),
      ),
    ]
      .filter(({ types }) => types.length > 0)
      .reduce<{ group: string; types: string[] }[]>((sections, section) => {
        // A single kind doesn't need a row of its own.
        const last = sections[sections.length - 1]
        if (last?.group === TEMPLATE_GROUPS[0] && last.types.length === 1) {
          sections[sections.length - 1] = {
            group: `${last.group} ו${section.group}`,
            types: [...last.types, ...section.types],
          }
          return sections
        }
        return [...sections, section]
      }, [])
  }, [search])

  const choose = (type: string) => {
    modals.close(GALLERY_ID)
    openName(type, name)
  }

  return (
    <div className="gallery">
      <TextInput
        className="gallery-search"
        type="search"
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
        onKeyDown={(e) => {
          // Enter chooses what was found.
          if (e.key === "Enter") {
            e.preventDefault()
            const [first] = sections.flatMap(({ types }) => types)
            if (first && search.trim() !== "") {
              choose(first)
            }
          }
        }}
        leftSection={<Icon icon="search" />}
        placeholder="חיפוש סוג מסמך"
        aria-label="חיפוש סוג מסמך"
        data-autofocus={!IS_TOUCH || undefined}
      />

      <div className="gallery-sections" onKeyDown={moveBetweenKinds}>
        {sections.map(({ group, types }) => (
          <section key={group}>
            <h3>{group}</h3>
            <div className="gallery-grid">
              {types.map((option) => (
                <button
                  key={option}
                  type="button"
                  className="template template-choice"
                  onClick={() => choose(option)}
                >
                  <TemplatePage type={option} />
                  <span className="template-name">
                    {templates[option].name}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))}
        {sections.length === 0 && (
          <p className="gallery-empty">
            אין סוג מסמך כזה. אפשר לבחור "עבודה" ולכתוב בה כל דבר.
          </p>
        )}
      </div>
    </div>
  )
}

/** The name of the new document, once its kind is known. */
const DocumentName = ({
  type,
  initialName = "",
}: {
  type: string
  initialName?: string
}) => {
  const template = useMemo(() => getTemplates()[type], [type])
  const documents = useMemo(() => getLocalStorage<OCDocuments>("Documents"), [])
  // What is offered until the person writes a name of their own.
  const offered = useMemo(() => getFreeName(template.name, documents), [])
  const [name, setName] = useState(initialName || offered)
  const nameInput = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()

  // The dialog's own focus isn't enough in Safari, and the whole name should be
  // replaced by what is typed. A phone's keyboard only opens when it's asked.
  useEffect(() => {
    if (IS_TOUCH) {
      return
    }
    const timer = setTimeout(() => {
      nameInput.current?.focus()
      nameInput.current?.select()
    }, 50)
    return () => clearTimeout(timer)
  }, [])

  const trimmed = name.trim()
  const exists = documents[trimmed] !== undefined
  const canCreate = trimmed !== "" && !exists

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!canCreate) {
      return
    }
    try {
      setLocalStorage("Documents", {
        ...getLocalStorage<OCDocuments>("Documents"),
        [trimmed]: { type, modificationDate: new Date().toISOString() },
      })
    } catch (e) {
      console.error("Failed to create a document", e)
      showFailureMessage(
        "אין מקום למסמך חדש, כי האחסון בדפדפן מלא. מומלץ להוריד גיבוי ולמחוק מסמכים שאינם נחוצים.",
      )
      return
    }
    modals.closeAll()
    navigate(documentUrl(trimmed))
  }

  return (
    <form className="new-name" onSubmit={submit}>
      <div className="new-name-kind">
        <TemplatePage type={type} />
        <div>
          <strong>{template.name}</strong>
          <button
            type="button"
            className="new-name-change"
            onClick={() => {
              modals.close(NAME_ID)
              // A name that the person wrote goes on to the other kind.
              openGallery(name.trim() === offered ? undefined : name.trim())
            }}
          >
            סוג אחר
          </button>
        </div>
      </div>
      <TextInput
        ref={nameInput}
        size="md"
        value={name}
        onChange={(e) => setName(e.currentTarget.value)}
        onFocus={(e) => e.currentTarget.select()}
        label="שם המסמך"
        error={exists ? "כבר יש מסמך בשם הזה" : undefined}
        data-autofocus={!IS_TOUCH || undefined}
      />
      <Button type="submit" size="md" fullWidth disabled={!canCreate}>
        יצירה
      </Button>
    </form>
  )
}

const openGallery = (name?: string) =>
  modals.open({
    modalId: GALLERY_ID,
    title: "מסמך חדש",
    size: 960,
    // It covers the whole screen of a phone, so nothing under it can move, and
    // nothing has to come between the finger and the list.
    lockScroll: !IS_TOUCH,
    classNames: { content: "gallery-dialog", body: "gallery-body" },
    children: <TemplateGallery name={name} />,
  })

const openName = (type: string, name?: string) =>
  modals.open({
    modalId: NAME_ID,
    title: "מסמך חדש",
    size: 400,
    centered: true,
    // The new document takes it.
    returnFocus: false,
    // On a phone the name is ready, and the keyboard waits for a tap.
    trapFocus: !IS_TOUCH,
    children: <DocumentName type={type} initialName={name} />,
  })

/**
 * Asks for the kind of the new document, unless it's known, and then for its
 * name.
 *
 * @param kind the shown name of a kind of document, like in links
 */
export const openNewDocument = ({
  type,
  kind,
  name,
}: { type?: string; kind?: string; name?: string } = {}) => {
  const templates = getTemplates()
  const known = type ?? getNameToTemplateMap(templates)[kind ?? ""]
  if (known && templates[known]) {
    openName(known, name)
  } else {
    openGallery(name)
  }
}
