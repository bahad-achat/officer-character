import {
  Switch,
  TextInput,
  NumberInput,
  Select,
  Button,
  Textarea,
  MultiSelect,
  Group,
  ActionIcon,
  Modal,
  SegmentedControl,
  Collapse,
  Tooltip,
} from "@mantine/core"
import { Dropzone } from "@mantine/dropzone"
import { showSuccessMessage } from "../ui-utilities"
import Icon from "./Icon"
import { Settings } from "../pages/SettingsPage"
import { useState, useEffect } from "react"
import { getDefaultRank, getDefaultJobTitle, getDefaultSenderDetails } from "../models"

const SettingsEditor = ({
  settings,
  setSettings,
  globalSettings,
  setGlobalSettings,
}: {
  settings: Settings
  setSettings: (s: Settings) => void
  globalSettings?: Settings
  setGlobalSettings?: (s: Settings) => void
}) => {
  const [logoModalOpen, setLogoModalOpen] = useState(false)
  const [pendingLogoContent, setPendingLogoContent] = useState("")
  const [pendingLogoExtension, setPendingLogoExtension] = useState("")
  const [pendingLogoName, setPendingLogoName] = useState("")

  useEffect(() => {
    if (settings.preset === undefined && !globalSettings) {
      const customSettings = { ...settings, preset: "custom" }
      setSettings({
        ...settings,
        preset: "custom",
        rank: settings.rank === getDefaultRank(customSettings) ? undefined : (settings.rank || undefined),
        jobTitle: settings.jobTitle === getDefaultJobTitle(customSettings) ? undefined : (settings.jobTitle || undefined),
        senderDetails: settings.senderDetails === getDefaultSenderDetails(customSettings) ? undefined : (settings.senderDetails || undefined),
      })
    }
  }, [settings.preset, globalSettings])

  const handlePresetChange = (preset: string | null) => {
    let newLogos = settings.logos ?? []
    let authorBorder = settings.authorBorder ?? false
    if (preset === "alon") {
      newLogos = ["/alon.png", "/logo.png"]
      authorBorder = false
    } else if (preset === "erez") {
      newLogos = ["/erez.png", "/logo.png"]
      authorBorder = false
    } else if (preset === "brosh") {
      newLogos = ["/brosh.png", "/logo.png"]
      authorBorder = true
    }
    setSettings({ ...settings, preset: preset ?? "custom", logos: newLogos, authorBorder })
  }
  const isDocumentOverride = !!globalSettings
  const isCustom = isDocumentOverride || settings.preset === "custom" || !settings.preset
  const disabledStyles = !isCustom ? { input: { color: 'var(--mantine-color-text)', opacity: 0.7, WebkitTextFillColor: 'var(--mantine-color-text)' } } : undefined

  const handleOverrideCustom = () => {
    if (window.confirm("עריכת התבנית תדרוס טקסט מותאם אישית ששמרת בעבר (אם קיים) ותעתיק את התבנית הנוכחית לעריכה. האם להמשיך?")) {
      setSettings({
        ...settings,
        preset: "custom",
        rank: getDefaultRank(settings),
        jobTitle: getDefaultJobTitle(settings),
        senderDetails: getDefaultSenderDetails(settings),
      })
    }
  }

  const currentPreset = settings.preset ?? "custom"

  const renderPresetLabel = (value: string, label: string) => {
    if (currentPreset === value && value !== "custom") {
      return (
        <Group gap={6} style={{ justifyContent: "center" }} wrap="nowrap">
          <span>{label}</span>
          <Tooltip label="עריכת התבנית (מעבר למותאם אישית)">
            <ActionIcon
              size="xs"
              variant="transparent"
              aria-label="עריכת התבנית"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                handleOverrideCustom()
              }}
            >
              <Icon icon="pen" size={14} />
            </ActionIcon>
          </Tooltip>
        </Group>
      )
    }
    return label
  }

  return (
    <>
      <h3 className="group-title">{isDocumentOverride ? "הגדרות מסמך מיוחדות" : "תבניות ומאפיינים"}</h3>
      {!isDocumentOverride && (
        <div style={{ marginTop: 16 }}>
          <div className="field-label">תבנית גדודית</div>
          <SegmentedControl
            fullWidth
            data={[
              { value: "custom", label: "מותאם אישית" },
              { value: "alon", label: renderPresetLabel("alon", "אלון") },
              { value: "erez", label: renderPresetLabel("erez", "ארז") },
              { value: "brosh", label: renderPresetLabel("brosh", "ברוש") },
            ]}
            value={currentPreset}
            onChange={handlePresetChange}
          />
        </div>
      )}
      <Collapse in={isDocumentOverride || settings.preset !== "custom"}>
        <TextInput
          mt="md"
          label="פלוגה"
          placeholder="גולן"
          value={settings.pluga ?? ""}
          onChange={(e) => {
            setSettings({ ...settings, pluga: e.currentTarget.value })
          }}
        />
      </Collapse>
      <Modal
        opened={logoModalOpen}
        onClose={() => setLogoModalOpen(false)}
        title="העלאת לוגו חדש"
        centered
      >
        <TextInput
          label="שם הלוגו"
          placeholder="חיל הרפואה"
          value={pendingLogoName}
          onChange={(e) => setPendingLogoName(e.currentTarget.value)}
          data-autofocus
        />
        <Button
          fullWidth
          mt="md"
          disabled={!pendingLogoName.trim()}
          onClick={() => {
            const newLogo = {
              id: "logo-" + Date.now(),
              name: pendingLogoName.trim(),
              data: pendingLogoContent,
              extension: pendingLogoExtension,
            }
            
            if (globalSettings && setGlobalSettings) {
              setGlobalSettings({
                ...globalSettings,
                uploadedLogos: [...(globalSettings.uploadedLogos ?? []), newLogo]
              })
            } else {
              setSettings({
                ...settings,
                uploadedLogos: [...(settings.uploadedLogos ?? []), newLogo]
              })
            }
            showSuccessMessage("הלוגו הועלה בהצלחה!")
            setLogoModalOpen(false)
          }}
        >
          אישור
        </Button>
      </Modal>
      <h3 className="group-title">פרטים אישיים</h3>
      <TextInput
        label="שם מלא"
        value={settings.fullName ?? ""}
        onChange={(e) => {
          const fullName = e.currentTarget.value
          setSettings({ ...settings, fullName })
        }}
      />
      <NumberInput
        mt="md"
        label="רוחב חתימה (ברירת המחדל היא 4)"
        value={settings.signatureWidth}
        onChange={(signatureWidth) => {
          if (typeof signatureWidth === "number") {
            setSettings({ ...settings, signatureWidth })
          }
        }}
        min={0}
      />
      <Select
        data={isDocumentOverride ? [{ value: "default", label: "ברירת מחדל" }, { value: "זכר", label: "זכר" }, { value: "נקבה", label: "נקבה" }] : ["זכר", "נקבה"]}
        mt="md"
        label="לשון"
        value={settings.sex ?? (isDocumentOverride ? "default" : "זכר")}
        onChange={(sex) => {
          setSettings({ ...settings, sex: sex === "default" ? undefined : (sex ?? "זכר") })
        }}
      />
      <Dropzone
        mt="md"
        accept={["image/png", "image/jpeg"]}
        className="drop"
        multiple={false}
        onDrop={async (files) => {
          if (files.length === 0) {
            return
          }

          const reader = new FileReader()
          reader.onloadend = () => {
            const content = reader.result!.toString()
            setSettings({
              ...settings,
              signature: content.split(",")[1],
              signatureExtension: files[0].name.split(".").at(-1),
            })
            showSuccessMessage("החתימה הועלתה בהצלחה!")
          }
          reader.readAsDataURL(files[0])
        }}
      >
        {settings.signature !== undefined && (
          <img
            className="signature"
            alt="החתימה הנוכחית"
            src={`data:image/${settings.signatureExtension};base64,${settings.signature}`}
          />
        )}
        <Icon icon="upload" />
        גררו לכאן תמונה של החתימה שלכם או לחצו כדי לבחור
      </Dropzone>
      {settings.signature !== undefined && (
        <Button
          fullWidth
          mt="md"
          color="red"
          variant="light"
          leftSection={<Icon icon="trash" />}
          onClick={() =>
            setSettings({
              ...settings,
              signature: undefined,
              signatureExtension: undefined,
            })
          }
        >
          מחיקת חתימה
        </Button>
      )}
      <TextInput
        mt="md"
        label="דרגה"
        placeholder={isDocumentOverride ? (globalSettings?.rank || getDefaultRank(globalSettings!)) : getDefaultRank(settings)}
        value={isCustom ? (settings.rank ?? "") : getDefaultRank(settings)}
        disabled={!isCustom}
        styles={disabledStyles}
        onChange={(e) => {
          const rank = e.currentTarget.value
          setSettings({ ...settings, rank })
        }}
      />
      <Textarea
        mt="md"
        label="כותרת תפקיד"
        placeholder={isDocumentOverride ? (globalSettings?.jobTitle || getDefaultJobTitle(globalSettings!)) : getDefaultJobTitle(settings)}
        value={isCustom ? (settings.jobTitle ?? "") : getDefaultJobTitle(settings)}
        disabled={!isCustom}
        styles={disabledStyles}
        onChange={(e) => {
          const jobTitle = e.currentTarget.value
          setSettings({ ...settings, jobTitle })
        }}
        rows={2}
      />
      <Textarea
        mt="md"
        label="פרטי מוען"
        placeholder={isDocumentOverride ? (globalSettings?.senderDetails || getDefaultSenderDetails(globalSettings!)) : getDefaultSenderDetails(settings)}
        rows={6}
        value={isCustom ? (settings.senderDetails ?? "") : getDefaultSenderDetails(settings)}
        disabled={!isCustom}
        styles={disabledStyles}
        onChange={(e) => {
          const senderDetails = e.currentTarget.value
          setSettings({ ...settings, senderDetails })
        }}
      />
      <MultiSelect
        mt="md"
        label="לוגואים נבחרים"
        disabled={!isCustom}
        styles={{ pill: { direction: "ltr" } }}
        placeholder="בחרו לוגואים"
        data={[
          { value: "/logo.png", label: 'בה"ד 1' },
          { value: "/alon.png", label: "אלון" },
          { value: "/erez.png", label: "ארז" },
          { value: "/brosh.png", label: "ברוש" },
          ...(globalSettings?.uploadedLogos ?? settings.uploadedLogos ?? []).map(l => ({ value: l.id, label: l.name }))
        ]}
        value={settings.logos ?? []}
        onChange={(logos) => setSettings({ ...settings, logos, preset: "custom" })}
      />
      <Dropzone
        mt="md"
        accept={["image/png", "image/jpeg"]}
        className="drop"
        multiple={false}
        onDrop={async (files) => {
          if (files.length === 0) {
            return
          }

          const reader = new FileReader()
          reader.onloadend = () => {
            const content = reader.result!.toString()
            setPendingLogoContent(content.split(",")[1])
            setPendingLogoExtension(files[0].name.split(".").at(-1) ?? "png")
            setPendingLogoName("")
            setLogoModalOpen(true)
          }
          reader.readAsDataURL(files[0])
        }}
      >
        <Icon icon="upload" />
        גררו לכאן תמונה כדי להעלות לוגו חדש
      </Dropzone>
      {((globalSettings?.uploadedLogos ?? settings.uploadedLogos) ?? []).length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div className="field-label">לוגואים שהועלו</div>
          {((globalSettings?.uploadedLogos ?? settings.uploadedLogos) ?? []).map((logo) => (
            <Group key={logo.id} mt={5}>
              <img
                src={`data:image/${logo.extension};base64,${logo.data}`}
                style={{ height: 30, width: 30, objectFit: 'contain' }}
              />
              <span>{logo.name}</span>
              <ActionIcon
                color="red"
                onClick={() => {
                  if (globalSettings && setGlobalSettings) {
                    setGlobalSettings({
                      ...globalSettings,
                      uploadedLogos: globalSettings.uploadedLogos!.filter(l => l.id !== logo.id),
                      logos: (globalSettings.logos ?? []).filter(l => l !== logo.id)
                    })
                    // Also clean up local setting if it references the logo
                    setSettings({
                      ...settings,
                      logos: (settings.logos ?? []).filter(l => l !== logo.id)
                    })
                  } else {
                    setSettings({
                      ...settings,
                      uploadedLogos: settings.uploadedLogos!.filter(l => l.id !== logo.id),
                      logos: (settings.logos ?? []).filter(l => l !== logo.id)
                    })
                  }
                }}
              >
                <Icon icon="trash" />
              </ActionIcon>
            </Group>
          ))}
        </div>
      )}
      <h3 className="group-title">עיצוב מסמך</h3>
      <TextInput
        mt="md"
        label="ברכת פתיחה"
        description="השאירו ריק כדי להסיר"
        value={settings.greeting ?? ""}
        placeholder={isDocumentOverride ? (globalSettings?.greeting ?? "שלום רב") : "שלום רב"}
        onChange={(e) => {
          setSettings({ ...settings, greeting: e.currentTarget.value || undefined })
        }}
      />
      <TextInput
        mt="md"
        label="סלוגן"
        description="מופיע בתחתית של כל עמוד"
        value={settings.slogan ?? ""}
        placeholder={isDocumentOverride ? (globalSettings?.slogan ?? "") : "למשל ״המשימה בראש. האנשים תמיד״"}
        onChange={(e) => {
          const slogan = e.currentTarget.value
          setSettings({ ...settings, slogan: slogan || undefined })
        }}
      />
      {isDocumentOverride ? (
        <div style={{ marginTop: 16 }}>
          <div className="field-label">
            <Group gap="xs">
              <span>שימוש ב-David CLM</span>
              <Tooltip label="מומלץ להפעיל ב-Mac, לינוקס, או דפדפנים שאינם סטנדרטיים כדי להבטיח תצוגה תקינה של הגופן">
                <div><Icon icon="circle-info" /></div>
              </Tooltip>
            </Group>
          </div>
          <SegmentedControl
            fullWidth
            data={[
              { value: "default", label: "ברירת מחדל" },
              { value: "true", label: "מופעל" },
              { value: "false", label: "כבוי" },
            ]}
            value={settings.useDavidCLM === undefined ? "default" : settings.useDavidCLM ? "true" : "false"}
            onChange={(val) => {
              setSettings({ ...settings, useDavidCLM: val === "default" ? undefined : val === "true" })
            }}
          />
        </div>
      ) : (
        <Switch
          mt="md"
          label={
            <Group gap="xs">
              <span>שימוש ב-David CLM</span>
              <Tooltip
                label="מומלץ להפעיל ב-Mac, לינוקס, או דפדפנים שאינם סטנדרטיים כדי להבטיח תצוגה תקינה של הגופן"
                multiline
                w={220}
                withArrow
              >
                <div><Icon icon="circle-info" /></div>
              </Tooltip>
            </Group>
          }
          checked={settings.useDavidCLM ?? false}
          onChange={(e) =>
            setSettings({ ...settings, useDavidCLM: e.currentTarget.checked })
          }
        />
      )}
      {isDocumentOverride ? (
        <div style={{ marginTop: 16 }}>
          <div className="field-label">מסגרת לפרטי המוען</div>
          <SegmentedControl
            fullWidth
            data={[
              { value: "default", label: "ברירת מחדל" },
              { value: "true", label: "מופעל" },
              { value: "false", label: "כבוי" },
            ]}
            value={settings.authorBorder === undefined ? "default" : settings.authorBorder ? "true" : "false"}
            onChange={(val) => {
              setSettings({ ...settings, authorBorder: val === "default" ? undefined : val === "true", preset: "custom" })
            }}
          />
        </div>
      ) : (
        <Switch
          mt="md"
          label="מסגרת לפרטי המוען"
          disabled={!isCustom}
          checked={settings.authorBorder ?? false}
          onChange={(e) =>
            setSettings({ ...settings, authorBorder: e.currentTarget.checked, preset: "custom" })
          }
        />
      )}
      <NumberInput
        mt="md"
        label="מרווח בין השורות"
        disabled={!isCustom}
        value={settings.lineDistance ?? 1.5}
        step={0.1}
        min={0.5}
        max={5}
        onChange={(lineDistance) => {
          if (typeof lineDistance === "number") {
            setSettings({ ...settings, lineDistance })
          }
        }}
      />
    </>
  )
}

export default SettingsEditor
