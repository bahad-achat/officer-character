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
  // Like in Word, a line that is full stays as it is while the next ones are
  // typed. The default moves words between all the lines of the paragraph.
  set par(linebreaks: "simple")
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
  // The text of an item takes the whole width. Without this its lines are
  // justified to its longest line, and stretch as the line after them fills.
  let is-wide(it) = it.body.func() == block and it.body.has("width") and it.body.width == 100%
  show enum.item: it => if is-wide(it) { it } else {
    enum.item(it.number, block(width: 100%, it.body))
  }
  show list.item: it => if is-wide(it) { it } else {
    list.item(block(width: 100%, it.body))
  }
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

// ---- Parts that people add to a document, and parts that they take out

#let plain-text(it) = {
  if type(it) == str {
    it
  } else if type(it) != content {
    ""
  } else if it.has("text") {
    plain-text(it.text)
  } else if it.has("children") {
    it.children.map(plain-text).join("")
  } else if it.has("body") {
    plain-text(it.body)
  } else if it.has("child") {
    plain-text(it.child)
  }
}
#let only-letters(it) = {
  let text = plain-text(it)
  if text == none { "" } else { text.replace(regex("[^\\p{L}\\p{N}]"), "") }
}

// The plan has the titles of the template's parts, the places of those that are
// hidden, and the added ones, each with the place of the part that it's before.
#let arrange-parts(body, plan) = {
  let added = plan.added.map(part => (
    before: part.before,
    title: if part.title != "" { strong(part.title) },
    text: if part.content != "" { eval(part.content, mode: "markup") },
  )).filter(part => part.title != none or part.text != none)
  if added.len() == 0 and plan.hidden.len() == 0 {
    return body
  }

  let sequence = [].func()
  let styled = text(red)[a].func()
  let titles = plan.titles.map(only-letters)
  let in-order(part) = part.title + if part.title != none and part.text != none { parbreak() } + part.text
  let find(text, from, exact) = range(from, titles.len()).find(i => if exact {
    text == titles.at(i)
  } else {
    text.starts-with(titles.at(i))
  })
  let as-paragraphs(parts) = parts.map(part => parbreak() + in-order(part) + parbreak()).join()
  let is-before(part, start, end) = part.before != none and part.before >= start and part.before <= end

  if plan.kind == "headings" {
    let children = if body.func() == sequence { body.children } else { (body,) }
    if plan.nested {
      children = children.map(child => if child.func() == sequence { child.children } else { (child,) }).flatten()
    }
    let result = ()
    let next = 0
    let hiding = false
    for child in children {
      let part = if child.func() == strong { find(only-letters(child), next, true) }
      if part != none {
        result.push(as-paragraphs(added.filter(it => is-before(it, next, part))))
        next = part + 1
        hiding = part in plan.hidden
      }
      if not hiding { result.push(child) }
    }
    result.push(as-paragraphs(added.filter(it => it.before == none or it.before >= next)))
    return result.join()
  }

  if plan.kind == "items" {
    // First what is on the page, since empty parts may not be there.
    let collect(it) = if type(it) != content {
      ()
    } else if it.func() == enum.item {
      (it,)
    } else if it.func() in (sequence, enum) {
      it.children.map(collect).flatten()
    } else if it.func() == styled {
      collect(it.child)
    } else {
      ()
    }
    let places = ()
    let next = 0
    for item in collect(body) {
      let place = find(only-letters(item), next, false)
      places.push(place)
      if place != none { next = place + 1 }
    }

    if places.len() > 0 {
      let as-items(parts) = parts.map(part => enum.item(in-order(part)))
      let arrange-item(item, index) = {
        let place = places.at(index)
        let previous = places.slice(0, index).filter(it => it != none).at(-1, default: -1)
        let result = ()
        if place != none {
          result += as-items(added.filter(it => is-before(it, previous + 1, place)))
        }
        if place == none or place not in plan.hidden { result.push(item) }
        if index == places.len() - 1 {
          let last = if place == none { previous } else { place }
          result += as-items(added.filter(it => it.before == none or it.before > last))
        }
        result
      }
      // Returns the new content, and how many items there were until its end.
      let arrange(it, index) = {
        if it.func() == enum.item {
          (arrange-item(it, index).join([ ]), index + 1)
        } else if it.func() == enum {
          let (children, ..fields) = it.fields()
          let items = ()
          for item in children {
            items += arrange-item(item, index)
            index += 1
          }
          (if items.len() > 0 { enum(..fields, ..items) }, index)
        } else if it.func() == sequence {
          let children = ()
          for child in it.children {
            let (new, after) = arrange(child, index)
            children.push(new)
            index = after
          }
          (children.join(), index)
        } else if it.func() == styled {
          let (new, after) = arrange(it.child, index)
          (styled(new, it.styles), after)
        } else {
          (it, index)
        }
      }
      return arrange(body, 0).at(0)
    }

    // All of the parts are empty, so the added ones are the whole list.
    return body + enum(..added.map(part => enum.item(in-order(part))))
  }

  body + as-paragraphs(added)
}
