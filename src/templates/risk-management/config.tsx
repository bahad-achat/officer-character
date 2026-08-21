import { TemplateInfo } from "../../typst";
import { onlySpecificAllowed } from "../../errorChecking";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  group: "צה״לי",
    name: "ניהול סיכונים",
    color: "cyan",
    parameters: [
      {
        name: "event-details",
        label: "פרטי אירוע",
        isTypst: true,
      },
      {
        name: "risk",
        label: "סיכון",
        variadic: true,
        children: [
          {
            name: "stage",
            label: "שלב במשימה",
            placeholder: "לפני הסיור",
            tutorial: "ביחס למופע - לפני/במהלך/אחרי האירוע",
          },
          {
            name: "danger",
            label: "סכנה",
            tutorial: "הגורם הכללי",
            placeholder: "עייפות",
          },
          {
            name: "risk",
            label: "סיכון",
            tutorial: "הדבר הספציפי שנובע מהסכנה",
            placeholder: "תאונה",
          },
          {
            name: "cause-5m",
            label: "גורם 5M",
            tutorial: "מקום, משימה, פו״ש, אדם, אמל״ח",
          },
          {
            name: "probability-1",
            label: "סבירות ראשונה",
            errorChecker: (v) =>
              onlySpecificAllowed(v, ["ז'", "ג'", "ב'", "נ'"]),
            tutorial: "זניחה, נמוכה, בינונית או גבוהה",
          },
          {
            name: "danger-level-1",
            label: "חומרה ראשונה",
            errorChecker: (v) => onlySpecificAllowed(v, ["A", "B", "C"]),
            tutorial: "קל, בינוני, חמור",
          },
          {
            name: "assessment-1",
            label: "הערכת סיכון ראשונה",
            errorChecker: (v) =>
              onlySpecificAllowed(
                v,
                ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
                "הערכת הסיכון חייבת להיות בין 0-10!",
              ),
            tutorial: "מחושב לפי הסבירות והחומרה על פי הטבלה",
          },
          {
            name: "preventive-measures",
            label: "פעילות מתקנת",
            placeholder: "הקפדה על שעות מנוחה ושינה",
          },
          {
            name: "probability-2",
            label: "סבירות שנייה",
            tutorial: "זניחה, נמוכה, בינונית או גבוהה",
            errorChecker: (v) =>
              onlySpecificAllowed(v, ["ז'", "ג'", "ב'", "נ'"]),
          },
          {
            name: "danger-level-2",
            label: "חומרה שנייה",
            errorChecker: (v) => onlySpecificAllowed(v, ["A", "B", "C"]),
            tutorial: "קל, בינוני, חמור. החומרה לא תשתנה לאחר פעילות מתקנת!",
          },
          {
            name: "assessment-2",
            label: "הערכת סיכון שנייה",
            errorChecker: (v) =>
              onlySpecificAllowed(
                v,
                ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
                "הערכת הסיכון חייבת להיות בין 0-10!",
              ),
            tutorial: "מחושב לפי הסבירות והחומרה על פי הטבלה",
          },
          {
            name: "responsible",
            label: "אחראי/ת לביצוע",
            tutorial: "נרצה להיות ספציפיים!",
          },
        ],
      },
    ],
  };