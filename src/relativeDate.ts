const DAY_MS = 24 * 60 * 60 * 1000

const time = new Intl.DateTimeFormat("he", {
  hour: "2-digit",
  minute: "2-digit",
})
const weekday = new Intl.DateTimeFormat("he", { weekday: "long" })
const day = new Intl.DateTimeFormat("he", { day: "numeric", month: "long" })
const dayWithYear = new Intl.DateTimeFormat("he", {
  day: "numeric",
  month: "long",
  year: "numeric",
})
const full = new Intl.DateTimeFormat("he", {
  dateStyle: "full",
  timeStyle: "short",
})

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

/** Tells when something happened the way people say it, like "אתמול, 18:02". */
export const formatRelativeDate = (date: Date, now = new Date()) => {
  if (isNaN(date.getTime())) {
    return ""
  }

  const minutes = Math.floor((now.getTime() - date.getTime()) / (60 * 1000))
  if (minutes >= 0 && minutes < 60) {
    return minutes === 0
      ? "ממש עכשיו"
      : minutes === 1
        ? "לפני דקה"
        : `לפני ${minutes} דקות`
  }

  // Rounded, since a day is an hour longer or shorter when the clock changes.
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS)
  if (days === 0) {
    return `היום, ${time.format(date)}`
  }
  if (days === 1) {
    return `אתמול, ${time.format(date)}`
  }
  if (days > 1 && days < 7) {
    return weekday.format(date)
  }
  return (
    date.getFullYear() === now.getFullYear() ? day : dayWithYear
  ).format(date)
}

export const formatFullDate = (date: Date) =>
  isNaN(date.getTime()) ? "" : full.format(date)
