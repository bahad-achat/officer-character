#let independence-day-award-recommendation(commander-name: "", commander-job: "", soldier-name: "", soldier-job: "", familiarity-time: "", is-outstanding: "", is-central-figure: "", is-team-player: "", did-initiate: "", did-mentor: "", is-leader: "", extra: "", outstanding-attribute: "") = [
  + *פרטי המפקד/ת והחייל/ת*

    #table(
      columns: (1fr, 1fr),
      [*שם המפקד/ת*], [#commander-name],
      [*תפקיד המפקד/ת*], [#commander-job],
      [*שם החייל/ת*], [#soldier-name],
      [*תפקיד החייל/ת*], [#soldier-job],
      [*זמן ההיכרות המקצועית*], [#familiarity-time],
    )
  + *מאפיינים מקצועיים*
    + *האם החייל/ת בולט באיכות ומקצועיות עבודתו?* נמק/י.

      #eval(is-outstanding, mode: "markup")
  + *מאפיינים תעסוקתיים אישיים*
    + *האם החייל/ת מהווה גורם מרכזי ביחידה (דוגמה אישית, דמות סמכות וכדומה)?* פרט/י ונמק/י.

      #eval(is-central-figure, mode: "markup")
    
    + *האם המועמד/ת תורמ/ת ומעודד/ת עבודת צוות (אוירה טובה, נעזרים בעמיתיהם וכדומה)?* פרט/י ונמק/י.

      #eval(is-team-player, mode: "markup")
  + *יוזמות/שינויים/פרויקטים*
    + *האם יזמ/ה שינוי משמעותי ו/או קידום משמעותי בתהליכי עבודה, אילו תוצאות הניבו יוזמות אלו?*

      #eval(did-initiate, mode: "markup")
  + *חניכה*
    + *האם חנכ/ה חייל/ת חדש/ה ו/או חנכ/ה חייל/ת חניכה מקצועית?* אנא פרט/י.

      #eval(did-mentor, mode: "markup")
  + *מאפיינים ניהוליים (במידה ולמועמד/ת יש לפחות כפיפ/ה אחד/אחת)*
    + *האם החייל נתפס כממונה המגלה כושר הובלה ומנהיגות, מעודד ודוחף את חייליו למצוינות ומעודד חדשנות וכדומה?* פרט/י ונמק/י.

      #eval(is-leader, mode: "markup")
  + *התייחסות פתוחה*
    + *במידה ויש מידע חשוב נוסף אשר בגינו הינך חושב/ת שהמועמד/ת ראוי/ה להיבחר כחייל/ת מצטיינ/ת, ולא ניתן לו המקום, עד כה, אנא פרט/י ונמק/י.*

      #eval(extra, mode: "markup")
  + *הצטיינות*
    + *מהו המאפיין העיקרי בגינו הינך חושב שהעובד/ת בולט/ת מעל כל החיילים, אשר מזכה אותם להיות חיילים מצטיינים?*

      #eval(outstanding-attribute, mode: "markup")
]