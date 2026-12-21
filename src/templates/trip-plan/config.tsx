import { TemplateInfo } from "../../typst";
import { downloadText } from "../../utilities";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  name: "תוכנית סיור",
    group: "בה״די",
    color: "#FAD201",
    parameters: [
      { name: "map-width", label: "רוחב מפה בפיקסלים", isData: true },
      { name: "map-height", label: "אורך מפה בפיקסלים", isData: true },
      { name: "map-center", label: "נ״צ מרכז המפה", isData: true },
      { name: "map-zoom", label: "זום למפה", isData: true },
      {
        name: "sections",
        label: "מקטע",
        variadic: true,
        children: [
          { name: "description", label: "תיאור", isTypst: true },
          { name: "color", label: "צבע", isData: true },
          {
            name: "points",
            label: "נקודה",
            variadic: true,
            children: [
              { name: "name", label: "שם" },
              { name: "coordinates", label: "נ״צ", isData: true },
              { name: "description", label: "תיאור", isTypst: true },
            ],
          },
        ],
      },
    ],
    postprocess: async (parameters) => {
      const getLatLong = (s?: string) => {
        return s?.split(",").map((x) => parseFloat(x.trim()))
      }

      let width = parameters["map-width"]
      let height = parameters["map-height"]
      let center = parameters["map-center"]
      let zoom = parameters["map-zoom"]
      let points = parameters["sections"]
        .flatMap((section: any) =>
          section.points.map((point: any) => ({
            color: section.color,
            coordinates: point.coordinates,
          })),
        )
        .filter((x: any) => x !== undefined)
      if (!width || !height || !center || !zoom || !points) {
        return
      }
      width = parseInt(width, 10)
      height = parseInt(height, 10)
      center = getLatLong(center)
      zoom = parseInt(zoom, 10)
      points = points
        .filter((x: any) => getLatLong(x.coordinates) !== undefined)
        .map((x: any) => ({
          color: x.color,
          latitude: getLatLong(x.coordinates)![0],
          longitude: getLatLong(x.coordinates)![1],
        }))

      const { renderMap } = await import("../../maps")
      let mapImage = await renderMap(width, height, center, zoom, points)
      mapImage = mapImage.split(",")[1]
      window.typstCompiler!.mapShadow(
        "/assets/map.png",
        Uint8Array.from(atob(mapImage), (c) => c.charCodeAt(0)),
      )

      parameters["map-image"] = "assets/map.png"
    },
    buttons: [
      {
        label: "הורדת KML",
        icon: "map",
        onClick: async (parameters) => {
          const hexToKML = (color?: string) => {
            if (!color) {
              return ""
            }

            return (
              "ff" + color.slice(5, 7) + color.slice(3, 5) + color.slice(1, 3)
            )
          }

          downloadText(
            "application/vnd.google-earth.kml+xml",
            `
<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    ${parameters.sections
      .map((section: any, sectionIndex: number) =>
        `
    <Style id="style-${sectionIndex}">
      <IconStyle>
        <color>${hexToKML(section.color)}</color>
        <Icon>
          <href>https://www.gstatic.com/mapspro/images/stock/503-wht-blank_maps.png</href>
        </Icon>
      </IconStyle>
    </Style>
    <Folder>
      <name>מקטע ${sectionIndex + 1}</name>
      ${section.points
        .map(
          (point: any) => `
        <Placemark>
          <name>${point.name}</name>
          <styleUrl>#style-${sectionIndex}</styleUrl>
          <Point>
            <coordinates>${point.coordinates
              .split(",")
              .map((x: string) => x.trim())
              .reverse()
              .join(",")}</coordinates>
          </Point>
        </Placemark>
      `,
        )
        .join("\n")}
    </Folder>
      `.trim(),
      )
      .join("\n")}
  </Document>
</kml>
`.trim(),
            "trip.kml",
          )
        },
      },
    ],
  };
