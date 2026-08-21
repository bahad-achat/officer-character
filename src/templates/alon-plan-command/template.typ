#let alon-plan-command(
  role: "", duration: "",
  main-mission: "", success: "", tutor-highlights: "",
  why: "", targets: (),
  team-state: "", leadership-concept: "", followers-management: "",
  context-theme: "", context-env: "",
  content-opening: "", time-opening: "", content-body: "", time-body: "", content-end: "", time-end: "",
  ..ignored
) = [
  + *כללי*
    + *מה התפקיד #s("שקיבלת", "שקיבלת")?*
      
      #role
    
    + *מהו משך ההתנסות?*
      
      #duration

  + *משימה*
    + *כיצד #s("אתה מגדיר", "את מגדירה") את משימותיך העיקריות בהתנסות, ואילו תחומי אחריות נגזרים מהן במסגרת התפקיד?*
      
      #eval(main-mission, mode: "markup")
    
    + *מה #s("תגדיר", "תגדירי") כהצלחה במשימה?*
      
      #eval(success, mode: "markup")
    
    + *על אילו נקודות היית #s("רוצה", "רוצה") שהחונך ישים דגש לאורך ההתנסות, וכן, במשוב בסיום ההתנסות?*
      
      #eval(tutor-highlights, mode: "markup")

  + *מנהיג*
    + *למה #s("אתה חושב שקיבלת", "את חושבת שקיבלת") את ההתנסות?*
      
      #eval(why, mode: "markup")
    
    + *אילו יעדים #s("אתה מציב", "את מציבה") לעצמך במסגרת ההתנסות?*
      #table(
        columns: (1fr, 1.5fr, 1.5fr, 1fr),
        [*יעד*], [*אתגרים שאני צופה בעמידה ביעד*], [*איך אתמודד עם האתגרים הצפויים*], [*מדדים להצלחה*],
        ..targets.map((t) => (
          eval(t.at("target", default: ""), mode: "markup"),
          eval(t.at("challenges", default: ""), mode: "markup"),
          eval(t.at("how-to-handle", default: ""), mode: "markup"),
          eval(t.at("metrics", default: ""), mode: "markup")
        )).flatten()
      )

  + *מונהגים*
    + *מה מצב הצוות/הפלוגה בנקודת זמן זו? מה #s("אתה מצפה", "את מצפה") שיהיה מצב הצוות/הפלוגה בסוף ההתנסות?*
      
      #eval(team-state, mode: "markup")
    
    + *כיצד תפיסת הפיקוד שלך תבוא לידי ביטוי במהלך ההתנסות?*
      
      #eval(leadership-concept, mode: "markup")
    
    + *איך #s("אתה מתכנן", "את מתכננת") להתנהל מול הפקודים - הנעתם ליעד, התמודדות עם מצבי התנגדות ושחיקה?*
      
      #eval(followers-management, mode: "markup")

  + *הקשר*
    + *מה הנושא המרכזי במהלך ההתנסות שלך (נושא יומי/שבועי), ואיך נושא זה יבוא לידי ביטוי בהתנסות?*
      
      #eval(context-theme, mode: "markup")
    
    + *מה בסביבה עשוי לסייע לך? מה עלול לעכב אותך בהצלחתך?*
      
      #eval(context-env, mode: "markup")
  
  #if content-opening != "" or time-opening != "" or content-body != "" or time-body != "" or content-end != "" or time-end != "" [
    + *שלד השיעור*
      
      #table(
        columns: (1fr, 3fr, 1fr),
        [*השלב בשיעור*], [*התוכן שיועבר*], [*הזמן המוקצה*],
        [פתיחה], [#eval(content-opening, mode: "markup")], [#time-opening],
        [גוף], [#eval(content-body, mode: "markup")], [#time-body],
        [סיכום], [#eval(content-end, mode: "markup")], [#time-end]
      )
  ]
]