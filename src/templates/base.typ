#let not-idf-document = (
  letter-in-memory: true,
  form-870: true,
)
// In the preview, answers can be chosen by clicking on them.
#let choice-link(name, option, body) = if json("/preview.json") {
  link("choice:" + name + "/" + option, body)
} else {
  body
}
#let sex-state = state("sex")
#let author-state = state("author")
#let post-signature-state = state("post-signature")
#let author-name() = context author-state.final()
#let after-signature(body) = post-signature-state.update(body)
#let s(male-text, female-text) = (
  context if sex-state.final() == "זכר" {
    male-text
  } else {
    female-text
  }
)

#let idf-document(
  title: "",
  date: none,
  lang: "he",
  secretness: "בלמ״ס",
  to: (),
  da: (),
  author: "",
  job-title: "",
  rank: "",
  sender-details: "",
  logos: (),
  number: "",
  hebdate: (),
  engdate: (),
  sex: "זכר",
  signature: "",
  signature-width: 6,
  use-david-clm: false,
  line-distance: 1.5,
  author-border: false,
  greeting: "שלום רב",
  for-civillians: false,
  slogan: "",
  body,
) = {
  set document(author: author, title: title, date: date)
  sex-state.update(sex)
  author-state.update(author)

  set page(
    header: [
      #set align(center)
      #set par(spacing: 0.5em, leading: 0.5em)
      #underline[*#secretness*]

      #context here().page()
    ],
    footer: [
      #set align(center)
      #set par(spacing: 0.5em, leading: 0.5em)
      #if secretness == "סודי" or secretness == "סודי ביותר" [
        #underline[*#secretness*]
      ]

      #if slogan != "" [
        #emph[#slogan]
      ]
    ],
    margin: 2.5cm,
  )
  set text(font: if use-david-clm { "David CLM" } else { ("David", "David Libre", "David CLM") }, lang: lang, size: 12pt)
  set heading(numbering: "1.a.")
  // Word's "single spacing" roughly translates to 0.65em leading in Typst.
  set par(leading: line-distance * 0.65em)
  set par(spacing: line-distance * 1.2em)
  set enum(
    numbering: (..n) => {
      let a = n.pos()
      let number = a.at(a.len() - 1)
      let level = a.len()

      if level == 1 [#number.]
      if level == 2 [#numbering("א", number).replace("׳", "").]
      if level == 3 [#number)]
      if level == 4 [#numbering("א", number).replace("׳", ""))]
      if level == 5 [(#number)]
      if level == 6 [(#numbering("א", number).replace("׳", ""))]
    },
    full: true,
  )
  set table(
    // align: center + horizon,
    fill: (x, y) => {
      if x == 0 or y == 0 {
        return luma(80%)
      }
    }
  )
  show table.cell.where(x: 0): set text(weight: "bold")
  show table.cell.where(y: 0): set text(weight: "bold")
  show table.cell: it => {
    if it.body.func() == enum {
      set par(justify: true)
      set align(right)

      it
    } else {
      set par(justify: false)
      set align(center + horizon)

      it
    }
  }

  show link: it => {
    underline(it)
  }
  show regex("אחריות.*תג.?ב.*"): it => {
    h(1fr)  
    box[
      #h(1fr)
      #it
    ]
  }
  show regex("אחראי.*תג.?ב.*"): it => {
    h(1fr)  
    box[
      #h(1fr)
      #it
    ]
  }

  grid(
    columns: (1fr, 6cm),
    [
      #let logos-after-empty = if logos.len() == 0 { ("assets/logo.png",) } else { logos }
      #let logos-after-civillians = if for-civillians { ("assets/idf-logo.png", ..logos-after-empty) } else { logos-after-empty }
      #for logo in logos-after-civillians [
        #box(height: 1.8cm, width: 1.8cm, image(logo))
      ]
    ],
    [
      #set align(end)

      #rect(stroke: if author-border { 1pt } else { none }, inset: if author-border { 10pt } else { 0pt }, width: 100%)[
        #if sender-details == "" [
          #set par(spacing: 0.5em, leading: 0.5em)
          #box(width: 100%)[
            *בית הספר לקצינים*
            #linebreak(justify: true)
            *ע״ש רא״ל לסקוב*
            #linebreak(justify: true)
            *ענף ההדרכה*
            #linebreak(justify: true)
            #v(0.25em)
            טלפון מטכ״לי: 03-9876443
            #linebreak(justify: true)
            טלפון אזרחי: 03-1928376
            #linebreak(justify: true)
            מספר פקס: 03-1928376
            #linebreak(justify: true)
          ]
        ] else [
          #set par(spacing: 0.5em, leading: 0.5em)
          #let sender-details-phone-index = sender-details.position("טלפון")
          #box(width: 100%)[
            #text(weight: "bold")[
              #sender-details.slice(0, sender-details-phone-index).split("\n").filter(l => l != "").map(l => l.split(" ").filter(w => w != "").join(h(1fr))).join(linebreak())
            ]
            #if sender-details-phone-index != none [
              #linebreak()
              #sender-details.slice(sender-details-phone-index).split("\n").filter(l => l != "").map(l => l.split(" ").filter(w => w != "").join(h(1fr))).join(linebreak())
            ]
          ]
        ]

        #if hebdate.len() > 0 or engdate.len() > 0 [
          #box(width: 100%)[
            #v(-0.5em)
            #set par(spacing: 0.5em, leading: 0.5em)
            #if hebdate.len() > 0 [
              #hebdate.join(" ")
              #linebreak(justify: true)
            ]

            #if engdate.len() > 0 [
              #engdate.join(" ")
              #linebreak(justify: true)
            ]
          ]
        ]
      ]
    ],
  )

  v(-0.5em)
  if type(to) == str and to != "" { underline[אל: #to] } else [
    #set par(leading: 1em)
    #set par(spacing: 1em)

    #for t in to [
      #underline[אל: #t]

      
    ]
  ]
  
  if type(da) == str and da != "" [
    #set par(leading: 1em)
    #set par(spacing: 1em)

    דע: #da
  ] else [
    #for d in da [
      #set par(leading: 1em)
      #set par(spacing: 1em)

      #if d != "" [
        דע: #d
      ]
    ]
  ]

  if line-distance >= 1.5 {
    v(-0.5em)
  }

  if title != "" [
    #if greeting != "" [
      #h(5pt) #greeting,
    ]

    #align(center)[
      הנדון: *#underline[#title]*
    ]
  ]

  set par(justify: true)

  body

  if author != "" {
    grid(
      columns: (1fr, 6cm),
      [],
      [
        #let inner = [
          #set par(leading: 1.25em, spacing: 1.25em)
          בברכה,

          #v(-10pt)
          #if signature != "" [#box(width: 100%)[
              #set align(center)

              #box(width: signature-width * 1cm, image(signature))
            ]]

          #if rank == "" [
            #if sex == "זכר" [
              צוער
            ] else [
              צוערת
            ]
          ] else [
            #rank
          ]
          #for x in author.split(" ") [
            #h(1fr)
            #x
          ]

          #v(-10pt)
          #if job-title == "" [
            #if sex == "זכר" [
              צוער #h(1fr) בבית #h(1fr) הספר #h(1fr) לקצינים
            ] else [
              צוערת #h(1fr) בבית #h(1fr) הספר #h(1fr) לקצינים
            ]
          ] else [
            #[
              #set par(leading: 0.35em)
              #job-title.split("\n").filter(l => l.trim() != "").map(l => l.split(" ").filter(w => w != "").join(h(1fr))).join(linebreak())
            ]
          ]
        ]
        #inner
      ],
    )
  }

  context post-signature-state.final()
}
















































