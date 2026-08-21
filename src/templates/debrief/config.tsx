import { TemplateInfo } from "../../typst";
import { DATE_MATCHER, datesMustBeFull, debriefChronologicalOrderChecker, debriefLearnedChecker, HOUR_MATCHER, hoursMustBeFull, mustInclude, mustNotIncludeWord } from "../../errorChecking";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  group: "צה״לי",
    name: "תחקיר",
    color: "blue",
    parameters: [
      {
        name: "event-moed",
        label: "מועד האירוע",
        icon: "clock",
        placeholder: "ד׳ במרחשוון התשפ״ה, ה-05/11/2024, בשעה 09:15.",
        tutorial: "תאריך לועזי, עברי ושעה.",
        errorChecker: (v) =>
          hoursMustBeFull(v) ??
          datesMustBeFull(v) ??
          mustInclude(
            v,
            new RegExp(HOUR_MATCHER),
            "צריך לכלול את השעה, למשל 08:00.",
          ) ??
          mustInclude(
            v,
            new RegExp(DATE_MATCHER),
            "צריך לכלול את התאריך הלועזי, למשל 27/04/2025",
          ),
      },
      {
        name: "event-location",
        label: "מקום האירוע",
        icon: "location-dot",
        tutorial: "בסיס, יחידה וכו׳.",
      },
      {
        name: "event-description",
        label: "תיאור האירוע",
        icon: "paragraph",
        tutorial:
          "תיאור כללי (פליטת כדור, מטווחים, מכת חום, הפקרת נשק). התיאור חייב להיות תמציתי, טכני וממוקד מבלי לפרט יתר על המידה כך שהקורא יבין באופן כללי בלבד את אשר אירע ובמידת הצורך יחליט באם ברצונו להעמיק את קריאתו בתחקיר.",
      },
      {
        name: "event-results",
        label: "תוצאות האירוע",
        icon: "circle-exclamation",
        tutorial:
          "האם היו נפגעים ומה הנזק (ציון נפגעים/נזק לרכוש - א.נ.א.נ. למשל).",
      },
      {
        name: "event-participants",
        label: "משתתפים בתחקיר",
        icon: "user-group",
        isTypst: true,
        tutorial:
          "שם מלא, דרגה, מספר אישי. יש לרשום את משתתפי התחקיר ברשימה - אחד מתחת לשני. יש לרשום מיהו הגורם המתחקר הראשי (בעל הדרגה הבכירה בתחקיר).",
        errorChecker: (v) =>
          mustInclude(
            v,
            /מתחקר.*ראשי.?/,
            "יש להגדיר מתחקר/ת ראשי/ת לתחקיר! לא מצאתי ״מתחקר ראשי״ או ״מתחקרת ראשית״, אנא וודאו שנית.",
          ),
      },
      {
        name: "background",
        label: "ממצאי רקע",
        lines: 3,
        tutorial:
          "תיאור כללי של מידע המציין את ממצאי המסגרת כרקע לתיאור האירוע. התיאור הינו מצומצם וחיוני להבנת הרצף הכרונולוגי ובלעדיו לא ניתן להבין את ההתרחשות.",
        isTypst: true,
      },
      {
        name: "chronological-order",
        label: "רצף כרונולוגי",
        lines: 3,
        tutorial:
          "תיאור עובדתי של ההרחשויות באירוע על פי הסדר הכרונולוגי עם תאריך כל פעם שמשתנה ושעה בכל סעיף. על כותב/ת התחקיר לתת תיאור מלא של רצף ההתרחשות.",
        isTypst: true,
        typstChecker: debriefChronologicalOrderChecker,
      },
      {
        name: "additional-background",
        label: "ממצאים נוספים",
        lines: 3,
        tutorial:
          "ממצאים שלא ידענו בזמן האירוע, או שלא קרו בסדר הכרונולוגי אך מצביעים על תהליכים הקשורים לתוצאות האירוע. יש חשיבות לציינם על מנת לתמוך במסקנות.",
        isTypst: true,
      },
      {
        name: "causes",
        label: "גורמים",
        lines: 3,
        tutorial: (
          <span>
            ליבת התחקיר. המסקנות הינן התוצר של סיכום הממצאים.{" "}
            <b>יש לכתוב בזמן הווה!</b>
            <br />
            גורם ישיר - קביעת הגורם שגרם באופן מיידי לאירוע הבטיחות (בדרך כלל
            שגיאה או תקלה) גורם עקיף - התנאים והנסיבות שאפשרו, תרמו או השפיעו על
            האירוע
          </span>
        ),
        isTypst: true,
        errorChecker: (v) =>
          mustNotIncludeWord(
            v,
            "היה",
            "מסקנות צריכות להיות מנוסחות בזמן הווה! מצאתי את המילה ׳היה׳, אנא וודאו שניסחתם בזמן הווה.",
          ),
      },
      {
        name: "mistakes",
        label: "תקלות ושגיאות",
        lines: 3,
        tutorial: (
          <span>
            תקלה - אי ביצוע נכון של משימה כתוצאה מחריגה של פקודה או הנחייה.
            <br />
            שגיאה - אי ביצוע נכון של משימה כתוצאה מטעות בשיקול דעת.
          </span>
        ),
        isTypst: true,
        errorChecker: (v) =>
          mustNotIncludeWord(
            v,
            "היה",
            "מסקנות צריכות להיות מנוסחות בזמן הווה! מצאתי את המילה ׳היה׳, אנא וודאו שניסחתם בזמן הווה.",
          ),
      },
      {
        name: "notable-mentions",
        label: "נק׳ ראויות לציון",
        lines: 3,
        isTypst: true,
        tutorial: "מסקנות חיוביות לשימור - נדרש בכל תחקיר.",
        errorChecker: (v) =>
          mustNotIncludeWord(
            v,
            "היה",
            "מסקנות צריכות להיות מנוסחות בזמן הווה! מצאתי את המילה ׳היה׳, אנא וודאו שניסחתם בזמן הווה.",
          ),
      },
      {
        name: "learned",
        label: "לקחים",
        lines: 3,
        tutorial: (
          <span>
            תכלית התחקיר. מימוש המסקנות לצורך תיקון ליקוי או מילוי של חסר על מנת
            ליצור מניעה עתידית של תאונות ותקריות. הלקחים יהיו אפקטיביים ויביאו
            לחלופה טובה ובטוחה.
            <br />
            <b>
              יש לקבוע מסגרת לוח זמנים ברורה -{" "}
              <u>אחראי/ת ותג״ב, מודגשים ועם קו תחתון</u>.
            </b>
          </span>
        ),
        isTypst: true,
        placeholder:
          "1. על מוביל הסיור לוודא שליטה בכוח אדם והימצאות נשקים אצל צוערי הצוות בכל מעבר מקום בסיור. באחריות מוביל הסיור, שוטף.",
        typstChecker: debriefLearnedChecker,
      },
      {
        name: "suggestions",
        label: "המלצות",
        lines: 3,
        tutorial:
          "הלקחים שאין ביכולת ובסמכות המתחקר ליישם. תחקיר של מפקד שבו יש המלצות לרמה הממונה ללא לקחים הוא בעייתי, שכן מטרת התחקיר ליצור למידה ברמת המתחקר ומטה.",
        isTypst: true,
        placeholder:
          "1. ממליץ לבצע נוהל ״צהוב בעיניים״ בכל עלייה על אוטובוס כחלק מאחריות השליטה בכוח האדם והציוד.",
      },
    ],
  };