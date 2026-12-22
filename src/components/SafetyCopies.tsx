import { ActionIcon, Button, Tooltip } from "@mantine/core"
import { modals } from "@mantine/modals"
import { useEffect, useState } from "react"
import { formatRelativeDate } from "../relativeDate"
import {
  deleteSafetyCopies,
  getSafetyCopyData,
  listSafetyCopies,
  SafetyCopy,
} from "../safetyCopies"
import { RestoreError, restoreSafetyCopy } from "../safetyRestore"
import { showFailureMessage, showSuccessMessage } from "../ui-utilities"
import { downloadStorage } from "../utilities"
import Icon from "./Icon"

const MAX_NAMES = 3

const getName = ({ kind, time }: SafetyCopy) => {
  const date = formatRelativeDate(new Date(time))
  return kind === "first"
    ? "לפני חידוש האתר"
    : kind === "google"
      ? "מה שהיה ב-Google לפני חידוש האתר"
      : date
}

const getCount = ({ count }: SafetyCopy) =>
  count === 0 ? "הגדרות בלבד" : count === 1 ? "מסמך אחד" : `${count} מסמכים`

const restore = async (copy: SafetyCopy) => {
  try {
    const added = await restoreSafetyCopy(copy.id)
    const names = added.slice(0, MAX_NAMES).join(", ")
    const more = added.length - MAX_NAMES
    showSuccessMessage(
      added.length === 0
        ? "כל מה שבעותק כבר נמצא כאן."
        : added.length === 1
          ? `המסמך "${names}" חזר לרשימה.`
          : `חזרו ${added.length} מסמכים: ${names}${more > 0 ? ` ועוד ${more}` : ""}.`,
    )
  } catch (e) {
    console.error("Failed to restore a safety copy", e)
    showFailureMessage(
      e instanceof RestoreError ? e.message : "השחזור לא הצליח.",
    )
  }
}

const download = async (copy: SafetyCopy) => {
  try {
    const data = await getSafetyCopyData(copy.id)
    if (!data) {
      throw new Error("The copy has no data")
    }
    const day = new Date(copy.time).toISOString().slice(0, 10)
    downloadStorage(data, `localStorage-${day}.json`)
  } catch (e) {
    console.error("Failed to download a safety copy", e)
    showFailureMessage("העותק לא נמצא בדפדפן.")
  }
}

/** The copies that the site keeps of the saved documents, to bring them back. */
const SafetyCopies = () => {
  const [copies, setCopies] = useState<SafetyCopy[]>()
  const load = () => listSafetyCopies().then(setCopies, () => setCopies([]))
  useEffect(() => {
    load()
  }, [])

  return (
    <>
      <h3 className="group-title">עותקי ביטחון</h3>
      <p className="sync-note">
        האתר שומר בדפדפן הזה עותק של כל המסמכים: כמו שהיו לפני חידוש האתר, ופעם
        ביום בשבוע האחרון. שחזור מחזיר את מה שחסר, ולא מוחק דבר.
      </p>
      {copies?.length === 0 && (
        <p className="sync-note">עדיין אין עותקים בדפדפן הזה.</p>
      )}
      {!!copies?.length && (
        <>
          <ul className="copies">
            {copies.map((copy) => (
              <li key={copy.id}>
                <div className="copy-name">
                  {getName(copy)}
                  <small>
                    {copy.kind === "day"
                      ? getCount(copy)
                      : `${getCount(copy)} · ${formatRelativeDate(new Date(copy.time))}`}
                  </small>
                </div>
                <Button
                  size="compact-sm"
                  variant="default"
                  onClick={() =>
                    modals.openConfirmModal({
                      title: "שחזור מעותק ביטחון",
                      children:
                        "המסמכים שבעותק חוזרים לרשימה, ושום דבר לא נמחק. מסמך שהשתנה מאז חוזר לצד המסמך שכאן, בשם שמסתיים ב״(מעותק)״.",
                      labels: { confirm: "שחזור", cancel: "ביטול" },
                      onConfirm: () => restore(copy),
                    })
                  }
                >
                  שחזור
                </Button>
                <Tooltip label="הורדת העותק כקובץ">
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    aria-label={`הורדת העותק ${getName(copy)} כקובץ`}
                    onClick={() => download(copy)}
                  >
                    <Icon icon="download" />
                  </ActionIcon>
                </Tooltip>
              </li>
            ))}
          </ul>
          <Button
            size="compact-sm"
            variant="subtle"
            color="red"
            onClick={() =>
              modals.openConfirmModal({
                title: "מחיקת עותקי הביטחון",
                children:
                  "כל העותקים נמחקים מהדפדפן הזה. המסמכים שברשימה נשארים כמו שהם.",
                confirmProps: { color: "red" },
                labels: { confirm: "מחיקה", cancel: "ביטול" },
                onConfirm: () => deleteSafetyCopies().then(load, load),
              })
            }
          >
            מחיקת העותקים
          </Button>
        </>
      )}
    </>
  )
}

export default SafetyCopies
