import { TemplateInfo } from "../../typst";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  name: "נספח ד׳ 1",
    group: "צה״לי",
    color: "#6C4675",
    parameters: [
      { name: "unit-details", label: "פרטי היחידה הצבאית" },
      { name: "event-details", label: "פרטי סוג הפעילות" },
      { name: "event-location", label: "מיקום ומסלול הפעילות" },
      { name: "event-participants", label: "משתתפי הטיול וסה״כ סד״כ מתוכנן" },
      {
        name: "event-schedule",
        label: "לו״ז הפעילות",
        isTypst: true,
        tutorial: "לו״ז מפורט, כולל הפסקות אוכל ושתייה ושעות שינה",
      },
      { name: "event-date", label: "מועד ושעות הפעילות" },
      { name: "food-and-drink", label: "מענה מזון ושתייה" },
      {
        name: "event-instructor",
        label: "מענה ההדרכה",
        tutorial: "פנים יחידתי/יחידת חיל חינוך/רכש מוקד חינוך",
      },
      { name: "dress-code", label: "אופן הלבוש ודגשים אחרים" },
      { name: "gift-distribution", label: "חלוקת תשורה" },
      {
        name: "safety-officer",
        label: "קצינ/ת הבטיחות",
        tutorial: "ימונו בנוסף למפקד הפעילות כשצפויים להשתתף מעל 30 משתתפים",
      },
      {
        name: "medical-response",
        label: "מענה רפואי",
        tutorial: "נספח פרטי החובש, דרכי הפינוי הרפואי ותחנות מד״א במרחב",
      },
      {
        name: "weather-forecast",
        label: "תחזית מטאורולוגית צפויה ליום הפעילות",
        tutorial: "יש לוודא 24 שעות מראש",
      },
      {
        name: "weather-notes",
        label: "דגשים הנוגעים למזג האוויר",
        isTypst: true,
      },
      {
        name: "physical-effort",
        label: "דגשים הנוגעים למאמץ פיזי",
        isTypst: true,
        tutorial: "צירוף הנחיות נציג הרפואה היחידתי",
      },
      {
        name: "security-notes",
        label: "דגשים הנוגעים לאבטחה",
        isTypst: true,
        tutorial: "נספח האבטחה הנדרשת, פרטי סד״כ האבטחה ונשקו",
      },
      {
        name: "transportation",
        label: "מענה ההיסעים ודרכי הגעה",
        isTypst: true,
      },
      {
        name: "safety-issues",
        label: "ניתוח נקודות התורפה הבטיחותיות (נת״בים) נוספות בפעילות",
        variadic: true,
        children: [
          { name: "stage", label: "שלב בפעילות" },
          { name: "description", label: "תיאור הנת״ב" },
          { name: "preventive-action", label: "פעילות מניעה ובקרה" },
          { name: "notes", label: "הערות" },
        ],
      },
      {
        name: "safety-book",
        label: "במקרה של סיור במכון/באתר מורשת/נופש במתקני ״יחד למען החייל״",
        tutorial: "תיק הבטיחות מטעם הגוף המארח",
      },
    ],
  };
