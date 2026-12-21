import { TemplateInfo } from "../../typst";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  name: "מסמך להנצחת נופל",
    group: "בה״די",
    color: "#7e0c2b",
    parameters: [
      {
        name: "person-name",
        label: "שם הנופל",
        tutorial: (
          <>
            <p>אל מג״ד, דע מ״פ.</p>
            <p>הנדון: ״מגש הכסף״ - סרן ישראלה ישראלי</p>
          </>
        ),
      },
      {
        name: "introduction-line",
        label: "שורת פתיחה",
        isTypst: true,
        placeholder:
          "סרן ישראל ישראלי נולד ב-29.12.2001 במודיעין-מכבים-רעות, היה מפק״ץ בסיירת גולני, נפל בקרב ב-03.03.2024...",
      },
      {
        name: "leading-values",
        label: "ערכים מובילים",
        isTypst: true,
        placeholder: "3 ערכים",
      },
      { name: "person-quote", label: "ציטוט", isTypst: true },
      { name: "is-male", label: "זכר?", placeholder: "כן", isData: true },
      { name: "rank", label: "דרגה", placeholder: "סרן" },
      {
        name: "photo",
        label: "קישור לתמונה",
        tutorial: "מומלץ קישור מאתר יזכור, לא כל האתרים נתמכים",
        isImage: true,
      },
      {
        name: "submitters",
        label: "מגישים",
        placeholder: "צוער מישהו, צוערת מישהו\nפלוגת גולן",
        lines: 3,
      },
    ],
  };
