#let alon-plan-instructional(
  main-mission: "", main-message: "", why: "", targets: (), target-audience: "", audience-reaction: "", timing: "", conditions: "", content-opening: "", time-opening: "", content-body: "", time-body: "", content-end: "", time-end: "", ..ignored
) = [
  + *משימה*
    + *מה היא משימתך העיקרית בהתנסות ואיך #s("אתה תופס", "את תופסת") אותה?*
      
      #eval(main-mission, mode: "markup")
    + *מה המסר המרכזי אותו #s("תרצה", "תרצי") להעביר במהלך ההתנסות?*
      
      #eval(main-message, mode: "markup")
  + *מנהיג*
    + *למה #s("אתה חושב שקיבלת", "את חושבת שקיבלת") את ההתנסות?*
      
      #eval(why, mode: "markup")
    + *אילו יעדים #s("אתה מציב", "את מציבה") לעצמך במסגרת ההתנסות?*
      #table(
        columns: (1fr, 1.5fr, 1.5fr, 1fr),
        [*יעד*], [*אתגרים שאני צופה בעמידה ביעד*], [*איך אתמודד עם האתגרים הצפויים?*], [*מדדים להצלחה*],
        ..targets.map((t) => (
          eval(t.at("target", default: ""), mode: "markup"),
          eval(t.at("challenges", default: ""), mode: "markup"),
          eval(t.at("how-to-handle", default: ""), mode: "markup"),
          eval(t.at("metrics", default: ""), mode: "markup")
        )).flatten()
      )
  + *מונהגים*
    + *מי קהל היעד שלך בהתנסות?*
      
      #target-audience
    + *איך #s("אתה מצפה", "את מצפה") שקהל היעד יתנהג ויגיב במהלך ההתנסות?*
      
      #eval(audience-reaction, mode: "markup")
  + *הקשר*
    + *באיזה שבוע המשימה תועבר, ומדוע לדעתך דווקא בשבוע זה?*
      
      #eval(timing, mode: "markup")
    + *באילו תנאים תקיימו את ההתנסות, ובאילו עזרים תשתמשו?*
      
      #eval(conditions, mode: "markup")
  + *שלד השיעור*
    
    #table(
      columns: (1fr, 3fr, 1fr),
      [*השלב בשיעור*], [*התוכן שיועבר*], [*הזמן המוקצה*],
      [פתיחה], [#eval(content-opening, mode: "markup")], [#time-opening],
      [גוף], [#eval(content-body, mode: "markup")], [#time-body],
      [סיכום], [#eval(content-end, mode: "markup")], [#time-end]
    )
]