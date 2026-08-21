#let middle-review(general-feelings: "", personal-goals: "", good: "", bad: "", feeling-in-group: "", feeling-officers: "", important-moment: "", future-tasks: "", notes: "") = [
  + *מטרה:* מוכנות הצוער לחוו״ד האמצע מול המפק״ץ, יעילות המופע ועיבוד אישי של ההכשרה עד כאן.
  + *כללי*

    + *תחושות כלליות:* #general-feelings
    + *התייחסויות ליעדים האישיים שנקבעו בתחילת ההכשרה ואיפה אני מרגיש/ה שאני עומד/ת מולם?*

      #eval(personal-goals, mode: "markup")
    + *לשימור*

      #eval(good, mode: "markup")
    + *לשיפור*

      #eval(bad, mode: "markup")
  + *איך אני מרגיש/ה בפלוגה ובצוות?* #feeling-in-group
  + *איך אני מרגיש/ה אל מול הסגל (מפק״ץ/מ״פ)?* #feeling-officers
  + *רגע או תוכן בהכשרה שהיו משמעותיים עבורי:* #important-moment
  + *דיוק יעדים להמשך: במה אני הולכ/ת להתמקד בהמשך הדרך?* #future-tasks
  + *התייחסויות נוספות*

    #eval(notes, mode: "markup")
]