import { TemplateInfo } from "../../typst";
import typstCode from "./template.typ?raw";
import planApprovalCode from "../plan-approval/template.typ?raw";

export const config: TemplateInfo = {
  // This template calls plan-approval, which has to be defined before it.
  typstPreamble: planApprovalCode + "\n\n" + typstCode,
  group: "בה״די",
    name: "אישור תוכניות הדרכתיות",
    color: "green",
    parameters: [
      {
        name: "main-mission",
        label: "מה היא משימתך העיקרית בהתנסות? איך את/ה תופס/ת אותה?",
        lines: 3,
      },
      {
        name: "responsibility",
        label: "מה נמצא תחת אחריותך לאור הגדרת התפקיד בהתנסות ומרכיביו?",
        lines: 2,
      },
      { name: "success", label: "מה תגדיר/י כהצלחה במשימה?", lines: 1 },
      {
        name: "why",
        label: "למה את/ה חושב/ת שקיבלת את ההתנסות?",
        lines: 2,
      },
      { name: "target-1", label: "מטרה 1", lines: 1 },
      { name: "goal-1", label: "יעד 1", lines: 1 },
      { name: "challenge-1", label: "אתגר בעמידה ביעד 1", lines: 1 },
      {
        name: "how-1",
        label: "איך אדע אם יעד 1 מקדם אותי למטרה?",
        lines: 1,
      },
      { name: "goal-2", label: "יעד 2", lines: 1 },
      { name: "challenge-2", label: "אתגר בעמידה ביעד 2", lines: 1 },
      {
        name: "how-2",
        label: "איך אדע אם יעד 2 מקדם אותי למטרה?",
        lines: 1,
      },

      { name: "target-2", label: "מטרה 2", lines: 1 },
      { name: "goal-3", label: "יעד 3", lines: 1 },
      { name: "challenge-3", label: "אתגר בעמידה ביעד 3", lines: 1 },
      {
        name: "how-3",
        label: "איך אדע אם יעד 3 מקדם אותי למטרה?",
        lines: 1,
      },
      { name: "goal-4", label: "יעד 4", lines: 1 },
      { name: "challenge-4", label: "אתגר בעמידה ביעד 4", lines: 1 },
      {
        name: "how-4",
        label: "איך אדע אם יעד 4 מקדם אותי למטרה?",
        lines: 1,
      },

      { name: "target-3", label: "מטרה 3", lines: 1 },
      { name: "goal-5", label: "יעד 5", lines: 1 },
      { name: "challenge-5", label: "אתגר בעמידה ביעד 5", lines: 1 },
      {
        name: "how-5",
        label: "איך אדע אם יעד 5 מקדם אותי למטרה?",
        lines: 1,
      },
      { name: "goal-6", label: "יעד 6", lines: 1 },
      { name: "challenge-6", label: "אתגר בעמידה ביעד 6", lines: 1 },
      {
        name: "how-6",
        label: "איך אדע אם יעד 6 מקדם אותי למטרה?",
        lines: 1,
      },

      {
        name: "challenges",
        label: "מה יהיו נקודות האתגר שלך במשימה?",
        lines: 2,
      },
      {
        name: "strengths-and-weaknesses",
        label:
          "כיצד החוזקות שלך יבואו לידי ביטוי בביצוע המשימה? כיצד הן מסייעות לך להתגבר על נקודות האתגר שלך?",
        lines: 2,
      },
      {
        name: "team-state",
        label:
          "מה מצב הצוות בנקודת זמן זו? מה הצוות צריך כדי לצלוח את המשימה? התייחס/י לנקודות האתגר והחוזקה של הצוות",
        lines: 2,
      },
      {
        name: "my-context",
        label:
          "באילו תנאים תקיים/י את ההתנסות? (לדוגמה, מצב הצוות/פלוגה, נושא השבוע, תורנויות)",
        lines: 2,
      },
      {
        name: "relevant-context",
        label:
          "מה בסביבה עלול לסייע לך ומה עשוי לעכב אותך בהצלחתך? (התייחס/י לכל גורם משפיע)",
        lines: 2,
      },
      { name: "content-opening", label: "תוכן מועבר - פתיחה", lines: 2 },
      { name: "time-opening", label: "זמן מוקצה - פתיחה", lines: 1 },
      { name: "elements-opening", label: "עזרי הדרכה - פתיחה", lines: 2 },
      { name: "content-body", label: "תוכן מועבר - גוף", lines: 2 },
      { name: "time-body", label: "זמן מוקצה - גוף", lines: 1 },
      { name: "elements-body", label: "עזרי הדרכה - גוף", lines: 2 },
      { name: "content-end", label: "תוכן מועבר - סיכום", lines: 2 },
      { name: "time-end", label: "זמן מוקצה - סיכום", lines: 1 },
      { name: "elements-end", label: "עזרי הדרכה - סיכום", lines: 2 },
      { name: "general-question", label: "שאלה כללית", lines: 2 },
      { name: "advancing-questions", label: "שאלות מקדמות", lines: 2 },
      { name: "arguments-for", label: "טיעונים בעד", lines: 3 },
      { name: "arguments-against", label: "טיעונים נגד", lines: 3 },
    ],
  };
