#let safra-veseifa(introduction: "", question-1: "", question-2: "", question-3: "", question-4: "", question-5: "", summary: "", sources: "", book-name: "", book-cover: "", author-hierarchy: "") = [
  #if book-name != "" [
    #set align(center)
    #set text(size: 24pt)

    #v(-0.5em)

    #if book-cover != "" [
      #box(height: 10cm, image(book-cover))
    ]

    #v(-0.75em)

    *#book-name*
    
    #v(-0.75em)

    #context { s("מגיש: ", "מגישה: ") + author-state.final() }

    #v(-0.75em)

    #author-hierarchy

    #pagebreak()
  ]

  #if introduction != "" [
    *מבוא לעבודה*
    
    #eval(introduction, mode: "markup")

    #pagebreak()
  ]

  #let questions = (question-1, question-2, question-3, question-4, question-5).filter(q => q != "")
  #if questions.len() > 0 [
    *גוף העבודה*

    #enum(..questions.map(q => eval(q, mode: "markup")))

    #pagebreak()
  ]

  #if summary != "" [
    *סיכום העבודה*

    #eval(summary, mode: "markup")
  ]

  #if sources != "" [
    #v(1.5em)
    *מקורות*
    
    #eval(sources, mode: "markup")
  ]
]