import {
  ActionIcon,
  Alert,
  Anchor,
  Button,
  Checkbox,
  Flex,
  Box,
  Loader,
  Menu,
  Select,
  Switch,
  TagsInput,
  TextInput,
  Tooltip,
} from "@mantine/core"
import { DatePickerInput } from "@mantine/dates"
import { modals } from "@mantine/modals"
import { useEffect, useState, useRef } from "react"
import { useNavigate, useParams } from "react-router-dom"
import Container from "../components/Container"
import FontAwesome from "../components/FontAwesome"
import { useLocalStorage } from "../hooks"
import { OCDocument, OCDocuments } from "../models"
import { downloadBlob, downloadJson } from "../utilities"
import { Settings } from "./SettingsPage"
import { compileDocument, TEMPLATE_GROUPS } from "../typst"
import { useOs } from "@mantine/hooks"
import ParameterEditor from "../components/ParameterEditor"
import { getTemplates, getTemplatesByGroup } from "./DocumentsPage"
import SettingsEditor from "../components/SettingsEditor"
import { showFailureMessage } from "../ui-utilities"
import { getPeople, findPersonListErrors } from "../validators"




const RenameDocumentModal = ({ documentName }: { documentName: string }) => {
  const [name, setName] = useState(documentName)
  const [documents, setDocuments] = useLocalStorage<OCDocuments>({
    key: "Documents",
    defaultValue: {},
  })
  const navigate = useNavigate()

  const submit = () => {
    const newDocuments = {
      ...documents,
      [name]: {
        ...documents[documentName],
        modificationDate: new Date().toString(),
      },
    }
    delete newDocuments[documentName]
    setDocuments(newDocuments)
    navigate(`/documents/${name}`)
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
        leftSection={<FontAwesome icon="file-lines" />}
      />
      <Button
        fullWidth
        mt="xs"
        leftSection={<FontAwesome icon="floppy-disk" />}
        onClick={submit}
        disabled={name === "" || documents[name] !== undefined}
      >
        שמירה
      </Button>
    </>
  )
}

const DocumentPage = () => {
  const [initializingTypst] = useLocalStorage<boolean>({
    key: "Initializing Typst",
    defaultValue: true,
  })
  const [compiling, setCompiling] = useState(false)
  const { document: documentName } = useParams()
  const [documents, setDocuments] = useLocalStorage<OCDocuments>({
    key: "Documents",
    defaultValue: {},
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
  const [previewSvg, setPreviewSvg] = useState<string | null>(null)
  const [invertColors, setInvertColors] = useLocalStorage<boolean>({
    key: "Invert Preview Colors",
    defaultValue: false,
  })
  const [zoom, setZoom] = useLocalStorage<number>({
    key: "Preview Zoom",
    defaultValue: 100,
  })
  const os = useOs()

  const previewContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = previewContainerRef.current
    if (!container) return

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        const delta = e.deltaY > 0 ? -10 : 10
        setZoom(z => Math.max(20, Math.min(z + delta, 300)))
      }
    }

    container.addEventListener("wheel", handleWheel, { passive: false })
    return () => container.removeEventListener("wheel", handleWheel)
  }, [setZoom, previewSvg])

  const document = documents[documentName!]

  useEffect(() => {
    if (!document) {
      showFailureMessage(`המסמך "${documentName}" לא קיים!`)
      navigate("/documents")
    }
  }, [document])

  if (!document) {
    return <></>
  }

  // Backwards compatibility with string da's.
  if (typeof document.da === "string") {
    document.da = (document.da as string).split(",").map((x) => x.trim())
  }

  if (!documentName || !document) {
    useEffect(() => navigate("/documents"), [])
    return <></>
  }

  const people = getPeople(documents).filter(
    (x) => !(document.da ?? []).concat(document.to ?? []).includes(x),
  )

  const updateDocument = (newDocument: OCDocument) => {
    setDocuments({
      ...documents,
      [documentName!]: {
        ...newDocument,
        modificationDate: new Date().toString(),
      },
    })
  }

  const compile = async () => {
    setCompiling(true)
    try {
      const result = await compileDocument(document)
      if (result) {
        const blob = new Blob([result], {
          type: "application/pdf",
        })
        downloadBlob(
          blob,
          documentName +
            (settings.fullName ? " - " + settings.fullName : "") +
            ".pdf",
        )
      }
    } finally {
      setCompiling(false)
    }
  }

  const renderingRef = useRef(false)
  const nextDocRef = useRef(document)

  useEffect(() => {
    nextDocRef.current = document
    if (!showPreview) return

    const triggerRender = async () => {
      if (renderingRef.current) return
      if (!window.typstCompiler || !window.typstRenderer) {
        setTimeout(triggerRender, 500)
        return
      }

      renderingRef.current = true
      let timeoutId: any = null

      while (true) {
        const docToRender = nextDocRef.current
        
        if (!timeoutId) {
          timeoutId = setTimeout(() => {
            setPreviewSvg(null)
          }, 2000)
        }

        try {
          const result = await compileDocument(docToRender, "vector")
          if (result) {
            const svg = await window.typstRenderer!.renderSvg({ format: "vector", artifactContent: result })
            if (timeoutId) {
              clearTimeout(timeoutId)
              timeoutId = null
            }
            setPreviewSvg(svg)
          }
        } catch (e) {
          console.error("Failed to render SVG", e)
          if (timeoutId) {
            clearTimeout(timeoutId)
            timeoutId = null
          }
        }
        
        if (nextDocRef.current === docToRender) break
      }
      
      if (timeoutId) {
        clearTimeout(timeoutId)
      }
      renderingRef.current = false
    }

    triggerRender()
  }, [document, showPreview])

  const download = () => downloadJson(document, documentName + ".json")

  const rename = () => {
    modals.open({
      title: "שינוי שם המסמך",
      children: <RenameDocumentModal documentName={documentName} />,
    })
  }

  const duplicate = () => {
    modals.openConfirmModal({
      title: "אנא וודאו את פעולתכם",
      children: `האם אתם בטוחים שברצונכם לשכפל את "${documentName}"?`,
      labels: { confirm: "אישור", cancel: "ביטול" },
      onConfirm: () => {
        documents["עותק של " + documentName] = { ...documents[documentName] }
        setDocuments(documents)
        navigate(`/documents/עותק של ${documentName}`)
      },
    })
  }

  const deleteDocument = () =>
    modals.openConfirmModal({
      title: "אנא וודאו את פעולתכם",
      children: `האם אתם בטוחים שברצונכם למחוק את "${documentName}"?`,
      labels: { confirm: "אישור", cancel: "ביטול" },
      confirmProps: { color: "red" },
      onConfirm: () => {
        navigate("/documents")
        delete documents[documentName!]
        setDocuments(documents)
      },
    })

  const templates = getTemplates()
  const templatesByGroup = getTemplatesByGroup()

  return (
    <>
      <h2
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 10,
        }}
      >
        {documentName}
        <ActionIcon.Group mr="xs">
          <Tooltip label="ייצוא PDF (לא ניתן לערוך אותו בצורה נוחה לאחר הורדה, כמובן אפשר להמשיך לערוך באתר)">
            <ActionIcon
              size="lg"
              color="green"
              variant="light"
              onClick={compile}
              loading={initializingTypst || compiling}
            >
              <FontAwesome icon="download" />
            </ActionIcon>
          </Tooltip>
          <Menu shadow="md" width={200}>
            <Menu.Target>
              <Tooltip label="פעולות">
                <ActionIcon size="lg" variant="light">
                  <FontAwesome icon="ellipsis" />
                </ActionIcon>
              </Tooltip>
            </Menu.Target>

            <Menu.Dropdown>
              {templates[document.type].buttons?.map((button, buttonIndex) => (
                <Menu.Item
                  key={buttonIndex}
                  onClick={() =>
                    button.onClick(
                      JSON.parse(JSON.stringify(document.parameters ?? {})),
                    )
                  }
                  leftSection={<FontAwesome icon={button.icon} />}
                >
                  {button.label}
                </Menu.Item>
              ))}
              <Menu.Item
                leftSection={<FontAwesome icon="file-lines" />}
                onClick={download}
              >
                הורדת גיבוי
              </Menu.Item>
              <Menu.Item
                leftSection={<FontAwesome icon="pen" />}
                onClick={rename}
              >
                שינוי שם
              </Menu.Item>
              <Menu.Item
                leftSection={<FontAwesome icon="copy" />}
                onClick={duplicate}
              >
                שכפול
              </Menu.Item>
              <Menu.Item
                leftSection={<FontAwesome icon="trash" />}
                color="red"
                onClick={deleteDocument}
              >
                מחיקה
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </ActionIcon.Group>
      </h2>
      {document.type !== undefined && (
        <Flex
          className="document-layout"
          direction={{ base: "column", lg: "row" }}
          align={{ base: "center", lg: "flex-start" }}
          justify={{ base: "flex-start", lg: "center" }}
          gap="md"
          w="100%"
          px={{ base: "sm", lg: 40 }}
          style={{ flexGrow: 1, boxSizing: "border-box" }}
        >
          <Container className="document-col" withPadding style={{ width: 700 }}>
            <Select
            leftSection={<FontAwesome icon="file-lines" />}
            value={document.type}
            onChange={(v) => updateDocument({ ...document, type: v ?? "work" })}
            data={TEMPLATE_GROUPS.map((group) => ({
              group,
              items: templatesByGroup[group]
                .sort((a, b) =>
                  templates[a].name.localeCompare(templates[b].name),
                )
                .map((item) => ({ label: templates[item].name, value: item })),
            }))}
            label="סוג"
          />
          <TextInput
            mt="xs"
            label="הנדון"
            leftSection={<FontAwesome icon="pencil" />}
            value={document?.title ?? ""}
            onChange={(e) => {
              const title = e.currentTarget.value
              updateDocument({ ...document, title })
            }}
            error={document.title?.endsWith(".") ? "אין בסוף הנדון נקודה" : ""}
          />
          <Select
            mt="xs"
            label="רמת סיווג"
            leftSection={<FontAwesome icon="user-secret" />}
            value={document.secretness ?? 'בלמ"ס'}
            onChange={(secretness) => {
              updateDocument({ ...document, secretness: secretness ?? 'בלמ"ס' })
            }}
            data={['בלמ"ס', "שמור"]}
          />
          <Flex mt="xs" align="end" gap="sm">
            <DatePickerInput
              style={{ flex: 1 }}
              value={document.date ? new Date(document.date) : null}
              onChange={(date) =>
                updateDocument({ ...document, date: date?.toISOString() })
              }
              label="תאריך"
              leftSection={<FontAwesome icon="calendar" />}
              highlightToday
              clearable
            />
            <Flex h={36} align="center">
              <Checkbox
                label="אחרי שקיעה"
                checked={document.afterSunset ?? false}
                onChange={(e) =>
                  updateDocument({ ...document, afterSunset: e.currentTarget.checked })
                }
              />
            </Flex>
          </Flex>
          <Tooltip label="נמענים לפעולה">
            <TagsInput
              mt="xs"
              label="אל"
              placeholder="בה״ד 1 - מגמת נחשון - גדוד ארז - מ״פ גולן - סרן ישראל ישראלי"
              leftSection={<FontAwesome icon="at" />}
              value={document?.to ?? []}
              onChange={(to) => updateDocument({ ...document, to })}
              data={people}
              error={findPersonListErrors(document.to ?? [])}
            />
          </Tooltip>
          <Tooltip label="נמענים לידיעה">
            <TagsInput
              my="xs"
              label="דע (לחצו על אנטר כדי להוסיף)"
              placeholder="בה״ד 1 - מגמת נחשון - גדוד ארז - מפקדת צוות 16 - סגן ישראלה ישראלית"
              leftSection={<FontAwesome icon="at" />}
              value={document?.da ?? []}
              onChange={(da) => updateDocument({ ...document, da })}
              data={people}
              error={findPersonListErrors(document.da ?? [])}
            />
          </Tooltip>
          <Switch
            mt="xs"
            label="מיועד לאזרחים?"
            checked={document.forCivillians ?? false}
            onChange={(e) =>
              updateDocument({
                ...document,
                forCivillians: e.currentTarget.checked,
              })
            }
          />
          {templates[document.type].parameters.map((p, pIndex) => (
            <ParameterEditor
              key={pIndex}
              p={p}
              isTutorial={isTutorial}
              value={(document?.parameters ?? {})[p.name] ?? ""}
              onChange={(value) => {
                updateDocument({
                  ...document,
                  parameters: {
                    ...document.parameters,
                    [p.name]: value,
                  },
                })
              }}
            />
          ))}
          {!settings.fullName && (
            <Alert
              mt="xs"
              icon={<FontAwesome icon="exclamation" />}
              color="red"
            >
              יש למלא שם מלא{" "}
              <Anchor
                style={{ fontSize: "inherit" }}
                href="/settings"
                onClick={(e) => {
                  e.preventDefault()
                  navigate("/settings")
                }}
              >
                בהגדרות
              </Anchor>{" "}
              כדי שיופיע במסמכים!
            </Alert>
          )}
          {settings.signature === undefined && (
            <Alert
              mt="xs"
              icon={<FontAwesome icon="exclamation" />}
              color="red"
            >
              יש להעלות חתימה{" "}
              <Anchor
                style={{ fontSize: "inherit" }}
                href="/settings"
                onClick={(e) => {
                  e.preventDefault()
                  navigate("/settings")
                }}
              >
                בהגדרות
              </Anchor>{" "}
              כדי שתופיע במסמכים!
            </Alert>
          )}
          <Switch
            mt="xs"
            label="עריכת הגדרות מיוחדות (שינויים מההגדרות הכלליות למסמך הספציפי)"
            checked={document.overrideSettings ?? false}
            onChange={(e) =>
              updateDocument({
                ...document,
                overrideSettings: e.currentTarget.checked,
              })
            }
          />
          {document.overrideSettings && (
            <SettingsEditor
              globalSettings={settings}
              setGlobalSettings={setGlobalSettings}
              settings={document.settings ?? {}}
              setSettings={(newSettings) =>
                updateDocument({ ...document, settings: newSettings })
              }
            />
          )}
          </Container>
          {showPreview && (
            <Box
              className="document-col"
              flex={1}
              w={{ base: "100%", lg: "auto" }}
              style={{
                maxWidth: 1200,
                paddingRight: 40,
                paddingLeft: 40,
                paddingBottom: 20,
              }}
            >
              <div style={{ textAlign: "center" }}>
                <h2 style={{ textAlign: "center" }}>תצוגה מקדימה</h2>
                <Flex justify="center" align="center" mb="md" gap="md">
                  <Switch
                    label="מצב לילה"
                    checked={invertColors}
                    onChange={(e) => setInvertColors(e.currentTarget.checked)}
                  />
                  <ActionIcon.Group>
                    <ActionIcon variant="default" onClick={() => setZoom(z => Math.max(z - 10, 20))}>
                      <FontAwesome icon="minus" />
                    </ActionIcon>
                    <Box px="sm" style={{ display: 'flex', alignItems: 'center', borderTop: '1px solid var(--mantine-color-default-border)', borderBottom: '1px solid var(--mantine-color-default-border)', backgroundColor: 'var(--mantine-color-default)' }}>
                      {zoom}%
                    </Box>
                    <ActionIcon variant="default" onClick={() => setZoom(z => Math.min(z + 10, 300))}>
                      <FontAwesome icon="plus" />
                    </ActionIcon>
                  </ActionIcon.Group>
                </Flex>
                {(os === "ios" || os === "undetermined") && (
                  <p style={{ textAlign: "center" }}>
                    התצוגה המקדימה באייפונים ואייפדים מציגה רק את העמוד הראשון.
                  </p>
                )}
                {previewSvg === null ? (
                  <Loader mt="xs" />
                ) : (
                  <div
                    ref={previewContainerRef}
                    style={{
                      marginTop: 10,
                      width: "100%",
                      maxHeight: "80vh",
                      overflow: "auto",
                      backgroundColor: "var(--mantine-color-default-hover)",
                      padding: "20px 10px",
                      borderRadius: 10,
                      boxSizing: "border-box",
                    }}
                  >
                    <div
                      style={{
                        width: `${zoom}%`,
                        margin: "0 auto",
                        filter: invertColors ? "invert(1) hue-rotate(180deg)" : "none",
                      }}
                      dangerouslySetInnerHTML={{
                        __html: `<style>.preview-svg-container svg { width: 100% !important; height: auto !important; display: block; background-color: white; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.1)); border: 1px solid var(--mantine-color-default-border); margin-bottom: 20px; }\n.preview-svg-container svg:last-child { margin-bottom: 0; }</style><div class="preview-svg-container">${previewSvg}</div>`
                      }}
                    />
                  </div>
                )}
              </div>
            </Box>
          )}
        </Flex>
      )}
    </>
  )
}

export default DocumentPage
