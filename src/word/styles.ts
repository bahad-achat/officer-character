/**
 * The styles of the Word files, so that they can be edited like any document
 * that was written in Word: the look of a paragraph comes from its style, and
 * changing the style changes all of them. Wherever Word has a style of its own
 * for something, it's used, and Word shows its name in the person's language.
 */
export const STYLES = {
  headings: ["Heading1", "Heading2", "Heading3"],
  list: "ListParagraph",
  title: "Title",
  greeting: "Salutation",
  closing: "Closing",
  signature: "Signature",
  header: "Header",
  footer: "Footer",
  table: "TableGrid",
  tableText: "TableText",
  tableTitle: "TableTitle",
  sender: "SenderDetails",
  recipient: "Recipient",
}

/** Styles that Word doesn't have, by the names that are shown in it. */
export const SENDER_STYLE_NAME = "פרטי השולח"
export const RECIPIENT_STYLE_NAME = "נמענים"

/** How far every level of a list is from the one before it, in twips. */
export const LIST_INDENT = 425

const escape = (text: string) =>
  text.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`)

export const getWordStyles = ({
  font,
  size,
  lineDistance,
  columnIndent,
}: {
  font: string
  // In half points.
  size: number
  lineDistance: number
  // Where the column of the sender's details and the signature starts.
  columnIndent: number
}) => {
  const line = Math.round(240 * lineDistance)
  const after = Math.round(80 * lineDistance)
  const name = escape(font)

  const paragraph = (
    id: string,
    title: string,
    {
      paragraph = "",
      run = "",
      basedOn = "Normal",
      next,
      isCustom = false,
    }: {
      paragraph?: string
      run?: string
      basedOn?: string
      next?: string
      isCustom?: boolean
    },
  ) =>
    `<w:style w:type="paragraph"${isCustom ? ' w:customStyle="1"' : ""} w:styleId="${id}">` +
    `<w:name w:val="${title}"/><w:basedOn w:val="${basedOn}"/>` +
    (next ? `<w:next w:val="${next}"/>` : "") +
    `<w:uiPriority w:val="1"/><w:qFormat/>` +
    (paragraph && `<w:pPr>${paragraph}</w:pPr>`) +
    (run && `<w:rPr>${run}</w:rPr>`) +
    `</w:style>`

  const bold = "<w:b/><w:bCs/>"
  const column = `<w:ind w:left="${columnIndent}"/>`
  const single = `<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>`

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults>
<w:rPrDefault><w:rPr><w:rFonts w:ascii="${name}" w:eastAsia="${name}" w:hAnsi="${name}" w:cs="${name}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/><w:lang w:val="en-US" w:eastAsia="en-US" w:bidi="he-IL"/></w:rPr></w:rPrDefault>
<w:pPrDefault/>
</w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:bidi/><w:spacing w:after="${after}" w:line="${line}" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr></w:style>
<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/><w:unhideWhenUsed/></w:style>
<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
<w:style w:type="numbering" w:default="1" w:styleId="NoList"><w:name w:val="No List"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/></w:style>
${STYLES.headings
  .map((id, i) =>
    paragraph(id, `heading ${i + 1}`, {
      paragraph: `<w:keepNext/><w:keepLines/><w:spacing w:after="0"/><w:outlineLvl w:val="${i}"/>`,
      run: bold,
      next: "Normal",
    }),
  )
  .join("\n")}
${paragraph(STYLES.list, "List Paragraph", { paragraph: "<w:contextualSpacing/>" })}
${paragraph(STYLES.title, "Title", { paragraph: `<w:keepNext/><w:jc w:val="center"/>`, next: "Normal" })}
${paragraph(STYLES.greeting, "Salutation", { next: "Normal" })}
${paragraph(STYLES.closing, "Closing", { paragraph: `<w:keepNext/>${column}`, next: STYLES.signature })}
${paragraph(STYLES.signature, "Signature", { paragraph: `<w:keepLines/>${single}${column}`, next: "Normal" })}
${paragraph(STYLES.header, "header", { paragraph: `${single}<w:jc w:val="center"/>` })}
${paragraph(STYLES.footer, "footer", { paragraph: `${single}<w:jc w:val="center"/>` })}
${paragraph(STYLES.sender, SENDER_STYLE_NAME, { paragraph: `${single}${column}`, isCustom: true })}
${paragraph(STYLES.recipient, RECIPIENT_STYLE_NAME, { isCustom: true })}
${paragraph(STYLES.tableText, "טקסט בטבלה", { paragraph: `<w:spacing w:before="60" w:after="60" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/>`, isCustom: true })}
${paragraph(STYLES.tableTitle, "כותרת בטבלה", { basedOn: STYLES.tableText, run: bold, isCustom: true })}
<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:rPr><w:u w:val="single"/></w:rPr></w:style>
<w:style w:type="table" w:styleId="${STYLES.table}"><w:name w:val="Table Grid"/><w:basedOn w:val="TableNormal"/><w:uiPriority w:val="39"/><w:tblPr><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map((side) => `<w:${side} w:val="single" w:sz="6" w:space="0" w:color="auto"/>`).join("")}</w:tblBorders><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
</w:styles>`
}
