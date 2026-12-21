import JSZip from "jszip"
import { getTemplateParts } from "../documentParts"
import type { OCDocument } from "../models"
import type { TemplateParameter } from "../typst"

/**
 * A Word file that the site made also holds the document that it was made
 * from, so that reading it back gives the same document, of the same kind. Once
 * the file is changed in Word, only what is written in it counts.
 */

const NAMESPACE = "https://write.bahad1.com/document"
const WORD = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
const DOCUMENT = "word/document.xml"
const STYLES = "word/styles.xml"
const ITEM = "customXml/item1.xml"
const HELD_ITEM = /^customXml\/item\d+\.xml$/
// Word needs every piece of data to have an id of its own kind.
const ITEM_ID = "{8E3B4C5A-6D1F-4A7B-9C2E-5F0A1B3D7E94}"

const escapeXml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

const getChild = (element: Element, name: string) =>
  [...element.children].find(
    (child) => child.namespaceURI === WORD && child.localName === name,
  )

const getValue = (element: Element | undefined) =>
  element?.getAttributeNS(WORD, "val") ?? ""

const isOn = (properties: Element | undefined, name: string) => {
  const property = properties && getChild(properties, name)
  return !!property && !["0", "false", "none"].includes(getValue(property))
}

// Word writes the sides of a paragraph in more than one way.
const SIDES: Record<string, string> = { start: "left", end: "right" }

/**
 * Everything in the text of a Word file that a person can change: the words,
 * how they look and how they're arranged. Word writes the same things in other
 * ways when it saves, like in more runs, which changes nothing here.
 */
export const getSignature = (xml: string, stylesXml = "") => {
  const parse = (xml: string) =>
    new DOMParser().parseFromString(xml, "application/xml")
  const document = parse(xml)
  // Word gives the styles other ids when it saves, and keeps their names.
  const styleNames = new Map(
    [...parse(stylesXml).getElementsByTagNameNS(WORD, "style")].map((style) => [
      style.getAttributeNS(WORD, "styleId"),
      getValue(getChild(style, "name")).toLowerCase(),
    ]),
  )
  const parts: string[] = []
  let style = ""
  const add = (runStyle: string, text: string) => {
    if (runStyle !== style) {
      parts.push(`<${runStyle}>`)
      style = runStyle
    }
    parts.push(text)
  }
  const visit = (element: Element) => {
    if (element.namespaceURI !== WORD) {
      // A picture, or something else that isn't text.
      parts.push(element.localName === "drawing" ? "<picture>" : "")
      return
    }
    switch (element.localName) {
      case "p": {
        const properties = getChild(element, "pPr")
        const alignment = getValue(properties && getChild(properties, "jc"))
        const list = properties && getChild(properties, "numPr")
        add(
          "",
          [
            "\n",
            styleNames.get(
              getValue(properties && getChild(properties, "pStyle")),
            ) ?? "",
            SIDES[alignment] ?? alignment,
            list ? "#" + getValue(getChild(list, "ilvl")) : "",
          ].join("|"),
        )
        break
      }
      case "r": {
        const properties = getChild(element, "rPr")
        const runStyle = ["b", "i", "u", "strike", "highlight"]
          .filter((name) => isOn(properties, name))
          .join()
        const text = [...element.children]
          .map(({ localName, textContent }) =>
            localName === "t" ? textContent : localName === "tab" ? "\t" : "",
          )
          .join("")
        if (text) {
          add(runStyle, text)
        }
        break
      }
      case "tbl":
      case "tr":
      case "tc":
        add("", `<${element.localName}>`)
        break
      case "pPr":
      case "rPr":
      case "sectPr":
        return
    }
    for (const child of element.children) {
      visit(child)
    }
  }
  const [body] = document.getElementsByTagNameNS(WORD, "body")
  if (body) {
    visit(body)
  }
  return parts.join("")
}

/**
 * Only what the file shows anyway. What was written in a part that was taken
 * out, or for another kind of document, doesn't leave with the file.
 */
const getShownDocument = (
  {
    type,
    title,
    secretness,
    date,
    afterSunset,
    to,
    da,
    ...document
  }: OCDocument,
  parameters: TemplateParameter[],
) => {
  const hidden = new Set(
    getTemplateParts(type)
      .filter(({ title }) => document.hiddenParts?.includes(title))
      .flatMap(({ fields }) => fields),
  )
  return {
    type,
    title,
    secretness,
    date,
    afterSunset,
    to,
    da,
    forCivillians: document.forCivillians,
    hiddenParts: document.hiddenParts,
    parameters: Object.fromEntries(
      Object.entries(document.parameters ?? {}).filter(
        ([name]) =>
          !hidden.has(name) && parameters.some((p) => p.name === name),
      ),
    ),
  }
}

const addBefore = (xml: string, end: string, addition: string) =>
  xml.includes(addition) ? xml : xml.replace(end, addition + end)

export const attachOriginal = async (
  file: Blob,
  document: OCDocument,
  parameters: TemplateParameter[],
): Promise<Blob> => {
  const zip = await JSZip.loadAsync(file)
  const read = (path: string) => zip.file(path)?.async("string") ?? ""
  const original = JSON.stringify(getShownDocument(document, parameters))
  const signature = getSignature(await read(DOCUMENT), await read(STYLES))
  zip.file(
    ITEM,
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><document xmlns="${NAMESPACE}"><signature>${escapeXml(signature)}</signature><content>${escapeXml(original)}</content></document>`,
  )
  zip.file(
    "customXml/itemProps1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="no"?><ds:datastoreItem ds:itemID="${ITEM_ID}" xmlns:ds="http://schemas.openxmlformats.org/officeDocument/2006/customXml"><ds:schemaRefs><ds:schemaRef ds:uri="${NAMESPACE}"/></ds:schemaRefs></ds:datastoreItem>`,
  )
  zip.file(
    "customXml/_rels/item1.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXmlProps" Target="itemProps1.xml"/></Relationships>`,
  )
  const relationships = "word/_rels/document.xml.rels"
  zip.file(
    relationships,
    addBefore(
      await read(relationships),
      "</Relationships>",
      `<Relationship Id="rIdOriginal" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXml" Target="../customXml/item1.xml"/>`,
    ),
  )
  // The library already says what kind of file an XML is, and Word refuses a
  // package that says it twice.
  const types = "[Content_Types].xml"
  zip.file(
    types,
    addBefore(
      await read(types),
      "</Types>",
      `<Override PartName="/customXml/itemProps1.xml" ContentType="application/vnd.openxmlformats-officedocument.customXmlProperties+xml"/>`,
    ),
  )
  return zip.generateAsync({ type: "blob", mimeType: file.type })
}

/** @returns the document that the file was made from, if it wasn't changed */
export const readOriginal = async (
  zip: JSZip,
): Promise<OCDocument | undefined> => {
  const text = await zip.file(DOCUMENT)?.async("string")
  // Word may give the piece another number when it saves.
  for (const item of zip.file(HELD_ITEM)) {
    const held = new DOMParser().parseFromString(
      await item.async("string"),
      "application/xml",
    )
    const [signature] = held.getElementsByTagNameNS(NAMESPACE, "signature")
    const [content] = held.getElementsByTagNameNS(NAMESPACE, "content")
    if (!signature || !content || text === undefined) {
      continue
    }
    const styles = await zip.file(STYLES)?.async("string")
    if (signature.textContent !== getSignature(text, styles)) {
      return undefined
    }
    return JSON.parse(content.textContent ?? "")
  }
  return undefined
}
