#let form-24(event-date: "", fire-area: "", staff-count: "", soldiers-count: "", ratio: "", outdoor-ratio: "", expected-weather: "", required-preparations: "", required-approvals: "", neighbor-forces: (), driver-phone: "", paramedic-phone: "", evacuation-destination: "", health-conditions: "", pod-scan: "", emergency-squad: "", training-framework: "", staff-status: "", neighbor-forces-status: "", equipment-status: "", risk: (), approval-notes: "", contact-list: ()) = [
  #let placeholder = box(stroke: (bottom: 1pt), width: 30pt)
  #let signature-line = [*תאריך:* #placeholder #h(1fr) *שם מלא:* #placeholder #h(1fr) *יחידה:* #placeholder #h(1fr) *דרגה:* #placeholder #h(1fr) *תפקיד:* #placeholder #h(1fr) *חתימה:* #placeholder #h(1fr)]

  + *המפקד*
    + עליך לקרוא וללמוד היטב את תיק המטווח בו אתה עתיד להתאמן ולבצעו ככתוב.
    + נספח זה ימולא ע"י מנהל המטווח על בסיס תיק המטווח, ובהתאם להנחיות מפקד האימון.
    + עליך למלא את הנספח תוך ניתוח הסיכונים על פי הסעיפים המופיעים בו בהמשך.
    + לאחר אישור נספח 24 על ידי מאשר האימון, כלל הרשום הינו בגדר פקודה ומחויב ביצוע ביום האימון עצמו ובהכנות לאימון.
    + הנספח יאושר ב-24 השעות שיקדמו למטווח.
  + *סעיף זה ימולא ע״י מנהלי המטווח*
    #v(-0.75em)
    תיק התרגיל נקרא על ידי והובן וכן בוצעו כל ההכנות המחייבות על פי הוראות הבטיחות לקראת התרגיל וכן ע״פ #underline[תיק המטווח והנחיות מ. האימון].
    #v(-0.75em)
    #signature-line
    #v(-0.75em)
    #signature-line
    #v(-0.75em)
    #signature-line
  + *סעיף זה ימולא ע״י מפקד האימון*
    #v(-0.75em)
    תיק התרגיל נקרא על ידי והובן וכן בוצעו כל ההכנות המחייבות על פי הוראות הבטיחות לקראת התרגיל וכן ע״פ #underline[תיק המטווח].
    #v(-0.75em)
    #signature-line
  + *סעיף זה ימולא ע״י מפקדו של מפקד האימון*
    #v(-0.75em)
    בוצע אישור תוכניות והוצג נספח 24, כמו כן פורטו ההנחיות והמגבלות לביצוע.
    #v(-0.75em)
    #signature-line
  + *כללי*
    + תאריך המטווח - #event-date
    + שטח אש - #fire-area
    + סד״כ סגל - #staff-count
    + סד״כ חיילים - #soldiers-count
    + יחס חניכה במטווח - #ratio
    + חניכה בחצר האחורית - #outdoor-ratio
  + *מז״א*
    + מז״א צפוי - #expected-weather
    + הכנות וציוד נדרש - #required-preparations
    + מגבלות ואישורים נדרשים - #required-approvals
  + *כוחות שכנים*
    + ינותח וימולא ע״י מפקד/ת האימון.
    + נתח/י את נושא הכוחות השכנים, הצמודים או הסמוכים לשטח ביצוע התרגיל.
    + פרט/י בטבלה:

      #table(
        columns: (1fr, 1fr, 1fr, 1fr, 1fr),
        [שם הכוח], [אות קריאה וקשר], [מיקומו], [התניות, ג״ג], [הערות],
        ..neighbor-forces.map((force) => (
          [#force.at("name", default: "")],
          [#force.at("frequency", default: "")],
          [#force.at("location", default: "")],
          [#force.at("borders", default: "")],
          [#force.at("notes", default: "")],
        )).flatten(),
      )
  + *וידוא מוכנות לשטח*

    #table(
      columns: (1fr, 1fr, 1fr),
      [מס״ד], [בעל תפקיד], [פרטים/טלפון],
      [1], [רכב ונהג פינוי], [#driver-phone],
      [2], [חובש/ת תורנ/ית בשטח], [#paramedic-phone],
      [3], [יעד פינוי], [#evacuation-destination],
      [4], [כשירות רפואית של החיילים], [#health-conditions],
      [5], [סריקת נפלים (מי? מתי?)], [#pod-scan],
      [6], [אבטחת אמת (כ״כ)], [#emergency-squad],
    )
  + *ניהול סיכונים משתנים*
    + המסגרת המאמנת - #training-framework
    + מצב הסגל - #staff-status
    + כוחות שכנים - #neighbor-forces-status
    + ציוד - #equipment-status
    + #risk-management(risk: risk)
  + *דגשי מאשר האימון*

    #eval(approval-notes, mode: "markup")
  + *נספח דרכ״ש*

    #table(
      columns: (1fr, 1fr, 1fr, 1fr),
      [מספר אישי], [שם פרטי], [שם משפחה], [טלפון],
      ..contact-list.map((contact) => (
        [#contact.at("personal-number", default: "")],
        [#contact.at("name", default: "")],
        [#contact.at("family-name", default: "")],
        [#contact.at("phone", default: "")],
      )).flatten()
    )
]