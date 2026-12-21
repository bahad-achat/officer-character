import { formatJewishDateInHebrew, toJewishDate } from "jewish-date"
import { OCDocument } from "./models"
import { ENGLISH_MONTHS } from "./utilities"

/** The document's dates, the way they are written in it. */
export const getDateParts = ({
  date: value,
  afterSunset,
}: Pick<OCDocument, "date" | "afterSunset">) => {
  if (!value) {
    return
  }
  const date = new Date(value)
  const jewishDay = afterSunset
    ? new Date(date.getTime() + 24 * 60 * 60 * 1000)
    : date
  const jewish = formatJewishDateInHebrew(toJewishDate(jewishDay))
    .replace("חשון", "מרחשוון")
    .split(" ")
  return {
    hebdate: [jewish[0], "ב" + jewish[1], jewish[2]],
    engdate: [
      date.getDate().toString(),
      "ב" + ENGLISH_MONTHS[date.getMonth()],
      date.getFullYear().toString(),
    ],
  }
}
