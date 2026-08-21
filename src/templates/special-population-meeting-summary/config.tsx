import { TemplateInfo } from "../../typst";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  name: "סיכום ראיון לאוכלוסייה מיוחדת",
    group: "צה״לי",
    color: "#7FB5B5",
    parameters: [
      { name: "personal-number", label: "מספר אישי" },
      { name: "soldier-name", label: "שם החייל/ת" },
      { name: "marital-status", label: "מצב משפחתי" },
      { name: "date-of-enlistment", label: "תאריך גיוס" },
      { name: "address", label: "כתובת מגורים" },
      { name: "job-title", label: "תפקיד החייל/ת ביחידה" },
      { name: "special-population-type", label: "סוג אוכלוסיה מיוחדת" },
      { name: "family-background", label: "רקע משפחתי" },
      {
        name: "aliyah",
        label:
          "באם החייל/ת עולה חדש/ה - האם עלו ארצה בגופם, ארץ עלייה, מועד עלייה, באילו קשיים נתקלו בארץ ובמהלך שירותם הצבאי",
      },
      { name: "address-details", label: "מקום מגורי החייל" },
      {
        name: "family-support",
        label:
          "באם החייל/ת מתגורר עם משפחתו - האם קיים גורם אשר זקוק לתמיכת החייל/ת? אם כן, פרט/י",
      },
      {
        name: "needs-housing",
        label:
          "באם החייל/ת מתגורר עם משפחתו - האם זקוק/ה לפתרון דיור צה״לי? מדוע?",
      },
      {
        name: "is-satisfied-housing",
        label:
          "באם החייל/ת מתגורר/ת בפתרון דיור צה״לי - האם הם שבעי רצון מפתרון זה? האם הם מעוניינים בפתרון דיור חלופי?",
        isTypst: true,
      },
      {
        name: "financial-difficulties",
        label:
          "האם החיל/ת נתקל בקשיים כלכליים מיוחדים? אם כן, כיצד הם באים לידי ביטוי?",
      },
      {
        name: "work-permit",
        label:
          "האם לחייל/ת היתר עבודה? אם כן, האם הם מממשים אותו? אם לא, מדוע?",
      },
      {
        name: "financial-support",
        label:
          "האם החייל/ת מימש/ה אחד מערוצי הסיוע הבאים: חופשה מיוחדת כלכלית/מענק/הלוואה/מענקי מזון/קרן סיוע? אם לא, האם מעוניינ/ת באחד מערוצים אלו? פרט/י",
      },
      {
        name: "social-adjustment",
        label:
          "הסתגלות חברתית של החייל/ת ביחידה (מצב חברתי, האם החייל/ת מרוצה בשיבוצם)",
      },
      {
        name: "tash-satisfaction",
        label: "הטבות ת״ש - האם החייל/ת שבעי רצון מטיפול הת״ש ביחידה?",
      },
      { name: "issues", label: "בעיות אשר החייל/ת העלו ונושאים לטיפול" },
      { name: "evacuation-time", label: "כמה זמן משפחת החייל/ת מפונה מביתם?" },
      {
        name: "evacuation-benefits",
        label:
          "האם הורי החייל/ת עזבו את מקום עבודתם? האם הם מודעים שעשויים להיות זכאים למענק חזרה לעבודה",
      },
      {
        name: "parents-job",
        label: "האם משפחת החייל/ת מקבלת את ההטבות שזכאית אליהן מטעם המדינה?",
      },
      {
        name: "evacuation-registered",
        label: "האם משפחת החייל/ת נרשמו כמפונים דרך הביטוח הלאומי?",
      },
      {
        name: "difficult-issues",
        label: "אוכלוסיית מפונים - האם קיימות בעיות חריגות?",
      },
      {
        name: "evacuation-job-issues",
        label: "העם בעקבות הפינוי קיימת מורכבות עם שיבוץ החייל/ת?",
      },
      { name: "submission-date", label: "תאריך העברת הפורמט לידי מש״קית הת״ש" },
    ],
  };
