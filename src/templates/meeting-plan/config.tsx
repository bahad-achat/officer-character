import { TemplateInfo } from "../../typst";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  group: "צה״לי",
    name: "מצע לדיון",
    color: "grape",
    parameters: [
      { name: "meeting-date", label: "תאריך הדיון" },
      { name: "meeting-title", label: "נושא הדיון" },
      { name: "meeting-target", label: "מטרת הדיון" },
      { name: "meeting-leader", label: "מוביל/ת הדיון" },
      { name: "meeting-duration", label: "משך הדיון" },
      { name: "meeting-location", label: "מיקום הדיון" },
      { name: "meeting-invitees", label: "מוזמנים", isTypst: true },
      {
        name: "meeting-schedule",
        label: "משבצת לוח זמנים",
        variadic: true,
        children: [
          { name: "subject", label: "נושא" },
          { name: "leader", label: "מוביל/ה" },
          { name: "participants", label: "משתתפים" },
          { name: "time", label: "זמן" },
        ],
      },
      {
        name: "meeting-responsibilities",
        label: "תחומי אחריות",
        isTypst: true,
      },
      { name: "meeting-highlights", label: "דגשים", lines: 3, isTypst: true },
    ],
  };
