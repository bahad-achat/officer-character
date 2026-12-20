import { TemplateInfo } from "../../typst";
import { Anchor } from "@mantine/core";
import { onlySpecificAllowed } from "../../errorChecking";
import typstCode from "./template.typ?raw";
import riskManagementCode from "../risk-management/template.typ?raw";

export const config: TemplateInfo = {
  // This template calls risk-management, which has to be defined before it.
  typstPreamble: riskManagementCode + "\n\n" + typstCode,
  name: "נספח 24",
    group: "צה״לי",
    color: "#287233",
    parameters: [
      { name: "event-date", label: "תאריך המטווח" },
      { name: "fire-area", label: "שטח אש" },
      { name: "staff-count", label: "סד״כ סגל" },
      { name: "soldiers-count", label: "סד״כ חיילים" },
      { name: "ratio", label: "יחס חניכה במטווח" },
      { name: "outdoor-ratio", label: "חניכה בחצר האחורית" },
      {
        name: "expected-weather",
        label: "מז״א צפוי",
        tutorial: (
          <>
            ערך מספרי ע"פ טבלת עומסי חום/קור{" "}
            <Anchor
              style={{ fontSize: "inherit" }}
              href="https://safety.idf.il/safetyliterature"
              target="_blank"
            >
              בהוראה 5.3 – כרך א
            </Anchor>
          </>
        ),
      },
      {
        name: "required-preparations",
        label: "הכנות וציוד נדרש",
        tutorial: (
          <>
            בהתאם למגבלות ותנאי עומס חום/קור
            <Anchor
              style={{ fontSize: "inherit" }}
              href="https://safety.idf.il/safetyliterature"
              target="_blank"
            >
              בהוראה 5.3 – כרך א
            </Anchor>
          </>
        ),
      },
      {
        name: "required-approvals",
        label: "מגבלות ואישורים נדרשים",
        tutorial: (
          <>
            בהתאם למגבלות ותנאי עומס חום/קור
            <Anchor
              style={{ fontSize: "inherit" }}
              href="https://safety.idf.il/safetyliterature"
              target="_blank"
            >
              בהוראה 5.3 – כרך א
            </Anchor>
          </>
        ),
      },
      {
        name: "neighbor-forces",
        label: "כוחות שכנים",
        variadic: true,
        children: [
          { name: "name", label: "שם הכוח" },
          { name: "frequency", label: "אות קריאה וקשר" },
          { name: "location", label: "מיקומו" },
          { name: "borders", label: "התניות, ג״ג" },
          { name: "notes", label: "הערות" },
        ],
      },
      { name: "driver-phone", label: "טלפון רכב ונהג פינוי" },
      { name: "paramedic-phone", label: "טלפון חובש/ת תורנ/ית בשטח" },
      { name: "evacuation-destination", label: "פרטי יעד פינוי" },
      { name: "health-conditions", label: "פרטי כשירות רפואית של החיילים" },
      { name: "pod-scan", label: "פרטי סריקת נפלים - מי? מתי?" },
      { name: "emergency-squad", label: "פרטי אבטחת אמת (כ״כ)" },
      {
        name: "training-framework",
        label: "המסגרת המאמנת",
        tutorial:
          "לדוגמה: סגל פלוגת כרמל יוצא למטווחים לצורך התמקצעות בתוכן המועבר בטירונות.",
      },
      {
        name: "staff-status",
        label: "מצב הסגל",
        tutorial: "חסרים/ חולים, מחזור ראשון/מס' מחזור.",
      },
      { name: "neighbor-forces-status", label: "מצב כוחות שכנים" },
      { name: "equipment-status", label: "מצב ציוד" },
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
      { name: "approval-notes", label: "דגשי מאשר האימון", isTypst: true },
      {
        name: "contact-list",
        label: "דרכ״ש",
        variadic: true,
        children: [
          { name: "personal-number", label: "מספר אישי" },
          { name: "name", label: "שם פרטי" },
          { name: "family-name", label: "שם משפחה" },
          { name: "phone", label: "טלפון" },
        ],
      },
    ],
  };