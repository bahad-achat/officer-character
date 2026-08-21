import { TemplateInfo } from "../../typst";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  group: "צה״לי",
    name: "סיכום דיון",
    color: "violet",
    parameters: [
      { name: "meeting-date", label: "תאריך הדיון" },
      { name: "meeting-title", label: "נושא הדיון" },
      { name: "meeting-purpose", label: "מהות הדיון" },
      { name: "meeting-participants", label: "המשתתפים בדיון", isTypst: true },
      {
        name: "meeting-summary-and-tasks",
        label: "סיכום מפקד וחלוקת אחריות",
        isTypst: true,
      },
    ],
  };
