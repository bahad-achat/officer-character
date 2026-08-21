#let cadet-tutors-cadet-feedback(phenomena: (), overview: "") = [
  #for phenomenon in phenomena [
    #text(size: 16pt)[*ציר ה#phenomenon.at("axis", default: ""): #phenomenon.at("name", default: "")*]

    *הסבר קצר על התופעה: * #phenomenon.at("explanation", default: "")

    *דוגמאות לתופעה:*

    #eval(phenomenon.at("examples", default: ""), mode: "markup")

    *חשיבות התופעה לקצין בצבא ההגנה לישראל:* #phenomenon.at("importance", default: "")

    #if phenomenon.at("extras", default: "") != "" [
      *נוסף:* #phenomenon.at("extras", default: "")
    ]


  ]

    *הערכה כללית על ההתנסות:*

    #eval(overview, mode: "markup")
]