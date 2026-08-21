#let form-d1(unit-details: "", event-details: "", event-location: "", event-participants: "", event-schedule: "", event-date: "", food-and-drink: "", event-instructor: "", dress-code: "", gift-distribution: "", safety-officer: "", medical-response: "", weather-forecast: "", weather-notes: "", physical-effort: "", security-notes: "", transportation: "", safety-issues: (), safety-book: "") = [
  + *כללי*
    + *פרטי היחידה הצבאית:* #unit-details
    + *פרטי סוג הפעילות:* #event-details
    + *מיקום ומסלול הפעילות:* #event-location
    + *משתתפי הטיול וסה״כ סד״כ מתוכנן:* #event-participants
    + *לו״ז הפעילות*

      #eval(event-schedule, mode: "markup")
    + *מועד ושעות הפעילות:* #event-date
    + *מענה מזון ושתייה:* #food-and-drink
    + *מענה ההדרכה:* #event-instructor
    + *אופן הלבוש ודגשים אחרים:* #dress-code
    + *חלוקת תשורה:* #gift-distribution
  + *מענה הבטיחות*
    + *קצין הבטיחות:* #safety-officer
    + *מענה רפואי*: #medical-response
    + *תחזית מטאורולוגית צפויה ליום הפעילות:* #weather-forecast
    + *דגשים הנוגעים למזג האוויר*
      
      #eval(weather-notes, mode: "markup")
    + *דגשים הנוגעים למאמץ פיזי*
    
      #eval(physical-effort, mode: "markup")
    + *דגשים הנוגעים לאבטחה*

      #eval(security-notes, mode: "markup")
    + *מענה ההיסעים ודרכי הגעה*

      #eval(transportation, mode: "markup")
    + *ניתוח נקודות התורפה הבטיחותיות (נת״בים) נוספות בפעילות:*

      #table(
        columns: (1fr, 1fr, 1fr, 1fr, 1fr),
        [מס״ד], [שלב בפעילות], [תיאור הנת״ב], [פעילות מניעה ובקרה], [הערות],
        ..safety-issues.enumerate().map(((index, issue)) => (
          [#(index + 1)],
          [#issue.at("stage", default: "")],
          [#issue.at("description", default: "")],
          [#issue.at("preventive-action", default: "")],
          [#issue.at("notes", default: "")],
        )).flatten(),
      )
    + *במקרה של סיור במכון/באתר מורשת/נופש במתקני ״יחד למען החייל״:* #safety-book
]