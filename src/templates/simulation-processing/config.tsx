import { TemplateInfo } from "../../typst";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  group: "בה״די",
    name: "עיבוד סימולציה",
    color: "yellow",
    parameters: [
      { name: "name", label: "שם המסומלצ/ת" },
      {
        name: "simulation-type",
        label: "סוג הסימולציה",
        tutorial: "עיבוד אישי/עיבוד צוותי/סימולציה מתפרצת",
      },
      { name: "feeling", label: "איך הרגשת במהלך ביצוע הסימולציה?" },
      {
        name: "challenge",
        label: "שתפ/י בנקודת אתגר שלך לאורך ביצוע הסימולציה.",
      },
      {
        name: "strength",
        label: "שתפ/י בנקודת חוזק שלך לאורך ביצוע הסימולציה.",
      },
      { name: "satisfied", label: "האם את/ה מרוצה מהאופן בו פעלת?" },
      { name: "would-change", label: "מה היית עושה באופן אחר?" },
      {
        name: "leader-perception",
        label: "האם תפיסתך הפיקודית באה לידי ביטוי? אם כן, באיזה אופן?",
      },
      { name: "conclusions", label: "מהן המסקנות שלך מביצוע הסימולציה?" },
      {
        name: "tools",
        label:
          "אם מדובר בסימולציה בעיבוד צוותי - שתפ/י בכלים אשר קיבלת מהצוות במהלך עיבוד הסימולציה.",
      },
    ],
  };
