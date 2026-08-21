#let risk-management(event-details: "", risk: ()) = {
  if event-details != "" [
    *פרטי האירוע*
    
    #eval(event-details, mode: "markup")
  ]

  table(
    columns: (3fr, 3fr, 3fr, 3fr, 1fr, 1fr, 1fr, 3fr , 1fr, 1fr, 1fr, 3fr),
    [שלב במשימה], [סכנה], [סיכון], [גורם 5M], table.cell(colspan: 3)[הערכת סיכון ראשונה], [פעילות מתקנת], table.cell(colspan: 3)[הערכת סיכון שנייה], [אחראי לביצוע],
    ..risk.map((r) => (
      r.at("stage", default: ""),
      r.at("danger", default: ""),
      r.at("risk", default: ""),
      r.at("cause-5m", default: ""),
      r.at("probability-1", default: ""),
      r.at("danger-level-1", default: ""),
      r.at("assessment-1", default: ""),
      r.at("preventive-measures", default: ""),
      r.at("probability-2", default: ""),
      r.at("danger-level-2", default: ""),
      r.at("assessment-2", default: ""),
      r.at("responsible", default: "")
    )).flatten()
  )
}