import { ActionIcon, Button } from "@mantine/core"
import { useState } from "react"
import { useLocation } from "react-router-dom"
import { setLocalStorage } from "../hooks"
import { openOldSite } from "../oldSite"
import Icon from "./Icon"

const KEY = "Renewal Notice"

/**
 * Whoever used the site before it was renewed has something saved. They are
 * told once that it changed, and that the old one is still there. A person who
 * comes for the first time has nothing to be told about.
 */
const isNeeded = (() => {
  try {
    if (localStorage.getItem(KEY) !== null) {
      return false
    }
    const hadSavedWork = ["Documents", "Settings"].some(
      (key) => localStorage.getItem(key) !== null,
    )
    if (!hadSavedWork) {
      localStorage.setItem(KEY, JSON.stringify("new"))
    }
    return hadSavedWork
  } catch {
    return false
  }
})()

const RenewalNotice = () => {
  const [isOpen, setOpen] = useState(isNeeded)
  const { pathname } = useLocation()
  // Next to a document it would cover the page that is being written.
  if (!isOpen || pathname.startsWith("/documents/")) {
    return null
  }
  const close = () => {
    setOpen(false)
    try {
      setLocalStorage(KEY, "seen")
    } catch {
      // A full storage only means that it is shown again the next time.
    }
  }

  return (
    <aside className="renewal" aria-label="האתר התחדש">
      <ActionIcon
        className="renewal-close"
        color="gray"
        size={28}
        onClick={close}
        aria-label="סגירת ההודעה"
      >
        <Icon icon="xmark" size={16} />
      </ActionIcon>
      <strong>האתר התחדש</strong>
      <p>
        כל המסמכים שלכם כאן, כמו שהיו. מעדיפים את האתר הקודם? אפשר לחזור אליו
        עכשיו, או בכל רגע מהקישור שבתחתית העמוד.
      </p>
      <div className="renewal-actions">
        <Button size="compact-sm" onClick={close}>
          הבנתי
        </Button>
        <Button
          size="compact-sm"
          variant="subtle"
          color="gray"
          onClick={() => {
            close()
            openOldSite()
          }}
        >
          חזרה לאתר הישן
        </Button>
      </div>
    </aside>
  )
}

export default RenewalNotice
