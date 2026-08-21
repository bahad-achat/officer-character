import { TemplateInfo } from "../../typst";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  name: "תחקור עצמי - הכוונה לחוו״ד אמצע",
    group: "בה״די",
    color: "#642424",
    parameters: [
      {
        name: "general-feelings",
        label:
          "תחושות כלליות: איך עוברת עליי ההכשרה? (תכנים, לו״ז, מעטפת, תחושות כלליות)",
      },
      {
        name: "personal-goals",
        label:
          "התייחסויות ליעדים האישיים שנקבעו בתחילת ההכשרה ואיפה אני מרגיש/ה שאני עומד/ת מולם?",
        isTypst: true,
      },
      { name: "good", label: "3 שימורים לעצמי", isTypst: true },
      { name: "bad", label: "3 שיפורים לעצמי", isTypst: true },
      { name: "feeling-in-group", label: "איך אני מרגיש/ה בפלוגה ובצוות?" },
      {
        name: "feeling-officers",
        label: "איך אני מרגיש/ה אל מול הסגל (מפק״ץ/מ״פ)?",
      },
      {
        name: "important-moment",
        label: "רגע או תוכן בהכשרה שהיו משמעותיים עבורי",
      },
      {
        name: "future-tasks",
        label: "דיוק יעדים להמשך: במה אני הולכ/ת להתמקד בהמשך הדרך?",
      },
      { name: "notes", label: "התייחסויות נוספות", isTypst: true },
    ],
  };
