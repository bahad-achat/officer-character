#let special-population-meeting-summary(personal-number: "", soldier-name: "", marital-status: "", date-of-enlistment: "", address: "", job-title: "", special-population-type: "", family-background: "", aliyah: "", address-details: "", family-support: "", needs-housing: "", is-satisfied-housing: "", financial-difficulties: "", work-permit: "", financial-support: "", social-adjustment: "", tash-satisfaction: "", issues: "", evacuation-time: "", evacuation-benefits: "", parents-job: "", evacuation-registered: "", difficult-issues: "", evacuation-job-issues: "", submission-date: "") = [
  #set table(
    fill: none
  ) 
  #show table.cell: set text(weight: "regular")

  #table(
    columns: 12 * (1fr, ),
    table.cell(colspan: 3)[*מספר אישי*],
    table.cell(colspan: 3)[*שם החייל/ת*],
    table.cell(colspan: 3)[*מצב משפחתי*],
    table.cell(colspan: 3)[*תאריך גיוס*],
    table.cell(colspan: 3)[#personal-number],
    table.cell(colspan: 3)[#soldier-name],
    table.cell(colspan: 3)[#marital-status],
    table.cell(colspan: 3)[#date-of-enlistment],
    table.cell(colspan: 4)[*כתובת מגורים*],
    table.cell(colspan: 4)[*תפקיד החייל/ת ביחידה*],
    table.cell(colspan: 4)[*סוג אוכלוסיה מיוחדת*],
    table.cell(colspan: 4)[#address],
    table.cell(colspan: 4)[#job-title],
    table.cell(colspan: 4)[#special-population-type],
  )

  + *רקע כללי*
    + רקע משפחתי: #family-background
    + באם החייל/ת עולה חדש/ה - האם עלו ארצה בגופם, ארץ עלייה, מועד עלייה, באילו קשיים נתקלו בארץ ובמהלך שירותם הצבאי: #aliyah
    + מקום מגורי החייל: #address-details
    + *באם החייל/ת מתגורר עם משפחתו*
      + האם קיים גורם אשר זקוק לתמיכת החייל/ת? אם כן, פרט/י: #family-support
      + האם זקוק/ה לפתרון דיור צה״לי? מדוע? #needs-housing
    + באם החייל/ת מתגורר/ת בפתרון דיור צה״לי - האם הם שבעי רצון מפתרון זה? האם הם מעוניינים בפתרון דיור חלופי?

      #eval(is-satisfied-housing, mode: "markup")
  + *מצב כלכלי*
    + האם החיל/ת נתקל בקשיים כלכליים מיוחדים? אם כן, כיצד הם באים לידי ביטוי? #financial-difficulties
    + האם לחייל/ת היתר עבודה? אם כן, האם הם מממשים אותו? אם לא, מדוע? #work-permit
    + האם החייל/ת מימש/ה אחד מערוצי הסיוע הבאים: חופשה מיוחדת כלכלית/מענק/הלוואה/מענקי מזון/קרן סיוע? אם לא, האם מעוניינ/ת באחד מערוצים אלו? פרט/י: #financial-support
  + *הסתגלות החייל/ת ביחידה*
    + הסתגלות חברתית של החייל/ת ביחידה (מצב חברתי, האם החייל/ת מרוצה בשיבוצם): #social-adjustment
    + הטבות ת״ש - האם החייל/ת שבעי רצון מטיפול הת״ש ביחידה? #tash-satisfaction
    + בעיות אשר החייל/ת העלו ונושאים לטיפול: #issues
  + *אוכלוסיית מפונים*
    + כמה זמן משפחת החייל/ת מפונה מביתם? #evacuation-time
    + האם משפחת החייל/ת מקבלת את ההטבות שזכאית אליהן מטעם המדינה? #evacuation-benefits
    + האם הורי החייל/ת עזבו את מקום עבודתם? האם הם מודעים שעשויים להיות זכאים למענק חזרה לעבודה? #parents-job
    + האם משפחת החייל/ת נרשמו כמפונים דרך הביטוח הלאומי? #evacuation-registered
    + האם קיימות בעיות חריגות? #difficult-issues
    + העם בעקבות הפינוי קיימת מורכבות עם שיבוץ החייל/ת? #evacuation-job-issues
  + איחלתי לחייל/ת בהצלחה.
  + *העברתי את פורמט סיכום הראיון לידי מש״קית הת״ש בתאריך #submission-date.*

  #post-signature-state.update([
    #rect(width: 100%, inset: 1em)[
      *התייחסות מש״קית הת״ש:* #underline(stroke: black, text(white)[#range(222).map((_) => "_ ").join("")])

      *צעדים להמשך טיפול:* #underline(stroke: black, text(white)[#range(45).map((_) => "_ ").join("")])
    ]

    #rect(width: 100%, inset: 1em)[
      *התייחסות קצינת ת״ש (תקינות הראיון, פתיחת בקשות/החתמת ויתור):* #underline(stroke: black, text(white)[#range(135).map((_) => "_ ").join("")])

      #v(1em)

      #set table(
        fill: none
      ) 

      #table(
        columns: (1.5fr, 1fr, 1.5fr, 1.5fr),
        column-gutter: 1em,
        stroke: (x, y) => if (y == 1) { (top: 1pt) } else { none },
        [], [], [], [],
        [שם + משפחה], [מספר אישי], [תאריך], [חתימה],
      )
    ]
  ])
]