import {
  Anchor,
  Button,
  getThemeColor,
  Select,
  TextInput,
  useMantineTheme,
} from "@mantine/core"
import { Dropzone } from "@mantine/dropzone"
import { modals } from "@mantine/modals"
import { useEffect, useMemo, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import Container from "../components/Container"
import Icon from "../components/Icon"
import OldSiteLink from "../components/OldSiteLink"
import { getLocalStorage, useLocalStorage } from "../hooks"
import { OCDocument, OCDocuments } from "../models"
import { formatFullDate, formatRelativeDate } from "../relativeDate"
import {
  getNameToTemplateMap,
  getTemplates,
  getTemplatesByGroup,
} from "../templateRegistry"
import { TEMPLATE_GROUPS } from "../typst"
import { showFailureMessage } from "../ui-utilities"
import {
  isWordFile,
  loadWordImport,
  showSkippedImages,
  showWordImportFailure,
  WORD_MIME_TYPE,
} from "../word"

// With only a few documents, the search is just another thing to look at.
const MIN_DOCUMENTS_FOR_SEARCH = 5

const documentUrl = (name: string) => `/documents/${encodeURIComponent(name)}`

const CreateDocumentModal = ({
  setDocuments,
  documents,
  name: initialName,
  kind: initialKind,
}: {
  documents: OCDocuments
  setDocuments: (v: OCDocuments) => void
  name?: string
  kind?: string
}) => {
  const templates = getTemplates()
  const templatesByGroup = getTemplatesByGroup()
  const [type, setType] = useState<string | null>(
    getNameToTemplateMap(templates)[initialKind ?? ""] ?? null,
  )
  const [name, setName] = useState(initialName ?? "")
  const navigate = useNavigate()

  const exists = documents[name] !== undefined
  const disabled = name.trim() === "" || exists || type === null

  const submit = () => {
    if (disabled) {
      return
    }
    setDocuments({
      ...documents,
      [name]: { type, modificationDate: new Date().toISOString() },
    })
    modals.closeAll()
    navigate(documentUrl(name))
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <TextInput
        data-autofocus
        value={name}
        onChange={(e) => setName(e.currentTarget.value)}
        label="שם המסמך"
        error={exists ? "מסמך עם שם כזה כבר קיים" : undefined}
      />
      <Select
        mt="md"
        value={type}
        onChange={setType}
        data={TEMPLATE_GROUPS.map((group) => ({
          group,
          items: (templatesByGroup[group] ?? [])
            .sort((a, b) => templates[a].name.localeCompare(templates[b].name))
            .map((item) => ({ value: item, label: templates[item].name })),
        }))}
        label="סוג"
        placeholder="בחירת סוג מסמך"
        searchable
        nothingFoundMessage="אין סוג מסמך כזה"
      />
      <Button fullWidth mt="lg" type="submit" disabled={disabled}>
        יצירת המסמך
      </Button>
    </form>
  )
}

const DocumentRow = ({
  name,
  document,
  typeName,
  typeColor,
}: {
  name: string
  document: OCDocument
  typeName?: string
  typeColor?: string
}) => {
  const date = new Date(document.modificationDate)

  return (
    <li>
      <Link className="row" to={documentUrl(name)}>
        <span
          className="type-color"
          style={typeColor ? { background: typeColor } : undefined}
          aria-hidden
        />
        <span className="row-name">{name}</span>
        <span className="row-type">{typeName}</span>
        <time
          className="row-date"
          dateTime={isNaN(date.getTime()) ? undefined : date.toISOString()}
          title={formatFullDate(date)}
        >
          {formatRelativeDate(date)}
        </time>
      </Link>
    </li>
  )
}

const DocumentsPage = () => {
  const [documents, setDocuments] = useLocalStorage<OCDocuments>({
    key: "Documents",
    defaultValue: {},
  })
  const [search, setSearch] = useState("")
  const navigate = useNavigate()
  const location = useLocation()

  const createDocument = (kind?: string, name?: string) =>
    modals.open({
      title: "מסמך חדש",
      children: (
        <CreateDocumentModal
          documents={documents}
          setDocuments={setDocuments}
          kind={kind}
          name={name}
        />
      ),
    })

  useEffect(() => {
    if (location.state?.create) {
      createDocument(location.state.create.kind, location.state.create.name)
      navigate(".", { state: {} })
    }
  }, [location])

  const importWordDocument = async (file: File) => {
    try {
      const { importFromWord, htmlToEditorContent } = await loadWordImport()
      const { html, skippedImages } = await importFromWord(file)
      const content = JSON.stringify(htmlToEditorContent(html))

      const baseName = file.name.split(".").slice(0, -1).join(".")
      const existing = getLocalStorage<OCDocuments>("Documents")
      let name = baseName
      for (let i = 2; existing[name] !== undefined; i++) {
        name = `${baseName} (${i})`
      }
      setDocuments((d) => ({
        ...d,
        [name]: {
          type: "work",
          modificationDate: new Date().toISOString(),
          parameters: { content },
        },
      }))
      showSkippedImages(skippedImages)
      return name
    } catch (e) {
      showWordImportFailure(e)
    }
  }

  const importFiles = async (files: File[]) => {
    if (files.length === 1 && isWordFile(files[0])) {
      const name = await importWordDocument(files[0])
      if (name !== undefined) {
        navigate(documentUrl(name))
      }
      return
    }

    for (const file of files) {
      if (isWordFile(file)) {
        await importWordDocument(file)
        continue
      }
      try {
        const document = JSON.parse(await file.text())
        setDocuments((d) => ({
          ...d,
          [file.name.split(".").slice(0, -1).join(".")]: document,
        }))
      } catch (e) {
        console.error("Failed to import a backup", e)
        showFailureMessage(`הקובץ "${file.name}" אינו גיבוי תקין של מסמך.`)
      }
    }
  }

  // A document is most likely opened next, so its editor is loaded ahead.
  useEffect(() => {
    import("./DocumentPage")
  }, [])

  const templates = useMemo(getTemplates, [])
  const names = useMemo(() => {
    const lastEdited = (name: string) =>
      new Date(documents[name].modificationDate).getTime() || 0
    return Object.keys(documents).sort((a, b) => lastEdited(b) - lastEdited(a))
  }, [documents])
  const theme = useMantineTheme()
  const typeName = (name: string) => templates[documents[name].type]?.name
  // Every type of document has a color of its own.
  const typeColor = (name: string) => {
    const color = templates[documents[name].type]?.color
    return color && getThemeColor(color, theme)
  }
  const query = search.trim()
  const shownNames = names.filter(
    (name) => name.includes(query) || typeName(name)?.includes(query),
  )

  return (
    <Container wide>
      <div className="page-header">
        <h1>מסמכים</h1>
        <Button
          size="md"
          onClick={() => createDocument()}
          leftSection={<Icon icon="plus" />}
        >
          מסמך חדש
        </Button>
      </div>
      {names.length === 0 ? (
        <div className="empty">
          <h2>עדיין אין כאן מסמכים</h2>
          <p>
            באתר תוכלו לכתוב מסמכים בצורה נוחה והוא יעזור לכם לייצר אותם עם
            כתיבה צבאית נכונה. צרו מסמך חדש, או קראו קודם את{" "}
            <Anchor component={Link} to="/guide" fz="inherit">
              מדריך הכתיבה
            </Anchor>
            .
          </p>
        </div>
      ) : (
        <>
          {names.length >= MIN_DOCUMENTS_FOR_SEARCH && (
            <TextInput
              mb="md"
              size="md"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
              leftSection={<Icon icon="search" />}
              placeholder="חיפוש לפי שם או סוג"
              aria-label="חיפוש מסמך"
            />
          )}
          <ul className="list">
            {shownNames.map((name) => (
              <DocumentRow
                key={name}
                name={name}
                document={documents[name]}
                typeName={typeName(name)}
                typeColor={typeColor(name)}
              />
            ))}
            {shownNames.length === 0 && (
              <li className="list-empty">לא נמצא מסמך עם השם או הסוג הזה</li>
            )}
          </ul>
        </>
      )}
      <Dropzone
        className="drop"
        accept={["application/json", WORD_MIME_TYPE]}
        onDrop={importFiles}
      >
        <Icon icon="upload" />
        הוספת קובץ Word או גיבוי: גררו לכאן או לחצו לבחירה
      </Dropzone>
      <OldSiteLink />
    </Container>
  )
}

export default DocumentsPage
