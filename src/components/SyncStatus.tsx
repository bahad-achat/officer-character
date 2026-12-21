import { Alert, Button, Group } from "@mantine/core"
import { useEffect } from "react"
import {
  acceptOtherDocuments,
  setAutoSync,
  syncIfOld,
  useSyncStatus,
} from "../sync/autoSync"
import { formatRelativeDate } from "../relativeDate"
import Icon from "./Icon"

const TEXTS = {
  idle: undefined,
  asking: undefined,
  waiting: "ממתין לסנכרון עם Google",
  syncing: "מסתנכרן עם Google",
  synced: "מסונכרן עם Google",
  failed: undefined,
}

/** Asks before the documents of two people are mixed in one account. */
export const OtherDocumentsQuestion = () => (
  <Alert color="yellow" icon={<Icon icon="exclamation" />} my="md">
    <p>
      בדפדפן הזה יש מסמכים שסונכרנו עם חשבון Google אחר. לצרף אותם לחשבון שמחובר
      עכשיו?
    </p>
    <Group gap="xs" mt="xs">
      <Button size="sm" onClick={acceptOtherDocuments}>
        צירוף וסנכרון
      </Button>
      <Button
        size="sm"
        variant="subtle"
        color="gray"
        onClick={() => setAutoSync(false)}
      >
        לא לסנכרן במחשב הזה
      </Button>
    </Group>
  </Alert>
)

/** Next to the list of documents, for those who are signed in. */
const SyncStatus = () => {
  const { user, isOn, state, time, message } = useSyncStatus()

  // Coming back to the list brings what was changed in other places.
  useEffect(syncIfOld, [user])

  if (!user || !isOn) {
    return null
  }
  if (state === "asking") {
    return <OtherDocumentsQuestion />
  }
  const text = message ?? TEXTS[state]
  return (
    text && (
      <p
        className="sync-status"
        data-failed={state === "failed" || undefined}
        role="status"
        title={
          time ? `סונכרן ${formatRelativeDate(new Date(time))}` : undefined
        }
      >
        <Icon icon={state === "failed" ? "exclamation" : "google"} size={14} />
        {text}
      </p>
    )
  )
}

export default SyncStatus
