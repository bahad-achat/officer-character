#let meeting-summary(meeting-date: "", meeting-title: "", meeting-purpose: "", meeting-participants: "", meeting-summary-and-tasks: "") = [
  + *כללי*
    + בתאריך #meeting-date התקיים דיון בנושא #meeting-title.
    + מהות הדיון: #meeting-purpose.
    + המשתתפים בדיון:
      
      #eval(meeting-participants, mode: "markup")
  + *סיכום מפקד וחלוקת אחריות*
  
    #eval(meeting-summary-and-tasks, mode: "markup")
]