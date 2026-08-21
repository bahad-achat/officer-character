#let alon-plan-tour(
  main-mission: "", guidelines: "", main-message: "", 
  why: "", targets: (), 
  target-audience: "", audience-reaction: "", 
  timing: "", conditions: "", stations: (), 
  ..ignored
) = [
  + *משימה*
    + *כיצד #s("אתה מגדיר", "את מגדירה") את משימותיך העיקריות בסיור, ואילו תחומי אחריות נגזרים מהן?*
      
      #eval(main-mission, mode: "markup")
    
    + *למה #s("תצטרך ותשאף", "תצטרכי ותשאפי") לשים לב במהלך הסיור?*
      
      #eval(guidelines, mode: "markup")
    
    + *מהו הקו המנחה שילווה את הסיור לאורכו? מה המסר המרכזי אותו #s("תרצה", "תרצי") להעביר במהלך הסיור?*
      
      #eval(main-message, mode: "markup")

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
    + *מי קהל היעד שלך בהתנסות?*
      
      #target-audience
    
    + *כיצד #s("אתה מצפה", "את מצפה") שקהל היעד יתנהג ויגיב במהלך ההתנסות?*
      
      #eval(audience-reaction, mode: "markup")

  + *הקשר*
    + *באיזה שבוע המשימה תועבר, ומדוע לדעתך דווקא בשבוע זה?*
      
      #eval(timing, mode: "markup")
    
    + *באילו תנאים תקיימו את ההתנסות ובאילו עזרים תשתמשו?*
      
      #eval(conditions, mode: "markup")

  + *שלד הסיור*
    
    #table(
      columns: (1fr, 3fr, 1fr, 1.5fr),
      [*השלב בשיעור*], [*התוכן שיועבר*], [*הזמן המוקצה*], [*עזרי הדרכה במידה וקיימים*],
      ..stations.map((s) => (
        s.at("stage", default: ""),
        eval(s.at("content", default: ""), mode: "markup"),
        s.at("time", default: ""),
        eval(s.at("tools", default: ""), mode: "markup")
      )).flatten()
    )
]