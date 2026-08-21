import { TemplateInfo } from "../../typst";
import { tableCellChecker } from "../../errorChecking";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  group: "בה״די - אלון",
    name: "אישור תוכניות - סיור",
    color: "orange",
    parameters: [
      {
        name: "main-mission",
        label:
          "כיצד תגדיר/י את משימותיך העיקריות בסיור? ואילו תחומי אחריות נגזרים מהן?",
        lines: 2,
        isTypst: true,
      },
      {
        name: "guidelines",
        label: "למה תצטרך/תצטרכי ותשאף/תשאפי לשים לב במהלך הסיור?",
        lines: 2,
        isTypst: true,
      },
      {
        name: "main-message",
        label:
          "מהו הקו המנחה שילווה את הסיור לאורכו? מה המסר המרכזי אותו תרצה/תרצי להעביר?",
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
            label: "איך אתמודד עם האתגרים הצפויים?",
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
      { name: "target-audience", label: "מי קהל היעד שלך בהתנסות?" },
      {
        name: "audience-reaction",
        label: "כיצד תצפה/תצפי שקהל היעד יתנהג ויגיב?",
        lines: 2,
        isTypst: true,
      },
      {
        name: "timing",
        label: "באיזה שבוע המשימה תועבר? ומדוע לדעתך דווקא בשבוע זה?",
        lines: 2,
        isTypst: true,
      },
      {
        name: "conditions",
        label: "באילו תנאים תקיימו את ההתנסות ובאילו עזרים תשתמשו?",
        lines: 2,
        isTypst: true,
      },
      {
        name: "stations",
        label: "שלד הסיור",
        variadic: true,
        children: [
          { name: "stage", label: "השלב בסיור", placeholder: "תחנה 1" },
          {
            name: "content",
            label: "התוכן שיועבר",
            lines: 2,
            isTypst: true,
            typstChecker: tableCellChecker,
          },
          { name: "time", label: "הזמן המוקצה" },
          {
            name: "tools",
            label: "עזרי הדרכה במידה וקיימים",
            isTypst: true,
            typstChecker: tableCellChecker,
          },
        ],
      },
    ],
  };