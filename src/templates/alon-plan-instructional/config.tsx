import { TemplateInfo } from "../../typst";
import { tableCellChecker } from "../../errorChecking";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  group: "בה״די - אלון",
    name: "אישור תוכניות - הדרכתי",
    color: "green",
    parameters: [
      {
        name: "main-mission",
        label: "מה היא משימתך העיקרית בהתנסות ואיך תתפוס/תתפסי אותה?",
        lines: 2,
        isTypst: true,
      },
      {
        name: "main-message",
        label: "מה המסר המרכזי אותו תרצה/תרצי להעביר במהלך ההתנסות?",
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
        label: "איך אתה מצפה/את מצפה שקהל היעד יתנהג ויגיב במהלך ההתנסות?",
        lines: 2,
        isTypst: true,
      },
      {
        name: "timing",
        label: "באיזה שבוע המשימה תועבר?",
        isTypst: true,
        tutorial: "ומדוע לדעתך דווקא בשבוע זה?",
      },
      {
        name: "conditions",
        label: "באילו תנאים תקיים/תקיימי את ההתנסות, ובאילו עזרים תשתמש/י?",
        lines: 2,
        isTypst: true,
      },
      {
        name: "content-opening",
        label: "תוכן שיועבר - פתיחה",
        lines: 2,
        isTypst: true,
        typstChecker: tableCellChecker,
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