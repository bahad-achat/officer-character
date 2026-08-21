#let debrief(
  event-moed: "",
  event-location: "",
  event-description: "",
  event-results: "",
  event-participants: "",
  background: "",
  chronological-order: "",
  additional-background: "",
  causes: "",
  mistakes: "",
  notable-mentions: "",
  learned: "",
  suggestions: "",
  ..ignored,
) = [
  #let sections = ()
  
  #let general-lines = ()
  #if event-moed != "" { general-lines.push([*מועד האירוע:* #event-moed]) }
  #if event-location != "" { general-lines.push([*מקום האירוע:* #event-location]) }
  #if event-description != "" { general-lines.push([*תיאור האירוע:* #event-description]) }
  #if event-results != "" { general-lines.push([*תוצאות האירוע:* #event-results]) }
  #if event-participants != "" { general-lines.push([*משתתפים בתחקיר:*#parbreak()#eval(event-participants, mode: "markup")]) }
  #if general-lines.len() > 0 {
    sections.push([*כללי*#parbreak()#rect(width: 100%, inset: 10pt)[
      #for (i, line) in general-lines.enumerate() {
        if i > 0 { parbreak() }
        line
      }
    ]])
  }

  #let mimzaim-lines = ()
  #if background != "" { mimzaim-lines.push([*ממצאי רקע*#parbreak()#eval(background, mode: "markup")]) }
  #if chronological-order != "" { mimzaim-lines.push([*רצף כרונולוגי*#parbreak()#eval(chronological-order, mode: "markup")]) }
  #if additional-background != "" { mimzaim-lines.push([*ממצאים נוספים*#parbreak()#eval(additional-background, mode: "markup")]) }
  #if mimzaim-lines.len() > 0 {
    sections.push([*ממצאים*#parbreak()#enum(..mimzaim-lines)])
  }

  #let maskanot-lines = ()
  #if causes != "" { maskanot-lines.push([*גורמים*#parbreak()#eval(causes, mode: "markup")]) }
  #if mistakes != "" { maskanot-lines.push([*תקלות ושגיאות*#parbreak()#eval(mistakes, mode: "markup")]) }
  #if notable-mentions != "" { maskanot-lines.push([*נק׳ ראויות לציון*#parbreak()#eval(notable-mentions, mode: "markup")]) }
  #if maskanot-lines.len() > 0 {
    sections.push([*מסקנות*#parbreak()#enum(..maskanot-lines)])
  }

  #if learned != "" {
    sections.push([*לקחים*#parbreak()#eval(learned, mode: "markup")])
  }

  #if suggestions != "" {
    sections.push([*המלצות*#parbreak()#eval(suggestions, mode: "markup")])
  }

  #if sections.len() > 0 {
    enum(..sections)
  }
]