import { TemplateInfo } from "../../typst";
import { tableCellChecker } from "../../errorChecking";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  group: "בה״די - אלון",
    name: "אישור תוכניות - פיקודי",
    color: "blue",
    parameters: [
      { name: "role", label: "מה התפקיד שקיבלת?" },
      {
        name: "duration",
        label: "מהו משך ההתנסות?",
        tutorial: "יום/שבוע/חצי קורס/ כלל הקורס",
      },
      {
        name: "main-mission",
        label: "כיצד תגדיר/י את משימותיך העיקריות בהתנסות?",
        lines: 3,
        isTypst: true,
      },
      {
        name: "success",
        label: "מה תגדיר/י כהצלחה במשימה?",
        lines: 2,
        isTypst: true,
      },
      {
        name: "tutor-highlights",
        label: "על אילו נקודות היית רוצה שהחונך ישים דגש?",
        lines: 2,
        isTypst: true,
      },
      {
        name: "why",
        label: "למה לדעתך קיבלת את ההתנסות?",
        lines: 2,
        isTypst: true,
      },
      {
        name: "targets",
        label: "יעדים למשימה (3 לפחות)",
        variadic: true,
        children: [
          {
            name: "target",
            label: "יעד",
            isTypst: true,
            typstChecker: tableCellChecker,
          },
          {
            name: "challenges",
            label: "אתגרים שאני צופה בעמידה ביעד",
            isTypst: true,
            typstChecker: tableCellChecker,
          },
          {
            name: "how-to-handle",
            label: "איך אתמודד עם האתגרים הצפויים",
            isTypst: true,
            typstChecker: tableCellChecker,
          },
          {
            name: "metrics",
            label: "מדדים להצלחה",
            isTypst: true,
            typstChecker: tableCellChecker,
          },
        ],
      },
      {
        name: "team-state",
        label: "מה מצב הצוות/הפלוגה בנקודת זמן זו?",
        lines: 2,
        isTypst: true,
      },
      {
        name: "leadership-concept",
        label: "כיצד תפיסת הפיקוד שלך תבוא לידי ביטוי בהתנסות?",
        lines: 3,
        isTypst: true,
        tutorial:
          "ציין/י התייחסות לכל אחד מהסעיפים הבאים: 1) ערכים. 2) ציפיות מהצוות. 3) ציפיות מעצמך. 4) קווים אדומים.",
      },
      {
        name: "followers-management",
        label: "איך בכוונתך להתנהל מול הפקודים?",
        lines: 2,
        isTypst: true,
        tutorial: "הנעתם ליעד, התמודדות עם מצבי התנגדות ושחיקה.",
      },
      {
        name: "context-theme",
        label: "מה הנושא המרכזי במהלך ההתנסות שלך?",
        lines: 2,
        isTypst: true,
        tutorial: "נושא יומי/שבועי, ואיך נושא זה יבוא לידי ביטוי.",
      },
      {
        name: "context-env",
        label: "מה בסביבה עשוי לסייע/לעכב אותך?",
        lines: 2,
        isTypst: true,
      },
      {
        name: "content-opening",
        label: "תוכן שיועבר - פתיחה",
        lines: 2,
        isTypst: true,
        typstChecker: tableCellChecker,
        tutorial: "מלאו במקרה שהתנסות כוללת העברת שיעור",
      },
      { name: "time-opening", label: "זמן מוקצה - פתיחה" },
      {
        name: "content-body",
        label: "תוכן שיועבר - גוף",
        lines: 2,
        isTypst: true,
        typstChecker: tableCellChecker,
      },
      { name: "time-body", label: "זמן מוקצה - גוף" },
      {
        name: "content-end",
        label: "תוכן שיועבר - סיכום",
        lines: 2,
        isTypst: true,
        typstChecker: tableCellChecker,
      },
      { name: "time-end", label: "זמן מוקצה - סיכום" },
    ],
  };