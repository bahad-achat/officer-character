#let form-870(date: "", force: "", unit: "", course: "נחשון", author-first-name: "", author-phone-number: "", cadet-first-name: "", cadet-number: "", months-under-command: "", familiarity: "", current-job-title: "", strength: (), weakness: (), ratings-1: "", ratings-2: "", ratings-3: "", ratings-4: "", ratings-5: "", ratings-6: "", ratings-7: "", ratings-8: "", ratings-9: "", ratings-10: "", motivation-for-course: "", difficulty-areas: "", relative-quality: "", accept-as-your-worker: "", higher-authority-first-name: "", higher-authority-phone-number: "", higher-authority-familiarity: "", higher-authority-familiarity-months: "", higher-authority-fitness-assessment: "", higher-authority-accept-as-your-worker: "", higher-authority-notes: "") = [
  #set page(
    flipped: true,
    columns: 2,
    margin: 1cm,
  )
  #set text(
    size: 10pt,
    lang: "he",
    font: "David CLM"
  )
  #set par(
    spacing: 0.8em,
  )
  #let ratings = (ratings-1, ratings-2, ratings-3, ratings-4, ratings-5, ratings-6, ratings-7, ratings-8, ratings-9, ratings-10)

  #let x-box = box(width: 100%, height: 100%, {
    place(line(start: (0%, 0%), end: (100%, 100%)))
    place(line(start: (0%, 100%), end: (100%, 0%)))
  })

  #let multiple(name, chosen, options) = {
    for option in options {
      choice-link(name, option, box(table(columns: (auto, auto), stroke: none, align: horizon, inset: 0pt, {
        box(width: 10pt, height: 10pt,  stroke: 1pt, { if option == chosen { x-box } else { none }})
      
        h(5pt)
      },
      { option })))

      h(5pt)
    }
  }
  #let multiple-table(title, options, labels, chosen) = {
    table(
      columns: (1fr, ) + options.map((option) => if option.len() > 20 { 50pt } else { 30pt }),
      align: center + horizon,
      title, ..options,
      ..labels.zip(chosen).enumerate().map(((index, (label, choice))) => {
        (label, ) + options.map((option) => choice-link(
          "ratings-" + str(index + 1),
          option,
          if option == choice {
            [X]
          } else if json("/preview.json") {
            box(width: 100%, height: 0.4em)
          },
        ))
      }).flatten()
    )
  }

  *תאריך:* #date #h(1fr) *חיל:* #force #h(1fr) *יחידה:* #unit #h(1fr) *מיועד לקורס:* #course

  = #table(columns: (20pt + 1em, 1fr), stroke: none, inset: 0pt, align: horizon, box(height: 20pt, image("assets/idf-logo.png")), [חוות דעת על מועמד/ת לקורס קצונה])

  כמפקד/ת, חוות הדעת שלך אודות המועמד/ת מהווה כלי חשוב בעיצוב דור הקצינים והקצינות הבא של צה״ל. לכן, ככל שההערכות יהיו מדויקות יותר, כך תתאפשר קבלת החלטות נכונה ואחראית, הן כלפי המערכת והן כלפי המועמד/ת.

  *פרטי המועמד/ת*

  *שם פרטי בלבד:* #underline[#cadet-first-name] #h(20pt) *מספר אישי:* #underline[#cadet-number]

  == חלק א׳: חוות דעת המפקד/ת הישיר/ה (קצין/ה או נגד/ת)

  *החייל/ת משרת/ת תחת פיקודי* #underline[#months-under-command] חודשים.

  *מידת היכרותי עם החייל/ת:* #multiple("familiarity", familiarity, ("טובה מאוד", "די טובה", "בינונית", "קלושה"))

  *תפקידו/ה הנוכחי של החייל/ת (פירוט ברמת בלמ״ס בלבד):* #underline[#current-job-title]

  #v(1fr)

  *1. תאר/י את המועמד/ת בטבלה הבאה, תוך התייחסות ל-2 נקודות חוזק ו-2 נקודות חולשה וכיצד הן באות לידי ביטוי על ידי הסבר או דוגמה.*

  #table(
    columns: (1fr, 2fr, 4fr),
    align: center + horizon,
    [], [*מאפייני החייל/ת*], [*הסבר/דוגמה*],
    table.cell(rowspan: strength.len())[*נקודות חוזק*], ..strength.enumerate().map(((index, s)) => ([#(index + 1). #s.at("property", default: "")], [#s.at("descriptionOrExample", default: "")])).flatten(),
    table.cell(rowspan: weakness.len())[*נקודות חולשה*], ..weakness.enumerate().map(((index, s)) => ([#(index + 1). #s.at("property", default: "")], [#s.at("descriptionOrExample", default: "")])).flatten(),
    // table.cell(rowspan: 2)[*נקודות חולשה*], [1. #weakness.at(0).at("property")], [#weakness.at(0).at("descriptionOrExample")],
    // [2. #weakness.at(1).at("property")],
    // [#weakness.at(1).at("descriptionOrExample")],
  )

  *2. דרג/י את החייל/ת לפי המאפיינים הבאים (סמן/י X במשבצת המתאימה). שים/י לב! ניתן לבחור עד שלושה מאפיינים בקטגוריה ״גבוה מאוד״ ועד שלושה מאפיינים בקטגוריה ״גבוה״.*

  #multiple-table(
    "מאפיין",
    ("גבוה מאוד", "גבוה", "בינוני", "נמוך", "נמוך מאוד", "לא ניתן להעריך/לא רלוונטי"),
    ("עצמאות בביצוע משימות", "תפקוד יעיל בלחץ ועומס", "קבלת החלטות", "משמעת והסתגלות לצרכי המערכת", "יכולת חשיבה ולמידה עצמית", "עבודת צוות", "אומץ, איתנות וקור רוח (רק לקרביים)", "אסרטיביות ויכולת הובלה", "אחריות והשקעה במשימה", "קבלת ביקורת"),
    ratings
  )

  #colbreak()

  *3. מה מידת המוטיבציה של החייל/ת לצאת קצונה?*

  #multiple("motivation-for-course", motivation-for-course, ("גבוהה מאוד", "גבוהה", "בינונית", "נמוכה", "אינו/ה רוצה לצאת קצונה"))

  *4. באילו תחומים עלול/ה החייל/ת להתקשות בקורס קצינים/בתפקיד?*

  #difficulty-areas

  *5. באיזו מידה מתאים/ה המועמד/ת לקצונה ביחס לחיילים האחרים?*

  #multiple("relative-quality", relative-quality, ("יותר מרוב החיילים בתפקידים דומים", "כמו רוב החיילים בתפקידים דומים", "פחות מרוב החיילים בתפקידים דומים", "אינו/ה מתאים/ה כלל לקצונה"))

  *6. באיזו מידה תהיה/י מוכן/ה לקבל את החייל/ת כקצין/ה תחת פיקודך?*

  #multiple("accept-as-your-worker", accept-as-your-worker, ("במידה רבה מאוד", "במידה רבה", "במידה בינונית", "במידה מועטה", "איני מעוניין/ת כלל"))

  *פרטי המפקד/ת הישיר/ה*

  *שם פרטי בלבד:* #underline[#author-first-name] #h(20pt) *טלפון:* #underline[#author-phone-number]

  #v(1em)

  *שים/י לב! תוכן הטופס חסוי וישמש את הגורמים המקצועיים בלבד. עם זאת, חובה להביא את החוו״ד לעיונו של המועמד ולבצע שיחת משוב לחוות הדעת שנכתבה!*

  חתימת המועמד/ת או הצהרת המפקד/ת שנערכה שיחת משוב לחוות הדעת

  *שם פרטי בלבד:* #underline[#author-first-name] #h(20pt) *חתימה:* #underline(h(80pt)) #h(1fr)

  #v(1fr)

  == חלק ב׳: חוות דעת המפקד/ת של המפקד/ת הישיר/ה

  *1. משך היכרותך עם החייל בחודשים:* #underline[#higher-authority-familiarity-months]

  *מידת ההיכרות:* #multiple("higher-authority-familiarity", higher-authority-familiarity, ("טובה מאוד", "די טובה", "בינונית", "קלושה", "איני יכול/ה להעריך"))

  *2. תאר/י את מידת ההתאמה של החייל/ת לקצונה, תוך התייחסות לנקודות חוזק וחולשה שלו/ה.*

  #underline[#higher-authority-fitness-assessment]

  *3. באיזו מידה תהיה/י מוכן/ה לקבל את המועמד/ת כקצין/ה תחת פיקודך (ללא קשר לאילוצי כ״א)?*

  #multiple("higher-authority-accept-as-your-worker", higher-authority-accept-as-your-worker, ("במידה רבה מאוד", "במידה רבה", "במידה בינונית", "במידה מועטה", "איני מעוניין/ת כלל"))

  *4. הערות נוספות:* #underline[#higher-authority-notes]

  *פרטי המפקד/ת של המפקד/ת הישיר/ה*

  *שם פרטי בלבד:* #underline[#higher-authority-first-name] #h(20pt) *טלפון:* #underline[#higher-authority-phone-number]
]