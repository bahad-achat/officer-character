#let trip-plan(sections: (), map-image: "", ..ignored) = [
  #if map-image != "" [
    #set align(center)
    #box(height: 18cm, image(map-image))
  ]

  #for (section-index, section) in sections.enumerate() [
    #let first-point = 1 + sections.slice(0, section-index).map(s => s.at("points", default: ()).len()).sum(default: 0)
    #eval(section.at("description", default: ""), mode: "markup")
    #enum(
      start: first-point,
      ..section.at("points", default: ()).enumerate().map(((index, point)) => enum.item[
        #let point-split = point.at("coordinates", default: "").split(",").map((x) => x.trim())

        *נ״צ #(first-point + index): #point.at("name", default: "")*
        #h(1fr)
        #if point-split.len() == 2 [
          #link("https://ul.waze.com/ul?ll=" + str(point-split.at(0)) + "%2C" + str(point-split.at(-1)) + "&navigate=yes")[Waze]
          #sym.circle.filled.small
          #link("https://www.google.com/maps/dir/?api=1&destination=" + point.at("coordinates", default: ""))[Google Maps]
        ]

        #eval(point.at("description", default: ""), mode: "markup")
      ])
    )
  ]
]