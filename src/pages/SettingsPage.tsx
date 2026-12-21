import { Button, Switch } from "@mantine/core"
import Container from "../components/Container"
import Icon from "../components/Icon"
import { getLocalStorage, setLocalStorage, useLocalStorage } from "../hooks"
import GoogleSync from "../components/GoogleSync"
import OldSiteLink from "../components/OldSiteLink"
import { getLocalStorageCopy, setLocalStorageCopy } from "../utilities"
import { Dropzone } from "@mantine/dropzone"
import { modals } from "@mantine/modals"
import SettingsEditor from "../components/SettingsEditor"
import version from "../version.json"
import { offline } from "../config"

export interface CustomLogo {
  id: string
  name: string
  data: string
  extension: string
}

export interface Settings {
  rank?: string
  jobTitle?: string
  slogan?: string
  senderDetails?: string
  fullName?: string
  logos?: string[]
  uploadedLogos?: CustomLogo[]
  sex?: string
  signatureWidth?: number
  useDavidCLM?: boolean
  compact?: boolean
  lineDistance?: number
  preset?: string
  pluga?: string
  greeting?: string
  authorBorder?: boolean
  signature?: string
  signatureExtension?: string
}

const SettingsPage = () => {
  const [settings, setSettings] = useLocalStorage<Settings>({
    key: "Settings",
    defaultValue: {},
  })
  const [isTutorial, setIsTutorial] = useLocalStorage<boolean>({
    key: "Is Tutorial",
    defaultValue: true,
  })
  const [showPreview, setShowPreview] = useLocalStorage<boolean>({
    key: "Show Preview",
    defaultValue: true,
  })
  return (
    <Container>
      <div className="page-header">
        <h1>הגדרות</h1>
      </div>
      <SettingsEditor settings={settings} setSettings={setSettings} />
      <h3 className="group-title">שימוש באתר</h3>
      <Switch
        label="מצב הדרכה (הסברים על כל שדה ותיקון שגיאות)"
        checked={isTutorial}
        onChange={(e) => setIsTutorial(e.currentTarget.checked)}
      />
      <Switch
        mt="xs"
        label="תצוגה מקדימה"
        checked={showPreview}
        onChange={(e) => setShowPreview(e.currentTarget.checked)}
      />

      {!offline && <GoogleSync />}
      <h3 className="group-title">כלים למפתחים</h3>
      <Button.Group orientation="vertical" my="xs">
        <Button
          leftSection={<Icon icon="download" />}
          fullWidth
          variant="default"
          onClick={() => {
            const a = window.document.createElement("a")
            a.style.display = "none"
            window.document.body.appendChild(a)
            const localStorageCopy = getLocalStorageCopy()
            a.href = `data:application/json;charset=utf-8,${encodeURIComponent(
              JSON.stringify(localStorageCopy, null, 4),
            )}`
            a.download = "localStorage.json"
            a.click()
            window.document.body.removeChild(a)
          }}
        >
          הורדת ה-Local Storage
        </Button>
        <Button
          leftSection={<Icon icon="trash" />}
          fullWidth
          variant="default"
          c="red"
          onClick={() =>
            modals.openConfirmModal({
              title: "אנא וודאו את פעולתכם",
              children: "האם אתם בטוחים שאתם רוצים למחוק הכל?!",
              confirmProps: { color: "red" },
              labels: { confirm: "אישור", cancel: "ביטול" },
              onConfirm: () => localStorage.clear(),
            })
          }
        >
          מחיקת ה-Local Storage
        </Button>
        <Dropzone
          accept={["application/json"]}
          className="drop drop-attached"
          multiple={false}
          onDrop={async (files) => {
            if (files.length === 0) {
              return
            }

            const text = await files[0].text()
            const data = JSON.parse(text)
            modals.openConfirmModal({
              title: "אנא וודאו את פעולתכם",
              children:
                "האם אתם בטוחים שאתם רוצים להעלות Local Storage? זה עלול למחוק לכם הכל!",
              confirmProps: { color: "red" },
              labels: { confirm: "אישור", cancel: "ביטול" },
              onConfirm: () => setLocalStorageCopy(data),
            })
          }}
        >
          <Icon icon="upload" />
          העלאת ה-Local Storage
        </Dropzone>
      </Button.Group>
      <Dropzone
        accept={["application/json"]}
        onDrop={async (files) => {
          if (files.length === 0) {
            return
          }

          for (const file of files) {
            const content = await file.text()
            const format = JSON.parse(content)
            setLocalStorage("Custom Formats", {
              ...getLocalStorage("Custom Formats"),
              ...format,
            })
          }
        }}
        className="drop"
      >
        <Icon icon="upload" />
        גררו לכאן פורמט נוסף של מסמך כדי להוסיף אותו או לחצו כדי לבחור
      </Dropzone>
      <OldSiteLink />
      <p className="version">
        גרסת האתר: {new Date(version.date).toLocaleString("he-il")}
      </p>
    </Container>
  )
}

export default SettingsPage
