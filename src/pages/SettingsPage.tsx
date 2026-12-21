import { Button, ButtonGroup, Loader, Switch, Tooltip } from "@mantine/core"
import Container from "../components/Container"
import Icon from "../components/Icon"
import { getLocalStorage, setLocalStorage, useLocalStorage } from "../hooks"
import { useCurrentUser } from "../useCurrentUser"
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth"
import { auth } from "../firebase"
import { downloadFromGoogle, saveToGoogle, SyncError } from "../googleSync"
import { useEffect, useState } from "react"
import {
  setAutoSync,
  setSigningIn,
  startAutoSync,
  syncNow,
  useSyncStatus,
} from "../autoSync"
import OldSiteLink from "../components/OldSiteLink"
import { OtherDocumentsQuestion } from "../components/SyncStatus"
import { formatRelativeDate } from "../relativeDate"
import { getLocalStorageCopy, setLocalStorageCopy } from "../utilities"
import { showFailureMessage, showSuccessMessage } from "../ui-utilities"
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

const google = new GoogleAuthProvider()

/** Asks what to do with documents that are only in Google, or newer there. */
const askAboutUnseen = (names: string[]) =>
  new Promise<boolean | undefined>((resolve) => {
    const shown = names.slice(0, 5)
    modals.openConfirmModal({
      title: "ב-Google יש מסמכים שלא נמצאים כאן",
      children: (
        <>
          <p>שמירה עכשיו תמחק אותם משם. לצרף אותם קודם למסמכים שכאן?</p>
          <ul>
            {shown.map((name) => (
              <li key={name}>{name}</li>
            ))}
            {names.length > shown.length && (
              <li>ועוד {names.length - shown.length}</li>
            )}
          </ul>
        </>
      ),
      labels: { confirm: "צירוף ושמירה", cancel: "מחיקה מ-Google" },
      cancelProps: { color: "red", variant: "subtle" },
      onConfirm: () => resolve(true),
      onCancel: () => resolve(false),
      // Closing the dialog without choosing changes nothing.
      onClose: () => setTimeout(() => resolve(undefined)),
    })
  })

const showSyncFailure = (e: unknown) => {
  console.error("Failed to sync with Google", e)
  showFailureMessage(
    e instanceof SyncError
      ? e.message
      : "הסנכרון עם Google נכשל, אנא נסו שנית.",
  )
}

const signIn = async () => {
  setSigningIn()
  try {
    await signInWithPopup(auth, google)
  } catch (e) {
    const code = (e as { code?: string }).code
    if (
      code === "auth/popup-closed-by-user" ||
      code === "auth/cancelled-popup-request"
    ) {
      return
    }
    console.error("Failed to sign in", e)
    showFailureMessage(
      code === "auth/popup-blocked"
        ? "הדפדפן חסם את חלון ההתחברות. אפשרו חלונות קופצים לאתר הזה ונסו שנית."
        : code === "auth/network-request-failed"
          ? "אין חיבור לשרתים של Google."
          : "ההתחברות ל-Google נכשלה, אנא נסו שנית.",
    )
  }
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
  const [currentUser, loadingCurrentUser] = useCurrentUser()
  const sync = useSyncStatus()
  const autoSync = sync.state !== "off"
  useEffect(() => {
    startAutoSync().catch((e) => console.error("Failed to start syncing", e))
  }, [])
  const [uploading, setUploading] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const save = async () => {
    setUploading(true)
    try {
      if (await saveToGoogle(currentUser!, settings, askAboutUnseen)) {
        showSuccessMessage("המידע בגוגל מעודכן כעת.")
      }
    } catch (e) {
      showSyncFailure(e)
    } finally {
      setUploading(false)
    }
  }

  const load = async () => {
    setDownloading(true)
    try {
      const { copies, ...result } = await downloadFromGoogle(
        currentUser!,
        settings,
      )
      setSettings(result.settings)
      showSuccessMessage(
        copies.length === 0
          ? "המסמכים מגוגל נמצאים כעת."
          : `המסמכים מגוגל נמצאים כעת. ${copies.length === 1 ? "מסמך אחד השתנה" : `${copies.length} מסמכים השתנו`} גם כאן וגם בגוגל, ושתי הגרסאות נשמרו: ${copies.join(", ")}`,
      )
    } catch (e) {
      showSyncFailure(e)
    } finally {
      setDownloading(false)
    }
  }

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

      {!offline && <h3 className="group-title">סנכרון</h3>}
      {loadingCurrentUser && <Loader />}
      {!loadingCurrentUser && !currentUser && !offline && (
        <>
          <Button
            fullWidth
            variant="default"
            leftSection={<Icon icon="google" />}
            mt="xs"
            onClick={signIn}
          >
            התחברות עם Google
          </Button>
          <p className="sync-note">
            אחרי ההתחברות המסמכים נשמרים בחשבון מעצמם, ומגיעים לכל מכשיר שמחובר
            אליו. הם נשמרים בלי הצפנה, ולכן מסמכים ברמת סיווג &quot;שמור&quot;
            לא נשלחים. אפשר לכבות את הסנכרון, או לבחור מסמכים שלא יישמרו.
          </p>
        </>
      )}
      {!loadingCurrentUser && currentUser && !offline && (
        <>
          {sync.state === "asking" ? (
            <OtherDocumentsQuestion />
          ) : (
            <Switch
              mt="xs"
              mb="md"
              label="סנכרון אוטומטי"
              description={
                autoSync
                  ? (sync.message ??
                    (sync.time
                      ? `סונכרן ${formatRelativeDate(new Date(sync.time))}. המסמכים מגיעים לכל מכשיר שמחובר לחשבון.`
                      : "המסמכים נשמרים ב-Google ומגיעים לכל מכשיר שמחובר לחשבון."))
                  : "כבוי. המסמכים נשמרים רק בדפדפן הזה, אלא אם שומרים אותם כאן."
              }
              checked={autoSync}
              onChange={(e) => setAutoSync(e.currentTarget.checked)}
            />
          )}
          <ButtonGroup orientation="vertical" mt="xs" mb="md">
            {autoSync && sync.state !== "asking" && (
              <Button
                variant="default"
                loading={sync.state === "syncing"}
                leftSection={<Icon icon="rotate" />}
                onClick={syncNow}
              >
                סנכרון עכשיו
              </Button>
            )}
            {!autoSync && (
              <>
                <Tooltip label="שומר את כל המסמכים בצורה לא מוצפנת בשרתים של גוגל, במקום מה ששמור שם כרגע. משתמשים אחרים לא יכולים לראות את המסמכים. בנוסף שומר את ההגדרות. החתימה לא נשמרת בשרת.">
                  <Button
                    variant="default"
                    loading={uploading}
                    leftSection={<Icon icon="floppy-disk" />}
                    onClick={save}
                  >
                    שמירה ב-Google
                  </Button>
                </Tooltip>
                <Tooltip label="מוסיף את כל המסמכים שנשמרו במשתמש גוגל ומעדכן את ההגדרות. מסמך שהשתנה גם כאן וגם שם נשמר פעמיים.">
                  <Button
                    variant="default"
                    leftSection={<Icon icon="rotate" />}
                    loading={downloading}
                    onClick={load}
                  >
                    הורדה מ-Google
                  </Button>
                </Tooltip>
              </>
            )}
            <Button
              variant="default"
              leftSection={<Icon icon="right-from-bracket" />}
              onClick={() => signOut(auth)}
            >
              התנתקות
            </Button>
          </ButtonGroup>
        </>
      )}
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
