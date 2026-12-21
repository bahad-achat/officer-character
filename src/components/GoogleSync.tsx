import { Button, ButtonGroup, Loader, Switch } from "@mantine/core"
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth"
import { useEffect } from "react"
import { auth } from "../firebase"
import { formatRelativeDate } from "../relativeDate"
import {
  setAutoSync,
  setSigningIn,
  startAutoSync,
  syncNow,
  SyncStatus,
  useSyncStatus,
} from "../sync/autoSync"
import { showFailureMessage } from "../ui-utilities"
import { useCurrentUser } from "../useCurrentUser"
import Icon from "./Icon"
import { OtherDocumentsQuestion } from "./SyncStatus"

const google = new GoogleAuthProvider()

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

const describe = ({ isOn, message, time }: SyncStatus) => {
  if (message) {
    return message
  }
  const synced = time ? `סונכרן ${formatRelativeDate(new Date(time))}. ` : ""
  return (
    synced +
    (isOn
      ? "המסמכים נשמרים ב-Google ומגיעים לכל מכשיר שמחובר לחשבון."
      : "כבוי. המסמכים מסתנכרנים רק כשלוחצים כאן.")
  )
}

/** Signing in with Google, and what is done with the documents afterwards. */
const GoogleSync = () => {
  const [user, isLoading] = useCurrentUser()
  const sync = useSyncStatus()
  useEffect(() => {
    startAutoSync().catch((e) => console.error("Failed to start syncing", e))
  }, [])

  return (
    <>
      <h3 className="group-title">סנכרון</h3>
      {isLoading && <Loader />}
      {!isLoading && !user && (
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
      {!isLoading && user && (
        <>
          {sync.state === "asking" ? (
            <OtherDocumentsQuestion />
          ) : (
            <Switch
              mt="xs"
              mb="md"
              label="סנכרון אוטומטי"
              description={describe(sync)}
              checked={sync.isOn}
              onChange={(e) => setAutoSync(e.currentTarget.checked)}
            />
          )}
          <ButtonGroup orientation="vertical" mt="xs" mb="md">
            {sync.state !== "asking" && (
              <Button
                variant="default"
                loading={sync.state === "syncing"}
                leftSection={<Icon icon="rotate" />}
                onClick={syncNow}
              >
                סנכרון עכשיו
              </Button>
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
    </>
  )
}

export default GoogleSync
