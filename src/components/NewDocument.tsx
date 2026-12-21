import {
  Button,
  getThemeColor,
  TextInput,
  useMantineTheme,
} from "@mantine/core"
import { modals } from "@mantine/modals"
import { FormEvent, useEffect, useMemo, useRef, useState } from "react"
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

/** The kinds of the latest documents, from the last one. */
export const getRecentTypes = (documents: OCDocuments, max: number) => {
  const templates = getTemplates()
  const time = (date: string) => new Date(date).getTime() || 0
  const types = Object.values(documents)
    .sort((a, b) => time(b.modificationDate) - time(a.modificationDate))
    .map(({ type }) => type)
    .filter((type) => templates[type] !== undefined)
  return [...new Set(types)].slice(0, max)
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
        <img
          src={`/templates/${type}.webp`}
          alt=""
          loading={eager ? "eager" : "lazy"}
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

const TemplateGallery = ({
  initialType,
  initialName = "",
}: {
  initialType?: string
  initialName?: string
}) => {
  const templates = useMemo(getTemplates, [])
  const documents = useMemo(() => getLocalStorage<OCDocuments>("Documents"), [])
  const [type, setType] = useState(initialType)
  const [name, setName] = useState(
    initialName ||
      (initialType ? getFreeName(templates[initialType].name, documents) : ""),
  )
  // Until the person writes a name, it follows what they choose.
  const [isNamed, setNamed] = useState(initialName !== "")
  const [search, setSearch] = useState("")
  const nameInput = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()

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

  // The dialog's own focus isn't enough in Safari, and the whole name should be
  // replaced by what is typed.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (initialType) {
        nameInput.current?.focus()
        nameInput.current?.select()
      }
    }, 50)
    return () => clearTimeout(timer)
  }, [])

  const trimmed = name.trim()
  const exists = documents[trimmed] !== undefined
  const canCreate = type !== undefined && trimmed !== "" && !exists

  const choose = (type: string) => {
    setType(type)
    if (!isNamed) {
      setName(getFreeName(templates[type].name, documents))
    }
  }

  const create = (type: string, name: string) => {
    try {
      setLocalStorage("Documents", {
        ...getLocalStorage<OCDocuments>("Documents"),
        [name]: { type, modificationDate: new Date().toISOString() },
      })
    } catch (e) {
      console.error("Failed to create a document", e)
      showFailureMessage(
        "אין מקום למסמך חדש, כי האחסון בדפדפן מלא. מומלץ להוריד גיבוי ולמחוק מסמכים שאינם נחוצים.",
      )
      return
    }
    modals.closeAll()
    navigate(documentUrl(name))
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (canCreate) {
      create(type, trimmed)
    }
  }

  return (
    <form className="gallery" onSubmit={submit}>
      <TextInput
        className="gallery-search"
        type="search"
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
        onKeyDown={(e) => {
          // Enter chooses what was found, and doesn't create it yet.
          if (e.key === "Enter") {
            e.preventDefault()
            const [first] = sections.flatMap(({ types }) => types)
            if (first && search.trim() !== "") {
              choose(first)
              nameInput.current?.focus()
              nameInput.current?.select()
            }
          }
        }}
        leftSection={<Icon icon="search" />}
        placeholder="חיפוש סוג מסמך"
        aria-label="חיפוש סוג מסמך"
        data-autofocus={(!initialType && !IS_TOUCH) || undefined}
      />

      <div className="gallery-sections">
        {sections.map(({ group, types }) => (
          <section key={group}>
            <h3>{group}</h3>
            <div className="gallery-grid">
              {types.map((option) => (
                <label key={option} className="template">
                  <input
                    type="radio"
                    name={`template-${group}`}
                    value={option}
                    checked={type === option}
                    onChange={() => choose(option)}
                  />
                  <span
                    className="template-choice"
                    onDoubleClick={() =>
                      create(
                        option,
                        isNamed && canCreate
                          ? trimmed
                          : getFreeName(templates[option].name, documents),
                      )
                    }
                  >
                    <TemplatePage type={option} />
                    <span className="template-name">
                      {templates[option].name}
                    </span>
                  </span>
                </label>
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

      <div className="gallery-footer">
        <TextInput
          ref={nameInput}
          className="gallery-name"
          size="md"
          value={name}
          onChange={(e) => {
            setName(e.currentTarget.value)
            setNamed(e.currentTarget.value !== "")
          }}
          onFocus={(e) => !isNamed && e.currentTarget.select()}
          label="שם המסמך"
          placeholder={type ? undefined : "בחרו קודם סוג מסמך"}
          error={exists ? "כבר יש מסמך בשם הזה" : undefined}
          data-autofocus={initialType !== undefined || undefined}
        />
        <Button type="submit" size="md" disabled={!canCreate}>
          יצירה
        </Button>
      </div>
    </form>
  )
}

/** @param kind the shown name of a kind of document, like in links */
export const openNewDocument = ({
  type,
  kind,
  name,
}: { type?: string; kind?: string; name?: string } = {}) =>
  modals.open({
    title: "מסמך חדש",
    size: 960,
    // It covers the whole screen of a phone, so nothing under it can move, and
    // nothing has to come between the finger and the list.
    lockScroll: !IS_TOUCH,
    // The new document takes it.
    returnFocus: false,
    classNames: { content: "gallery-dialog", body: "gallery-body" },
    children: (
      <TemplateGallery
        initialType={type ?? getNameToTemplateMap(getTemplates())[kind ?? ""]}
        initialName={name}
      />
    ),
  })
