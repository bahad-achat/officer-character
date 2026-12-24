// In the preview a field starts with marks that aren't seen.
#let risk-text(value) = value.replace(regex("[\u{200b}-\u{200f}\u{2060}-\u{2064}\u{feff}]"), "").trim()

// The color of an assessment in the table of risks: acceptable, medium, high.
#let risk-color(assessment) = {
  if type(assessment) != str {
    return none
  }
  let text = risk-text(assessment)
  if text.match(regex("^(10|[0-9])$")) == none {
    none
  } else if int(text) >= 9 {
    rgb("#ff6b5e")
  } else if int(text) >= 5 {
    rgb("#ffe14d")
  } else {
    rgb("#6fd27a")
  }
}

#let risk-management(event-details: "", risk: ()) = {
  if event-details != "" [
    *פרטי האירוע*
    
    #eval(event-details, mode: "markup")
  ]

  let assessment(r, name) = {
    let value = r.at(name, default: "")
    table.cell(fill: risk-color(value), value)
  }

  // A probability or a severity may be written as a whole word, which needs
  // a wider column. A table that only has the letters that were written
  // before is laid out as it always was.
  let ratings = ("probability-1", "danger-level-1", "probability-2", "danger-level-2")
  let words = ("גבוהה", "בינונית", "נמוכה", "זניחה", "חמורה")
  let letters = ("ג'", "ב'", "נ'", "ז'", "ח'", "A", "B", "C")
  let values = risk.map((r) => ratings.map((name) => {
    let value = r.at(name, default: "")
    if type(value) == str { risk-text(value).replace("׳", "'") } else { "" }
  })).flatten()
  let has-words = values.any((value) => value in words) or not values.any((value) => value in letters)
  let rating-width = if has-words { 2.5fr } else { 1fr }
  let rating(r, name) = {
    let value = r.at(name, default: "")
    if has-words { table.cell(inset: (x: 2pt), value) } else { value }
  }

  table(
    columns: (3fr, 3fr, 3fr, 3fr, rating-width, rating-width, 1fr, 3fr, rating-width, rating-width, 1fr, 3fr),
    [שלב במשימה], [סכנה], [סיכון], [גורם 5M], table.cell(colspan: 3)[הערכת סיכון ראשונה], [פעילות מתקנת], table.cell(colspan: 3)[הערכת סיכון שנייה], [אחראי לביצוע],
    ..risk.map((r) => (
      r.at("stage", default: ""),
      r.at("danger", default: ""),
      r.at("risk", default: ""),
      r.at("cause-5m", default: ""),
      rating(r, "probability-1"),
      rating(r, "danger-level-1"),
      assessment(r, "assessment-1"),
      r.at("preventive-measures", default: ""),
      rating(r, "probability-2"),
      rating(r, "danger-level-2"),
      assessment(r, "assessment-2"),
      r.at("responsible", default: "")
    )).flatten()
  )
}
