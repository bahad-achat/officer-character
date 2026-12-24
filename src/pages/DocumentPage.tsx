import {
  ActionIcon,
  Alert,
  Anchor,
  Button,
  Checkbox,
  Menu,
  SegmentedControl,
  Select,
  Switch,
  TextInput,
} from "@mantine/core"
import { DatePickerInput } from "@mantine/dates"
import { useMediaQuery } from "@mantine/hooks"
import { modals } from "@mantine/modals"
import type { Editor } from "@tiptap/react"
import {
  ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
  useEffect,
} from "react"
import { Link, Navigate, useNavigate, useParams } from "react-router-dom"
import { useSyncStatus } from "../sync/autoSync"
import Container from "../components/Container"
import Icon from "../components/Icon"
import DocumentParts from "../components/DocumentParts"
import FormSection from "../components/FormSection"
import { FormEditorContext } from "../components/ParameterEditor"
import { EditorRibbon } from "../components/TypstEditor"
import Preview from "../components/Preview"
import RecipientsInput from "../components/RecipientsInput"
import SettingsEditor from "../components/SettingsEditor"
import {
  getLocalStorage,
  setLocalStorage,
  useLocalStorage,
  useSaveFailed,
} from "../hooks"
import { isSavedByMistake, OCDocument, OCDocuments } from "../models"
import { flushDeferred } from "../deferred"
import { setIn } from "../pageFields"
import { deleteSnapshot } from "../previewCache"
import { useStartRowMemory } from "../startRow"
import { isKeptInGoogle, useOpenDocument } from "../sync/state"
import { addFirstItems } from "../pageItems"
import { getTemplates, getTemplatesByGroup } from "../templateRegistry"
import {
  compilePdf,
  TEMPLATE_GROUPS,
  TemplateParameter,
  typstReady,
} from "../typst"
import { showFailureMessage } from "../ui-utilities"
import { downloadBlob, downloadJson } from "../utilities"
import { getPeople, findPersonListErrors } from "../validators"
import { loadWordExport, WORD_EXTENSION } from "../word"
import { Settings } from "./SettingsPage"

const SAVE_DELAY_MS = 300
const FIND_KEY = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘F" : "Ctrl+F"
const NO_PARAMETERS: TemplateParameter[] = []

const RenameDocumentModal = ({ documentName }: { documentName: string }) => {
  const [name, setName] = useState(documentName)
  const [documents, setDocuments] = useLocalStorage<OCDocuments>({
    key: "Documents",
    defaultValue: {},
  })
  const navigate = useNavigate()

  const exists = name !== documentName && documents[name] !== undefined
  const disabled = name.trim() === "" || documents[name] !== undefined

  const submit = () => {
    if (disabled) {
      return
    }
    const newDocuments = {
      ...documents,
      [name]: {
        ...documents[documentName],
        modificationDate: new Date().toString(),
      },
    }
    delete newDocuments[documentName]
    setDocuments(newDocuments)
    deleteSnapshot(documentName)
    navigate(`/documents/${encodeURIComponent(name)}`)
    modals.closeAll()
  }

  return (
    <>
      <TextInput
        data-autofocus
        value={name}
        onChange={(e) => setName(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault()
            submit()
          }
        }}
        label="שם"
        error={exists ? "מסמך עם שם כזה כבר קיים" : undefined}
        leftSection={<Icon icon="file-lines" />}
      />
      <Button
        fullWidth
        mt="md"
        leftSection={<Icon icon="floppy-disk" />}
        onClick={submit}
        disabled={disabled}
      >
        שמירה
      </Button>
    </>
  )
}

const MissingSetting = ({ children }: { children: ReactNode }) => (
  <Alert icon={<Icon icon="exclamation" />} color="red">
    {children}{" "}
    <Anchor component={Link} to="/settings" fz="inherit">
      להגדרות
    </Anchor>
  </Alert>
)

const DocumentEditor = ({ documentName }: { documentName: string }) => {
  const [exporting, setExporting] = useState<"pdf" | "word">()
  const [documents, setDocuments] = useLocalStorage<OCDocuments>({
    key: "Documents",
    defaultValue: {},
    saveDelay: SAVE_DELAY_MS,
  })
  const navigate = useNavigate()
  const [settings, setGlobalSettings] = useLocalStorage<Settings>({
    key: "Settings",
    defaultValue: {},
  })
  const [isTutorial] = useLocalStorage<boolean>({
    key: "Is Tutorial",
    defaultValue: true,
  })
  const [showPreview] = useLocalStorage<boolean>({
    key: "Show Preview",
    defaultValue: true,
  })
  const [openEditors, setOpenEditors] = useState<Editor[]>([])
  const [focusedEditor, setFormEditor] = useState<Editor | null>(null)
  // When there is only one text, it's clear which one the buttons are for.
  const formEditor =
    openEditors.find((editor) => editor === focusedEditor) ??
    (openEditors.length === 1 ? openEditors[0] : null)
  const formEditors = useMemo(
    () => ({
      onFocus: setFormEditor,
      onOpen: (editor: Editor) => {
        setOpenEditors((editors) => [...editors, editor])
        return () =>
          setOpenEditors((editors) =>
            editors.filter((other) => other !== editor),
          )
      },
    }),
    [],
  )
  const saveFailed = useSaveFailed()
  const sync = useSyncStatus()
  const isSmall = useMediaQuery("(max-width: 62em)", false, {
    getInitialValueInEffect: false,
  })
  const [savedView, setView] = useLocalStorage<string>({
    key: "Editor View",
    defaultValue: "both",
  })
  // Small screens only have room for one of them, and like any word processor
  // they open on the page.
  const view = !showPreview
    ? "form"
    : isSmall && savedView === "both"
      ? "page"
      : savedView
  const previewColumn = useRef<HTMLDivElement>(null)
  // The search in the pages can also be opened from the menu.
  const [findRequest, setFindRequest] = useState(0)

  const templates = useMemo(getTemplates, [])
  const typeOptions = useMemo(() => {
    const templatesByGroup = getTemplatesByGroup()
    return TEMPLATE_GROUPS.map((group) => ({
      group,
      items: (templatesByGroup[group] ?? [])
        .sort((a, b) => templates[a].name.localeCompare(templates[b].name))
        .map((item) => ({ label: templates[item].name, value: item })),
    }))
  }, [])

  // It may be deleted while it's open, in another tab or on another computer.
  const existing: OCDocument | undefined = documents[documentName]
  const lastDocument = useRef(existing)
  lastDocument.current = existing ?? lastDocument.current
  const document = lastDocument.current!
  useOpenDocument(documentName)

  // The main page starts with the kinds of the latest documents, and this one
  // becomes the latest when it's changed.
  const [openedDate] = useState(document.modificationDate)
  const isChanged = document.modificationDate !== openedDate
  useStartRowMemory(documents, `${document.type} ${isChanged}`)

  // Always holds the latest documents, so that updateDocument never changes
  // and several fields can be updated before the next render.
  const latestDocuments = useRef(documents)
  latestDocuments.current = documents
  const updateDocument = useCallback(
    (
      getChanges: (current: OCDocument) => Partial<OCDocument>,
      isDefault?: boolean,
    ) => {
      const current = latestDocuments.current[documentName]
      if (!current) {
        return
      }
      const changes = getChanges(current)
      const { onChange } = templates[current.type] ?? {}
      if (onChange && changes.parameters && !isDefault) {
        changes.parameters = onChange(
          current.parameters ?? {},
          changes.parameters,
        )
      }
      const newDocuments = {
        ...latestDocuments.current,
        [documentName]: {
          ...current,
          ...changes,
          // Opening a document fills in defaults, which isn't working on it.
          modificationDate: isDefault
            ? current.modificationDate
            : new Date().toISOString(),
        },
      }
      latestDocuments.current = newDocuments
      setDocuments(newDocuments)
    },
    [documentName, templates],
  )
  const update = (changes: Partial<OCDocument>) => updateDocument(() => changes)
  const updateParameter = useCallback(
    (name: string, value: any, isDefault?: boolean) =>
      updateDocument(
        ({ parameters }) => ({ parameters: { ...parameters, [name]: value } }),
        isDefault,
      ),
    [updateDocument],
  )

  const updateParameterAt = useCallback(
    (path: (string | number)[], value: any) =>
      updateDocument(({ parameters }) => ({
        parameters: setIn(parameters, path, value),
      })),
    [updateDocument],
  )

  // The form fills these in, and without it the page needs them as well.
  const templateParameters =
    templates[document.type]?.parameters ?? NO_PARAMETERS
  useEffect(() => {
    if (view !== "page") {
      return
    }
    const { parameters } = latestDocuments.current[documentName]
    const filled = addFirstItems(templateParameters, parameters)
    if (filled !== parameters && Object.keys(filled).length > 0) {
      updateDocument(() => ({ parameters: filled }), true)
    }
  }, [view, document.type])

  // Everything is saved already, so the browser shouldn't offer to save a file.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.altKey &&
        ["s", "ד"].includes(e.key.toLowerCase())
      ) {
        e.preventDefault()
        flushDeferred()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  // Goes over all of the documents, so it only runs when the recipients change.
  const people = useMemo(
    () =>
      getPeople(documents).filter(
        (x) => !(document.da ?? []).concat(document.to ?? []).includes(x),
      ),
    [document.da, document.to],
  )

  const exportFileName =
    documentName + (settings.fullName ? " - " + settings.fullName : "")

  const exportPdf = async () => {
    setExporting("pdf")
    try {
      await typstReady
      const pdf = await compilePdf(latestDocuments.current[documentName])
      if (pdf) {
        downloadBlob(
          new Blob([pdf], { type: "application/pdf" }),
          exportFileName + ".pdf",
        )
      }
    } finally {
      setExporting(undefined)
    }
  }

  const exportWord = async () => {
    setExporting("word")
    try {
      await typstReady
      const { exportToWord } = await loadWordExport()
      const blob = await exportToWord(latestDocuments.current[documentName])
      if (blob) {
        downloadBlob(blob, exportFileName + WORD_EXTENSION)
      }
    } catch (e) {
      console.error("Failed to export to Word", e)
      showFailureMessage("ייצוא המסמך ל-Word נכשל, אנא נסו שנית.")
    } finally {
      setExporting(undefined)
    }
  }

  const download = () => downloadJson(document, documentName + ".json")

  const rename = () => {
    modals.open({
      title: "שינוי שם המסמך",
      children: <RenameDocumentModal documentName={documentName} />,
    })
  }

  const duplicate = () => {
    let name = "עותק של " + documentName
    for (let i = 2; documents[name] !== undefined; i++) {
      name = `עותק של ${documentName} (${i})`
    }
    setDocuments({
      ...documents,
      [name]: {
        ...structuredClone(document),
        modificationDate: new Date().toISOString(),
      },
    })
    navigate(`/documents/${encodeURIComponent(name)}`)
  }

  const deleteDocument = () =>
    modals.openConfirmModal({
      title: "מחיקת המסמך",
      children: `למחוק את "${documentName}"? אי אפשר לשחזר אותו לאחר המחיקה.`,
      labels: { confirm: "מחיקה", cancel: "ביטול" },
      confirmProps: { color: "red" },
      onConfirm: () => {
        navigate("/")
        const newDocuments = { ...latestDocuments.current }
        delete newDocuments[documentName]
        setDocuments(newDocuments)
        deleteSnapshot(documentName)
      },
    })

  const template = templates[document.type]
  const keptInGoogle =
    document.keepInGoogle ??
    (isKeptInGoogle(document) && !sync.notSaved.includes(documentName))

  if (!existing) {
    return <MissingDocument name={documentName} />
  }

  return (
    <div className="editor" data-view={view}>
      <div className="editor-bar">
        <ActionIcon component={Link} to="/" aria-label="חזרה למסמכים">
          <Icon icon="arrow-right" />
        </ActionIcon>
        <h1 title={documentName}>{documentName}</h1>
        <span className="save-status" data-failed={saveFailed || undefined}>
          <Icon icon={saveFailed ? "exclamation" : "check"} size={16} />
          <span>{saveFailed ? "לא נשמר" : "נשמר אוטומטית"}</span>
        </span>
        {showPreview && (
          <SegmentedControl
            className="editor-views"
            aria-label="מה להציג"
            value={view}
            onChange={setView}
            data={[
              { value: "form", label: "טופס" },
              ...(isSmall ? [] : [{ value: "both", label: "שניהם" }]),
              { value: "page", label: "דף" },
            ]}
          />
        )}
        <div className="editor-actions">
          <Button
            onClick={exportPdf}
            loading={exporting === "pdf"}
            leftSection={<Icon icon="download" />}
            title="הורדת המסמך כ-PDF"
          >
            PDF
          </Button>
          <Button
            variant="default"
            onClick={exportWord}
            loading={exporting === "word"}
            leftSection={<Icon icon="file-word" />}
            title="הורדת המסמך כקובץ Word שאפשר לערוך. העיצוב עשוי להיות מעט שונה מה-PDF"
          >
            Word
          </Button>
        </div>
        <Menu width={200}>
          <Menu.Target>
            <ActionIcon aria-label="פעולות נוספות">
              <Icon icon="ellipsis" />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            {template?.buttons?.map((button, buttonIndex) => (
              <Menu.Item
                key={buttonIndex}
                onClick={() =>
                  button.onClick(
                    JSON.parse(JSON.stringify(document.parameters ?? {})),
                  )
                }
                leftSection={<Icon icon={button.icon} />}
              >
                {button.label}
              </Menu.Item>
            ))}
            {view !== "form" && (
              <Menu.Item
                leftSection={<Icon icon="search" />}
                rightSection={<span className="menu-note">{FIND_KEY}</span>}
                onClick={() => setFindRequest((count) => count + 1)}
              >
                חיפוש במסמך
              </Menu.Item>
            )}
            <Menu.Item leftSection={<Icon icon="pen" />} onClick={rename}>
              שינוי שם
            </Menu.Item>
            <Menu.Item leftSection={<Icon icon="copy" />} onClick={duplicate}>
              שכפול
            </Menu.Item>
            <Menu.Item
              leftSection={<Icon icon="file-lines" />}
              onClick={download}
            >
              הורדת גיבוי
            </Menu.Item>
            {sync.user && (
              <Menu.Item
                leftSection={<Icon icon="google" />}
                rightSection={keptInGoogle && <Icon icon="check" size={16} />}
                onClick={() => update({ keepInGoogle: !keptInGoogle })}
              >
                {keptInGoogle ? "נשמר ב-Google" : "לא נשמר ב-Google"}
              </Menu.Item>
            )}
            <Menu.Divider />
            <Menu.Item
              leftSection={<Icon icon="trash" />}
              color="red"
              onClick={deleteDocument}
            >
              מחיקה
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </div>

      <div className="editor-columns">
        <div className="editor-column editor-form">
          {/* A form that isn't shown doesn't need to follow every letter. */}
          {view !== "page" && (
            <FormEditorContext.Provider value={formEditors}>
              <div className="form-ribbon">
                <div
                  className="ribbon-tools"
                  data-disabled={!formEditor || undefined}
                >
                  <EditorRibbon editor={formEditor} />
                </div>
              </div>
              <div
                className="editor-form-content"
                onFocus={(e) => {
                  // These texts have no formatting.
                  if (e.target.matches("input, textarea")) {
                    setFormEditor(null)
                  }
                }}
              >
                <FormSection title="פרטי המסמך">
                  <div className="field-row">
                    <Select
                      value={document.type}
                      onChange={(type) => update({ type: type ?? "work" })}
                      data={typeOptions}
                      label="סוג"
                      allowDeselect={false}
                      searchable
                      nothingFoundMessage="אין סוג מסמך כזה"
                    />
                    <Select
                      label="רמת סיווג"
                      value={document.secretness ?? 'בלמ"ס'}
                      onChange={(secretness) =>
                        update({ secretness: secretness ?? 'בלמ"ס' })
                      }
                      data={['בלמ"ס', "שמור"]}
                      allowDeselect={false}
                    />
                  </div>
                  <TextInput
                    label="הנדון"
                    value={document.title ?? ""}
                    onChange={(e) => update({ title: e.currentTarget.value })}
                    error={
                      document.title?.endsWith(".")
                        ? "אין בסוף הנדון נקודה"
                        : ""
                    }
                  />
                  <div className="field-row">
                    <DatePickerInput
                      value={document.date ? new Date(document.date) : null}
                      onChange={(date) => update({ date: date?.toISOString() })}
                      label="תאריך"
                      placeholder="בחירת תאריך"
                      valueFormat="D [ב]MMMM YYYY"
                      highlightToday
                      clearable
                    />
                    <Checkbox
                      className="field-aligned"
                      label="אחרי שקיעה"
                      checked={document.afterSunset ?? false}
                      onChange={(e) =>
                        update({ afterSunset: e.currentTarget.checked })
                      }
                    />
                  </div>
                  <Switch
                    label="מיועד לאזרחים"
                    checked={document.forCivillians ?? false}
                    onChange={(e) =>
                      update({ forCivillians: e.currentTarget.checked })
                    }
                  />
                </FormSection>

                <FormSection title="נמענים">
                  <RecipientsInput
                    label="אל (נמענים לפעולה)"
                    placeholder={
                      document.to?.length
                        ? undefined
                        : "בה״ד 1 - מגמת נחשון - גדוד ארז - מ״פ גולן - סרן ישראל ישראלי"
                    }
                    value={document.to ?? []}
                    onChange={(to) => update({ to })}
                    data={people}
                    error={findPersonListErrors(document.to ?? [])}
                  />
                  <RecipientsInput
                    label="דע (נמענים לידיעה)"
                    description="לחיצה על שם שכבר נוסף פותחת אותו לעריכה"
                    placeholder={
                      document.da?.length
                        ? undefined
                        : "בה״ד 1 - מגמת נחשון - גדוד ארז - מפקדת צוות 16 - סגן ישראלה ישראלית"
                    }
                    value={document.da ?? []}
                    onChange={(da) => update({ da })}
                    data={people}
                    error={findPersonListErrors(document.da ?? [])}
                  />
                </FormSection>

                {template && (
                  <DocumentParts
                    document={document}
                    parameters={template.parameters}
                    isTutorial={isTutorial}
                    updateDocument={updateDocument}
                    updateParameter={updateParameter}
                  />
                )}

                {!settings.fullName && (
                  <MissingSetting>
                    יש למלא שם מלא כדי שיופיע במסמכים.
                  </MissingSetting>
                )}
                {settings.signature === undefined && (
                  <MissingSetting>
                    יש להעלות חתימה כדי שתופיע במסמכים.
                  </MissingSetting>
                )}

                <Switch
                  className="override-settings"
                  label="הגדרות מיוחדות למסמך הזה"
                  description="שינויים מההגדרות הכלליות, שחלים רק על המסמך הזה"
                  checked={document.overrideSettings ?? false}
                  onChange={(e) =>
                    update({ overrideSettings: e.currentTarget.checked })
                  }
                />
                {document.overrideSettings && (
                  <SettingsEditor
                    globalSettings={settings}
                    setGlobalSettings={setGlobalSettings}
                    settings={document.settings ?? {}}
                    setSettings={(newSettings) =>
                      update({ settings: newSettings })
                    }
                  />
                )}
              </div>
            </FormEditorContext.Provider>
          )}
        </div>
        {showPreview && (
          <div className="editor-column editor-preview" ref={previewColumn}>
            <Preview
              name={documentName}
              document={document}
              parameters={templateParameters}
              pageOnly={view === "page"}
              people={people}
              update={update}
              updateParameterAt={updateParameterAt}
              scroller={previewColumn}
              findRequest={findRequest}
            />
          </div>
        )}
      </div>
    </div>
  )
}

const MissingDocument = ({ name }: { name: string }) => {
  useEffect(() => {
    showFailureMessage(`המסמך "${name}" לא קיים!`)
  }, [name])
  return <Navigate to="/" replace />
}

/** A document of a format that a person added in another browser. */
const UnknownFormat = ({ name }: { name: string }) => {
  const navigate = useNavigate()
  const [documents, setDocuments] = useLocalStorage<OCDocuments>({
    key: "Documents",
    defaultValue: {},
  })

  const type: unknown = documents[name]?.type

  const deleteDocument = () =>
    modals.openConfirmModal({
      title: "מחיקת המסמך",
      children: `למחוק את "${name}"? אי אפשר לשחזר אותו לאחר המחיקה.`,
      labels: { confirm: "מחיקה", cancel: "ביטול" },
      confirmProps: { color: "red" },
      onConfirm: () => {
        const rest = { ...documents }
        delete rest[name]
        setDocuments(rest)
        navigate("/")
      },
    })

  return (
    <Container>
      <div className="empty">
        <h2>המסמך "{name}" לא נפתח כאן</h2>
        {typeof type === "string" && type !== "" ? (
          <p>
            הוא נכתב בפורמט "{type}", שלא נמצא בדפדפן הזה. אם הוספתם את הפורמט
            במכשיר אחר, הוסיפו אותו גם כאן ב
            <Anchor component={Link} to="/settings" fz="inherit">
              הגדרות
            </Anchor>
            , והמסמך ייפתח כרגיל. המסמך עצמו שמור ולא השתנה.
          </p>
        ) : (
          <p>
            הוא נוסף מקובץ שאינו גיבוי של מסמך, ולכן אין בו מה להציג. מה שהיה
            בקובץ שמור ולא השתנה: אפשר להוריד אותו, או למחוק אותו מהרשימה.
          </p>
        )}
        <div className="empty-actions">
          <Button component={Link} to="/">
            חזרה למסמכים
          </Button>
          <Button
            variant="default"
            onClick={() => downloadJson(documents[name], name + ".json")}
          >
            הורדת גיבוי
          </Button>
          <Button variant="subtle" color="red" onClick={deleteDocument}>
            מחיקה
          </Button>
        </div>
      </div>
    </Container>
  )
}

const DocumentPage = () => {
  const { document: documentName = "" } = useParams()
  const [status] = useState(() => {
    const documents = getLocalStorage<OCDocuments>("Documents")
    const document = documents[documentName]
    if (isSavedByMistake(document)) {
      return "missing"
    }
    if (!getTemplates()[document.type]) {
      return "unknown"
    }
    // Backwards compatibility with string da's.
    if (typeof document.da === "string") {
      document.da = (document.da as string).split(",").map((x) => x.trim())
      setLocalStorage("Documents", documents)
    }
    return "ready"
  })

  return status === "missing" ? (
    <MissingDocument name={documentName} />
  ) : status === "unknown" ? (
    <UnknownFormat name={documentName} />
  ) : (
    <DocumentEditor documentName={documentName} />
  )
}

// Every document has an editor of its own, so that moving between two documents
// never shows the text of one of them inside the other.
const KeyedDocumentPage = () => {
  const { document } = useParams()
  return <DocumentPage key={document} />
}

export default KeyedDocumentPage
