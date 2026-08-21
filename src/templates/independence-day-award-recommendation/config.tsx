import { TemplateInfo } from "../../typst";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  name: "המלצה על חייל למצטיין יום העצמאות",
    group: "צה״לי",
    color: "#0E294B",
    parameters: [
      {
        name: "commander-name",
        label: "שם המפקד/ת",
        tutorial:
          "הנך מתבקש לתאר בפירוט ובהרחבה את הסיבות להצטיינותו של החייל בתחומים המפורטים. הבא דוגמאות לחיזוק דבריך בכל סעיף. עליך לכלול נימוקים המסבירים מדוע לדעתך חייל זה הינו יוצא דופן וראוי לפרס יותר ממועמדים אחרים שהוגשו.",
      },
      { name: "commander-job", label: "תפקיד המפקד/ת" },
      { name: "soldier-name", label: "שם החייל/ת" },
      { name: "soldier-job", label: "תפקיד החייל/ת" },
      { name: "familiarity-time", label: "זמן ההיכרות המקצועית" },
      {
        name: "is-outstanding",
        label: "האם החייל/ת בולט באיכות ומקצועיות עבודתו? נמק/י.",
        isTypst: true,
      },
      {
        name: "is-central-figure",
        label:
          "האם החייל/ת מהווה גורם מרכזי ביחידה (דוגמה אישית, דמות סמכות וכדומה)? פרט/י ונמק/י.",
        isTypst: true,
      },
      {
        name: "is-team-player",
        label:
          "האם המועמד/ת תורמ/ת ומעודד/ת עבודת צוות (אוירה טובה, נעזרים בעמיתיהם וכדומה)? פרט/י ונמק/י.",
        isTypst: true,
      },
      {
        name: "did-initiate",
        label:
          "האם יזמ/ה שינוי משמעותי ו/או קידום משמעותי בתהליכי עבודה, אילו תוצאות הניבו יוזמות אלו?",
        isTypst: true,
      },
      {
        name: "did-mentor",
        label:
          "האם חנכ/ה חייל/ת חדש/ה ו/או חנכ/ה חייל/ת חניכה מקצועית? אנא פרט/י.",
        isTypst: true,
      },
      {
        name: "is-leader",
        label:
          "במידה ולמועמד/ת יש לפחות כפיפ/ה אחד/אחת - האם החייל נתפס כממונה המגלה כושר הובלה ומנהיגות, מעודד ודוחף את חייליו למצוינות ומעודד חדשנות וכדומה? פרט/י ונמק/י.",
        isTypst: true,
      },
      {
        name: "extra",
        label:
          "במידה ויש מידע חשוב נוסף אשר בגינו הינך חושב/ת שהמועמד/ת ראוי/ה להיבחר כחייל/ת מצטיינ/ת, ולא ניתן לו המקום, עד כה, אנא פרט/י ונמק/י.",
        isTypst: true,
      },
      {
        name: "outstanding-attribute",
        label:
          "מהו המאפיין העיקרי בגינו הינך חושב שהעובד/ת בולט/ת מעל כל החיילים, אשר מזכה אותם להיות חיילים מצטיינים?",
        isTypst: true,
      },
    ],
  };
