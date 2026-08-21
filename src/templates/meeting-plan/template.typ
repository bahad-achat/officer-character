#let meeting-plan(
  meeting-date: "",
  meeting-title: "",
  meeting-target: "",
  meeting-duration: "",
  meeting-leader: "",
  meeting-location: "",
  meeting-invitees: "",
  meeting-schedule: "",
  meeting-responsibilities: "",
  meeting-highlights: "",
  ..ignored,
) = [
  + *כללי*
    + בתאריך #meeting-date יתקיים דיון בנושא #meeting-title.
    + מטרת הדיון: #meeting-target.
    + משך הדיון: #meeting-duration.
    + מוביל/ת הדיון: #meeting-leader.
    + מיקום: #meeting-location.
    + מוזמנים:
    
      #eval(meeting-invitees, mode: "markup")
  + *לוח זמנים*

    #table(
      columns: (1fr, 1fr, 1fr, 1fr),
      [נושא], [מוביל/ה], [משתתפים], [זמן],
      ..meeting-schedule.map((s) => (
        s.at("subject", default: ""),
        s.at("leader", default: ""),
        s.at("participants", default: ""),
        s.at("time", default: ""),
      )).flatten()
    )
  + *תחומי אחריות*

    #eval(meeting-responsibilities, mode: "markup")
  + *דגשים*

    #eval(meeting-highlights, mode: "markup")
]