#let trip-plan(sections: (), map-image: "", ..ignored) = [
  #if map-image != "" [
    #set align(center)
    #box(height: 18cm, image(map-image))
  ]

  #let point-counter = counter("point-counter")
  #point-counter.step()
  #for section in sections [
    #eval(section.at("description", default: ""), mode: "markup")
    #context enum(
      start: point-counter.get().at(0),
      ..section.at("points", default: ()).enumerate().map(((index, point)) => enum.item[
        #let point-split = point.at("coordinates", default: "").split(",").map((x) => x.trim())

        *נ״צ #(point-counter.get().at(0) + index): #point.at("name", default: "")*
        #h(1fr)
        #if point-split.len() == 2 [
          #link("https://ul.waze.com/ul?ll=" + str(point-split.at(0)) + "%2C" + str(point-split.at(-1)) + "&navigate=yes")[Waze]
          #sym.circle.filled.small
          #link("https://www.google.com/maps/dir/?api=1&destination=" + point.at("coordinates", default: ""))[Google Maps]
        ]

        #eval(point.at("description", default: ""), mode: "markup")
      ])
    )
    #point-counter.update(c => c + section.at("points", default: ()).len())
  ]
]