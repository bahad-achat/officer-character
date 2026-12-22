import {
  Anchor,
  Button,
  getThemeColor,
  TextInput,
  useMantineTheme,
} from "@mantine/core"
import { Dropzone } from "@mantine/dropzone"
import { useEffect, useMemo, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import Container from "../components/Container"
import Icon from "../components/Icon"
import {
  documentUrl,
  openNewDocument,
  TemplatePage,
} from "../components/NewDocument"
import OldSiteLink from "../components/OldSiteLink"
import SyncStatus from "../components/SyncStatus"
import { importBackup } from "../documentImport"
import { getLocalStorage, useLocalStorage } from "../hooks"
import { isSavedByMistake, OCDocument, OCDocuments } from "../models"
import { formatFullDate, formatRelativeDate } from "../relativeDate"
import { getStartTypes, loadPictures, useStartRowMemory } from "../startRow"
import { getTemplates } from "../templateRegistry"
import { showFailureMessage, showSuccessMessage } from "../ui-utilities"
import {
  isWordFile,
  loadWordImport,
  showSkippedImages,
  showWordImportFailure,
  WORD_MIME_TYPE,
} from "../word"

// A format that a person added in another browser, and isn't in this one.
const UNKNOWN_FORMAT = "פורמט שלא נמצא כאן"
// What the old site saved when a file that isn't a document was dropped on it.
const NOT_DOCUMENT = "קובץ שאינו מסמך"

// With only a few documents, the search is just another thing to look at.
const MIN_DOCUMENTS_FOR_SEARCH = 5

/** Starts a new document from the kinds that this person uses. */
const StartRow = ({ documents }: { documents: OCDocuments }) => {
  const templates = useMemo(getTemplates, [])
  const types = getStartTypes(documents)
  useStartRowMemory(documents, types.join())

  // A kind that was pressed before the site was ready, and then the pictures
  // of the other kinds, which are seen when their list is opened.
  useEffect(() => {
    const choice = window.startChoice
    if (choice) {
      delete window.startChoice
      openNewDocument(templates[choice.type ?? ""] ? choice : {})
    }
    const timer = setTimeout(loadPictures, 1000)
    return () => clearTimeout(timer)
  }, [])

  return (
    <section className="start" aria-label="מסמך חדש">
      {types.map((type) => (
        <button
          key={type}
          type="button"
          className="template template-choice"
          onClick={() => openNewDocument({ type })}
        >
          <TemplatePage type={type} eager />
          <span className="template-name">{templates[type].name}</span>
        </button>
      ))}
      <button
        type="button"
        className="template template-choice"
        onClick={() => openNewDocument()}
      >
        <span className="template-page template-more">
          <Icon icon="plus" size={28} />
        </span>
        <span className="template-name">כל הסוגים</span>
      </button>
    </section>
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

  useEffect(() => {
    if (location.state?.create) {
      openNewDocument(location.state.create)
      navigate(".", { state: {} })
    }
  }, [location])

  const importWordDocument = async (file: File) => {
    try {
      const { importFromWord, htmlToEditorContent } = await loadWordImport()
      const { html, skippedImages, properties, original } =
        await importFromWord(file, { asLetter: true })
      const modificationDate = new Date().toISOString()
      // A file that the site made, and wasn't changed since, is the document
      // that it was made from. Any other one is a text.
      const document: OCDocument =
        original && getTemplates()[original.type]
          ? { ...original, modificationDate }
          : {
              type: "work",
              modificationDate,
              ...properties,
              parameters: {
                content: JSON.stringify(htmlToEditorContent(html)),
              },
            }

      const baseName = file.name.split(".").slice(0, -1).join(".")
      const existing = getLocalStorage<OCDocuments>("Documents")
      let name = baseName
      for (let i = 2; existing[name] !== undefined; i++) {
        name = `${baseName} (${i})`
      }
      setDocuments((d) => ({ ...d, [name]: document }))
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
      await importBackupFile(file)
    }
  }

  const importBackupFile = async (file: File) => {
    let content: unknown
    try {
      content = JSON.parse(await file.text())
    } catch (ignored) {}
    const name = file.name.split(".").slice(0, -1).join(".")
    const backup = importBackup(
      getLocalStorage<OCDocuments>("Documents"),
      name,
      content,
    )
    if (!backup) {
      showFailureMessage(`הקובץ "${file.name}" אינו גיבוי תקין של מסמך.`)
      return
    }
    const { documents, added, isWhole } = backup
    if (added.length > 0) {
      setDocuments(documents)
    }
    if (isWhole) {
      showSuccessMessage(
        added.length === 0
          ? "כל המסמכים שבגיבוי כבר נמצאים כאן."
          : added.length === 1
            ? `נוסף מסמך אחד מהגיבוי: "${added[0]}"`
            : `נוספו ${added.length} מסמכים מהגיבוי.`,
      )
    } else if (added.length === 0) {
      showSuccessMessage(`המסמך "${name}" כבר נמצא כאן.`)
    } else if (added[0] !== name) {
      showSuccessMessage(
        `כבר יש כאן מסמך אחר בשם "${name}", ולכן זה שבקובץ נוסף בשם "${added[0]}".`,
      )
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
    // Whatever else was saved there by mistake isn't shown, and stays saved.
    return Object.keys(documents)
      .filter((name) => !isSavedByMistake(documents[name]))
      .sort((a, b) => lastEdited(b) - lastEdited(a))
  }, [documents])
  const theme = useMantineTheme()
  const typeName = (name: string) =>
    templates[documents[name].type]?.name ??
    (typeof documents[name].type === "string" ? UNKNOWN_FORMAT : NOT_DOCUMENT)
  // Every type of document has a color of its own.
  const typeColor = (name: string) => {
    const color = templates[documents[name].type]?.color
    return color && getThemeColor(color, theme)
  }
  const query = search.trim()
  const shownNames = names.filter(
    (name) => name.includes(query) || typeName(name).includes(query),
  )

  return (
    <Container wide>
      <div className="page-header">
        <h1>מסמכים</h1>
        <Button
          size="md"
          onClick={() => openNewDocument()}
          leftSection={<Icon icon="plus" />}
        >
          מסמך חדש
        </Button>
      </div>
      <StartRow documents={documents} />
      {names.length === 0 ? (
        <div className="empty">
          <SyncStatus />
          <h2>עדיין אין כאן מסמכים</h2>
          <p>
            באתר תוכלו לכתוב מסמכים בצורה נוחה והוא יעזור לכם לייצר אותם עם
            כתיבה צבאית נכונה. בחרו למעלה סוג של מסמך, או קראו קודם את{" "}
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
          <SyncStatus />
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
