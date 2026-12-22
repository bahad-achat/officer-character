#let letter-in-memory(person-name: "", introduction-line: "", leading-values: "", person-quote: "", is-male: "כן", submitters: "", photo: "", rank: "") = [
  #set text(lang: "he", font: "David CLM", size: 18pt)
  #set par(justify: true, spacing: 1.4em, linebreaks: "simple")

  #table(stroke: none, columns: (1fr, auto), [
    #box(height: 50pt, image("assets/idf-logo.png"))
    #h(10pt)
    #box(height: 50pt, image("assets/logo.png"))

    #text(size: 20pt, spacing: 250%)[פרויקט ״מגש הכסף״ - #rank.trim() #person-name.trim() ז״ל]
  ], [
    #if photo != "" [
      #box(height: 150pt, image(photo))
    ]
  ])

  #eval(introduction-line, mode: "markup")
  
  #if is-male == "כן" [
    לאחר שהעמקתי בדמותו של #person-name.split(" ").at(0), הבחנתי בערכים המובילים שאקח איתי הלאה מדמותו:
  ] else [
    לאחר שהעמקתי בדמותה של #person-name.split(" ").at(0), הבחנתי בערכים המובילים שאקח איתי הלאה מדמותה:
  ]
    
  #eval(leading-values, mode: "markup")
  
  #if is-male == "כן" [
    בחרתי במשפט שמבטא את אישיותו של #person-name.split(" ").at(0), שמשקף את רוחו וערכיו:
  ] else [
    בחרתי במשפט שמבטא את אישיותה של #person-name.split(" ").at(0), שמשקף את רוחה וערכיה:
  ]

  #[
    #set text(size: 20pt, spacing: 250%)
    #set align(center)
    #eval(person-quote, mode: "markup")
  ]

  #v(1fr)

  #[
    #set text(size: 15.5pt)
    #submitters
  ]
]