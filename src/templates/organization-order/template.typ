#let organization-order(
  general: "",
  goals: "",
  method: "",
  rationale: "",
  schedule: (),
  responsibilities: (),
  highlights: "",
  ..ignored,
) = [
  #let sections = ()
  #if general != "" { sections.push([*כללי*#parbreak()#eval(general, mode: "markup")]) }
  #if goals != "" { sections.push([*מטרות*#parbreak()#eval(goals, mode: "markup")]) }
  #if method != "" { sections.push([*שיטה*#parbreak()#eval(method, mode: "markup")]) }
  #if rationale != "" { sections.push([*רציונאל*#parbreak()#eval(rationale, mode: "markup")]) }
  #if schedule != none and schedule.len() > 0 {
    sections.push([*לו"ז עקרוני*#parbreak()#table(
      columns: (1fr, 1fr, 1fr, 1fr),
      [שעות], [תוכן], [גורם מעביר], [הערות],
      ..schedule.map((s) => (
        s.at("hours", default: ""),
        eval(s.at("content", default: ""), mode: "markup"),
        s.at("responsible", default: ""),
        eval(s.at("notes", default: ""), mode: "markup"),
      )).flatten()
    )])
  }
  #if responsibilities != none and responsibilities.len() > 0 {
    sections.push([*תחומי אחריות*#parbreak()#table(
      columns: (1fr, 1fr, 1fr),
      [גורם אחראי], [תוכן], [הערות],
      ..responsibilities.map((s) => (
        s.at("responsible", default: ""),
        eval(s.at("content", default: ""), mode: "markup"),
        eval(s.at("notes", default: ""), mode: "markup"),
      )).flatten()
    )])
  }
  #if highlights != "" { sections.push([*דגשים*#parbreak()#eval(highlights, mode: "markup")]) }
  
  #if sections.len() > 0 {
    enum(..sections)
  }
]