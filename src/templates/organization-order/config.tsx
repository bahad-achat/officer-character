import { TemplateInfo } from "../../typst";
import { hoursMustBeFull, tableCellChecker } from "../../errorChecking";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  group: "צה״לי",
    name: 'פק"א',
    color: "indigo",
    parameters: [
      {
        name: "general",
        label: "כללי",
        isTypst: true,
        placeholder:
          "1. בבה״ד 1 מתנהל ענף ההדרכה התומך בגדודים מדי שנה.\n2. בתאריך 18/12/2024, יתקיים סיור עבור קציני הענף במכתש רמון.",
        tutorial:
          "צריך לכלול את הפרטים הבאים: מועד האירוע, מקום האירוע, המשתתפים ברשימה ממוספרת, מפקד האירוע ופירוט כללי של הרעיון.",
      },
      {
        name: "goals",
        label: "מטרות",
        isTypst: true,
        placeholder:
          "1. כלל הקצינים בענף יעברו העשרה בנושא חנוכה.\n2. כלל הקצינים בענף יתגבשו בעקבות הטיול - חוויה שוברת שגרה.",
        tutorial: "התוצאות שאני מעוניינ/ת להשיג",
      },
      {
        name: "method",
        label: "שיטה",
        isTypst: true,
        placeholder: "1. הגעה באמצעות הסעות מהבסיס.\n2. הדלקת נרות משותפת.",
        tutorial: "כיצד אבצע את המופע",
      },
      {
        name: "rationale",
        label: "רציונאל",
        isTypst: true,
        tutorial: "מדוע אבצע את המופע",
        placeholder:
          "1. מפקד שמרגיש כי משקיעים בו ישקיע בחייליו.\n2. חשוב שנעצים תחושה זו אצל קציני הענף.",
      },
      {
        name: "schedule",
        label: 'משבצת לו"ז עקרוני',
        variadic: true,
        children: [
          {
            name: "hours",
            label: "שעות",
            placeholder: "07:45-07:55",
            errorChecker: (v) => hoursMustBeFull(v),
          },
          {
            name: "content",
            label: "תוכן",
            placeholder: "יציאה מהבסיס - נסיעה למכתש רמון",
            isTypst: true,
            typstChecker: tableCellChecker,
          },
          { name: "responsible", label: "גורם מעביר", placeholder: "מד״ר" },
          {
            name: "notes",
            label: "הערות",
            placeholder: "יש לתאם הסעות",
            isTypst: true,
            typstChecker: tableCellChecker,
          },
        ],
      },
      {
        name: "responsibilities",
        label: "חלוקת אחריות",
        variadic: true,
        children: [
          { name: "responsible", label: "גורם אחראי", placeholder: "קל״ג" },
          {
            name: "content",
            label: "תוכן",
            placeholder: "תיאום הובלות",
            isTypst: true,
            typstChecker: tableCellChecker,
          },
          {
            name: "notes",
            label: "הערות",
            placeholder: "יש להיעזר בקצינים נוספים",
            isTypst: true,
            typstChecker: tableCellChecker,
          },
        ],
      },
      {
        name: "highlights",
        label: "דגשים",
        isTypst: true,
        placeholder:
          "1. הסיור יתבצע על אזרחי.\n2. יש להצטייד בביגוד חם עקב מזג האוויר.",
      },
    ],
  };
