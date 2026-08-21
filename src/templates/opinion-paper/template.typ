#let opinion-paper(introduction: "", background: "", problem-definition: "", topic: "", objectives: "", base-assumptions: "", work-assumptions: "", methods: "", alternatives: "", alternative-analysis-a: "", conclusions-a: "", alternative-analysis-b: "", conclusions-b: "", sensitivity: "", recommendations: "", conclusion: "", bibliography: "") = [
  *מבוא*

  #eval(introduction, mode: "markup")

  *רקע*

  #eval(background, mode: "markup")

  *הגדרת הבעיה*

  #eval(problem-definition, mode: "markup")

  *נושא העמ״ט*

  #eval(topic, mode: "markup")

  *מטרות העמ״ט*

  #eval(objectives, mode: "markup")

  *הנחות יסוד*

  #eval(base-assumptions, mode: "markup")

  *הנחות עבודה*

  #eval(work-assumptions, mode: "markup")

  *שיטות עבודה*

  #eval(methods, mode: "markup")

  *הצגת החלופות*

  #eval(alternatives, mode: "markup")

  *ניתוח החלופות והשוואה ביניהן - שיטה א׳*

  #eval(alternative-analysis-a, mode: "markup")

  *מסקנות ופתרונות - שיטה א׳*

  #eval(conclusions-a, mode: "markup")

  *ניתוח החלופות והשוואה ביניהן - שיטה ב׳*

  #eval(alternative-analysis-b, mode: "markup")

  *מסקנות ופתרונות - שיטה ב׳*

  #eval(conclusions-b, mode: "markup")

  *ניתוח רגישות*

  #eval(sensitivity, mode: "markup")

  *המלצות*

  #eval(recommendations, mode: "markup")

  *סיכום*

  #eval(conclusion, mode: "markup")

  *ביבליוגרפיה*

  #eval(bibliography, mode: "markup")
]