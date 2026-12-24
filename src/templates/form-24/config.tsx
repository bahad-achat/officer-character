import { TemplateInfo } from "../../typst";
import { Anchor } from "@mantine/core";
import { RISK_PARAMETER, updateRiskAssessments } from "../../riskAssessment";
import typstCode from "./template.typ?raw";
import riskManagementCode from "../risk-management/template.typ?raw";

export const config: TemplateInfo = {
  // This template calls risk-management, which has to be defined before it.
  typstPreamble: riskManagementCode + "\n\n" + typstCode,
  name: "נספח 24",
    group: "צה״לי",
    color: "#287233",
    onChange: updateRiskAssessments,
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
      RISK_PARAMETER,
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