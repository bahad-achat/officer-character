import { TemplateInfo } from "../../typst";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  group: "בה״די",
    name: "תחקור עצמי לאחר התנסות",
    color: "lime",
    parameters: [
      {
        name: "experience-summary",
        label: "סכם/י במילים שלך כיצד חווית את ההתנסות?",
        lines: 3,
      },
      {
        name: "details",
        label: "פירוט",
        lines: 5,
        tutorial: (
          <>
            <p>ציין/י אתגר שהתמודדת איתו בהצלחה, באילו חוזקות השתמשת?</p>
            <p>ציין/י אתגר איתו היית רוצה להתמודד אחרת.</p>
            <p>
              מה היו היעדים שבחרת לעסוק בהם עם קבלת ההתנסות? האם התמודדת עמם
              וחיזקת אותם? כיצד?
            </p>
            <p>נקודות חדשות שלמדת על עצמך.</p>
            <p>נקודות חדשות שלמדת על הצוות.</p>
            <p>
              איך תפיסת הפיקוד שלך באה לידי ביטוי בהתנסות? (הוסף/הוסיפי ציטוטים
              מתפיסת הפיקוד). האם ואיך התחדדה תפיסת הפיקוד שלך? פרט/י.
            </p>
          </>
        ),
      },
      {
        name: "future",
        label:
          "פרט/י מה תיקח/י הלאה לתפקידך העתידי כקצין/ה מתוך התנהלותך במהלך ההתנסות.",
        lines: 3,
      },
      {
        name: "tips",
        label: "דגשים למתנסים הבאים (מינימום 3 טיפים לבא/ה אחריך).",
        lines: 3,
      },
      { name: "summary", label: "סיכום", lines: 3 },
    ],
  };
