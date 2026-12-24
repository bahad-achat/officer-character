import {
  AlignmentType,
  BorderStyle,
  CheckBox,
  ColumnBreak,
  Document,
  ExternalHyperlink,
  Footer,
  Header,
  HorizontalPositionAlign,
  HorizontalPositionRelativeFrom,
  IFloating,
  ILevelsOptions,
  ImageRun,
  LevelFormat,
  OnOffElement,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  ParagraphChild,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TabStopType,
  TextRun,
  TextWrappingType,
  UnderlineType,
  VerticalAlign,
  VerticalPositionRelativeFrom,
  WidthType,
} from "docx"
import { OCDocument } from "../models"
import { getTemplates } from "../templateRegistry"
import { PreparedDocument, queryWordContent } from "../typst"
import { attachOriginal } from "./original"
import { getWordStyles, LIST_INDENT, STYLES } from "./styles"

// Typst serializes its content tree as plain JSON: every element has a "func"
// name, and its fields sit next to it.
type TypstNode = { func: string; [field: string]: any }
type TypstContent = TypstNode | TypstContent[] | string | number | null

type Alignment = (typeof AlignmentType)[keyof typeof AlignmentType]
type Block = Paragraph | Table

interface RunStyle {
  bold?: boolean
  italics?: boolean
  underline?: boolean
  strike?: boolean
  highlight?: boolean
  size?: number
}

interface LoadedImage {
  data: Uint8Array
  type: "png" | "jpg" | "gif"
  width: number
  height: number
}

interface Marker {
  reference: string
  level: number
  instance?: number
}

interface EnumItem {
  marker: Marker
  // Only one nested list can share its parent's numbering. Any other nested
  // list in the same item needs its own, otherwise Word continues counting.
  nestedUsed: boolean
}

interface BlockContext {
  indent: number
  enumDepth: number
  listDepth: number
  enumItem?: EnumItem
  // Stays on inside of a table, where the levels start again.
  isInItem?: boolean
  // Without one, the paragraph has the alignment of its style.
  alignment?: Alignment
  // The style of regular paragraphs.
  paragraphStyle?: string
  style: RunStyle
  width: number
}

const CM = 567 // twips
const PAGE_WIDTH = 11906
const PAGE_HEIGHT = 16838
const COLUMN_GAP = 600
const COLUMN = 6 * CM // of the sender's details and the signature
const MAX_LEVEL = 5

// Templates that don't use the standard letter layout (see base.typ).
const STANDALONE_TEMPLATES = ["letter-in-memory", "form-870"]
const PLAIN_TABLE_TEMPLATES = [
  ...STANDALONE_TEMPLATES,
  "special-population-meeting-summary",
]

const INLINE_BLOCKERS = new Set([
  "item",
  "enum",
  "list",
  "table",
  "grid",
  "rect",
  "block",
  "heading",
  "pagebreak",
  "colbreak",
  "align",
  "v",
  "par",
  "pad",
  "stack",
])

const LINE = { style: BorderStyle.SINGLE, size: 6, color: "000000" }
const BOX = { top: LINE, bottom: LINE, left: LINE, right: LINE }
const NO_LINE = { style: BorderStyle.NONE, size: 0, color: "auto" }
const NO_LINES = {
  top: NO_LINE,
  bottom: NO_LINE,
  left: NO_LINE,
  right: NO_LINE,
}

// Letters in English keep their own direction, like when they're typed in Word.
const LATIN =
  /[A-Za-z][A-Za-z0-9@._'’&/:+-]*(?: +[A-Za-z][A-Za-z0-9@._'’&/:+-]*)*/g

const BLANK_LINES = /^(?:_ ){8,}$/
const hasBlankLines = (node: TypstNode): boolean =>
  (node.func === "text" && BLANK_LINES.test(String(node.text))) ||
  childrenOf(node).some(hasBlankLines)

// These are written at the end of the line, like in base.typ.
const RESPONSIBILITY = /(?:אחריות|אחראי).*תג.?ב.*/

// The indentation belongs to the level, so moving an item in or out in Word
// moves its text as well.
const levelStyle = (level: number) => ({
  paragraph: {
    indent: { start: (level + 1) * LIST_INDENT, hanging: LIST_INDENT },
  },
  run: { bold: false, underline: { type: UnderlineType.NONE } },
})

// Matches the numbering in base.typ: 1. א. 1) א) (1) (א)
const numberingLevels = (startLevel: number, start: number): ILevelsOptions[] =>
  ["%1.", "%2.", "%3)", "%4)", "(%5)", "(%6)"].map((text, level) => ({
    level,
    text,
    format: level % 2 === 0 ? LevelFormat.DECIMAL : LevelFormat.HEBREW1,
    alignment: AlignmentType.LEFT,
    start: level === startLevel ? start : 1,
    style: levelStyle(level),
  }))

/** Merges nested sequences, so that neighbouring items end up in one list. */
const flatten = (content: TypstContent | undefined): TypstNode[] => {
  if (content === null || content === undefined) {
    return []
  }
  if (Array.isArray(content)) {
    return content.flatMap(flatten)
  }
  if (typeof content !== "object") {
    return [{ func: "text", text: String(content) }]
  }
  if (content.func === "sequence") {
    return flatten(content.children)
  }
  if (content.func === "styled") {
    return flatten(content.child ?? content.body)
  }
  return [content]
}

const childrenOf = (node: TypstNode): TypstNode[] =>
  flatten(node.body ?? node.children ?? node.child)

/** Parses lengths such as "56.69pt" and "0% + 56.69pt". */
const parsePoints = (length: unknown): number | undefined => {
  const match = /(-?[\d.]+)pt/.exec(String(length ?? ""))
  return match ? parseFloat(match[1]) : undefined
}

const normalizePath = (path: string) =>
  path.startsWith("/") ? path : "/" + path

const loadImage = async (path: string): Promise<LoadedImage | undefined> => {
  const data = window.typstCompiler?.files.get(normalizePath(path))
  if (!data) {
    return undefined
  }

  const signature = Array.from(data.slice(0, 4))
  const type =
    signature[0] === 0x89 && signature[1] === 0x50
      ? "png"
      : signature[0] === 0xff && signature[1] === 0xd8
        ? "jpg"
        : signature[0] === 0x47 && signature[1] === 0x49
          ? "gif"
          : undefined

  const url = URL.createObjectURL(
    new Blob([data], path.endsWith(".svg") ? { type: "image/svg+xml" } : {}),
  )
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const width = image.naturalWidth || 300
    const height = image.naturalHeight || 300
    if (type) {
      return { data, type, width, height }
    }

    // Word doesn't reliably support the other formats (WebP, SVG).
    const canvas = window.document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    canvas.getContext("2d")!.drawImage(image, 0, 0, width, height)
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    )
    return blob
      ? {
          data: new Uint8Array(await blob.arrayBuffer()),
          type: "png",
          width,
          height,
        }
      : undefined
  } catch (e) {
    console.error(`Failed to load image ${path} for Word`, e)
    return undefined
  } finally {
    URL.revokeObjectURL(url)
  }
}

const findImagePaths = (value: unknown, paths = new Set<string>()) => {
  if (Array.isArray(value)) {
    value.forEach((v) => findImagePaths(v, paths))
  } else if (value && typeof value === "object") {
    const node = value as TypstNode
    if (node.func === "image" && typeof node.source === "string") {
      paths.add(normalizePath(node.source))
    }
    Object.values(node).forEach((v) => findImagePaths(v, paths))
  }
  return paths
}

class WordConverter {
  // One definition for all of the lists, like in a document that was written in
  // Word, and more of them only for lists that start in the middle.
  readonly numbering = [{ reference: "numbers", levels: numberingLevels(0, 1) }]
  private instances = 0
  // Of the paragraph that is being written, in twips.
  private textWidth = 0
  // The paragraph after a table is a little farther from it.
  private isAfterTable = false
  readonly afterSignature: TypstNode[] = []

  constructor(
    private images: Map<string, LoadedImage>,
    private plainTables: boolean,
  ) {}

  run(text: string, style: RunStyle = {}, rightToLeft = true) {
    return new TextRun({
      text,
      bold: style.bold,
      italics: style.italics,
      strike: style.strike,
      size: style.size,
      underline: style.underline ? { type: UnderlineType.SINGLE } : undefined,
      highlight: style.highlight ? "yellow" : undefined,
      rightToLeft: rightToLeft || undefined,
    })
  }

  textRuns(text: string, style: RunStyle): ParagraphChild[] {
    return text
      .split("\n")
      .flatMap((line, index) => [
        ...(index > 0 ? [new TextRun({ break: 1 })] : []),
        ...this.languageRuns(line, style),
      ])
  }

  languageRuns(text: string, style: RunStyle = {}) {
    const runs: TextRun[] = []
    let end = 0
    for (const match of text.matchAll(LATIN)) {
      if (match.index > end) {
        runs.push(this.run(text.slice(end, match.index), style))
      }
      runs.push(this.run(match[0], style, false))
      end = match.index + match[0].length
    }
    if (end < text.length) {
      runs.push(this.run(text.slice(end), style))
    }
    return runs
  }

  /** In pixels, for a size in percents of the text's width. */
  partOfText(size: unknown) {
    const percents = /([\d.]+)%/.exec(String(size ?? ""))
    return percents && parseFloat(percents[1]) > 0
      ? (((this.textWidth / 1440) * 96) / 100) * parseFloat(percents[1])
      : undefined
  }

  image(
    path: string,
    size: { width?: number; height?: number },
    max: number,
    floating?: IFloating,
  ) {
    const image = this.images.get(normalizePath(path))
    if (!image) {
      return undefined
    }
    const ratio = image.width / image.height
    let width = size.width ?? (size.height ? size.height * ratio : image.width)
    let height = width / ratio
    if (size.width && size.height) {
      // Fit inside the box without distorting the image.
      const scale = Math.min(
        size.width / image.width,
        size.height / image.height,
      )
      width = image.width * scale
      height = image.height * scale
    }
    if (width > max) {
      height *= max / width
      width = max
    }
    return new ImageRun({
      type: image.type,
      data: image.data,
      transformation: { width: Math.round(width), height: Math.round(height) },
      floating,
    })
  }

  inline(
    nodes: TypstNode[],
    style: RunStyle,
    box: { width?: number; height?: number } = {},
    // Bold is a part of the style of titles.
    isTitle = false,
  ): ParagraphChild[] {
    return nodes.flatMap((node): ParagraphChild[] => {
      switch (node.func) {
        case "text":
          // Blank lines to fill in by hand, which are underlined in the PDF.
          if (BLANK_LINES.test(String(node.text))) {
            return [
              this.run("_".repeat(Math.round(node.text.length * 0.75)), {
                ...style,
                underline: false,
              }),
            ]
          }
          return this.textRuns(String(node.text), style)
        case "symbol":
        case "raw":
          return this.textRuns(String(node.text ?? ""), style)
        case "space":
          return [this.run(" ", style)]
        case "smartquote":
          return [this.run(node.double === false ? "'" : '"', style)]
        case "linebreak":
        case "parbreak":
          return [new TextRun({ break: 1 })]
        case "strong":
          return this.inline(
            childrenOf(node),
            isTitle ? style : { ...style, bold: true },
            box,
          )
        case "emph":
          return this.inline(childrenOf(node), { ...style, italics: true }, box)
        case "underline":
          return this.inline(
            childrenOf(node),
            { ...style, underline: true },
            box,
          )
        case "strike":
          return this.inline(childrenOf(node), { ...style, strike: true }, box)
        case "highlight":
          return this.inline(
            childrenOf(node),
            { ...style, highlight: true },
            box,
          )
        case "link": {
          const children = this.inline(
            childrenOf(node),
            { ...style, underline: true },
            box,
          )
          return typeof node.dest === "string"
            ? [new ExternalHyperlink({ link: node.dest, children })]
            : children
        }
        case "h": {
          const points = parsePoints(node.amount)
          if (points === undefined) {
            return [new TextRun({ children: ["\t"] })]
          }
          // Underlined gaps are blanks to fill in by hand.
          return [
            this.run(" ".repeat(Math.max(1, Math.round(points / 3))), style),
          ]
        }
        case "image": {
          const toPixels = (points?: number) => points && (points * 96) / 72
          const run = this.image(
            node.source,
            {
              width:
                this.partOfText(node.width) ??
                toPixels(parsePoints(node.width) ?? box.width),
              height: toPixels(parsePoints(node.height) ?? box.height),
            },
            this.partOfText("100%")!,
          )
          return run ? [run] : []
        }
        case "box": {
          const size = {
            width: parsePoints(node.width),
            height: parsePoints(node.height),
          }
          const children = childrenOf(node)
          if (size.width === 10 && size.height === 10) {
            // A real check box, which is marked by clicking on it.
            return [
              new CheckBox({
                checked: children.length > 0,
                checkedState: { value: "2612", font: "MS Gothic" },
                uncheckedState: { value: "2610", font: "MS Gothic" },
              }),
            ]
          }
          if (children.length === 0 && node.stroke) {
            return [this.run("________", style)]
          }
          return this.inline(children, style, size)
        }
        case "metadata":
        case "v":
        case "place":
        case "line":
          return []
        default:
          return this.inline(childrenOf(node), style, box)
      }
    })
  }

  /**
   * The numbers of a new list.
   *
   * @param isInItem whether the list is inside an item of another list. Lists
   * that are defined together count together in Word, so one that starts again
   * inside an item, like in a table, would change the next number of the list
   * around it.
   */
  newNumbering(level: number, start: number, isInItem: boolean): Marker {
    if (level === 0 && start === 1 && !isInItem) {
      return { reference: "numbers", level, instance: this.instances++ }
    }
    const reference = `numbers-${this.numbering.length}`
    this.numbering.push({ reference, levels: numberingLevels(level, start) })
    return { reference, level }
  }

  enumBlocks(items: TypstNode[], start: number, context: BlockContext) {
    const level = Math.min(context.enumDepth, MAX_LEVEL)
    const parent = context.enumItem
    // A list also continues another one by the number of its first item.
    start = items[0]?.number ?? start
    let marker: Marker
    if (parent && !parent.nestedUsed && start === 1) {
      marker = { ...parent.marker, level }
      parent.nestedUsed = true
    } else {
      marker = this.newNumbering(level, start, context.isInItem ?? false)
    }

    return items.flatMap((item) => {
      const children = childrenOf(item)
      return this.blocks(
        children,
        {
          ...context,
          indent: context.indent + LIST_INDENT,
          width: context.width - LIST_INDENT,
          enumDepth: context.enumDepth + 1,
          enumItem: { marker, nestedUsed: false },
          isInItem: true,
        },
        marker,
        isSectionTitle(children) ? level + 1 : undefined,
      )
    })
  }

  listBlocks(items: TypstNode[], context: BlockContext) {
    return items.flatMap((item) =>
      this.blocks(
        childrenOf(item),
        {
          ...context,
          indent: context.indent + LIST_INDENT,
          width: context.width - LIST_INDENT,
          listDepth: context.listDepth + 1,
        },
        {
          reference: "bullets",
          level: Math.min(context.listDepth, MAX_LEVEL),
          instance: 0,
        },
      ),
    )
  }

  /**
   * @param marker the number or bullet that the first paragraph should get
   * @param heading the level of the first paragraph, if it's a section's title
   */
  blocks(
    nodes: TypstNode[],
    context: BlockContext,
    marker?: Marker,
    heading?: number,
  ): Block[] {
    const result: Block[] = []
    let pending: TypstNode[] = []
    let pageBreakBefore: true | undefined
    let hasColumnBreak = false

    const addParagraph = (
      children: ParagraphChild[],
      tabStops?: { type: typeof TabStopType.RIGHT; position: number }[],
    ) => {
      const afterTable = this.isAfterTable
      this.isAfterTable = false
      const listIndent = marker && (marker.level + 1) * LIST_INDENT
      result.push(
        new Paragraph({
          children: hasColumnBreak
            ? [new TextRun({ children: [new ColumnBreak()] }), ...children]
            : children,
          bidirectional: true,
          style: heading
            ? STYLES.headings[Math.min(heading, 3) - 1]
            : marker
              ? STYLES.list
              : context.paragraphStyle,
          alignment: context.alignment,
          spacing: afterTable ? { before: 120 } : undefined,
          numbering: marker,
          pageBreakBefore,
          tabStops,
          // Only what the list doesn't have already.
          indent:
            context.indent === (listIndent ?? 0)
              ? undefined
              : {
                  left: context.indent,
                  hanging: marker ? LIST_INDENT : undefined,
                },
        }),
      )
      marker = undefined
      heading = undefined
      pageBreakBefore = undefined
      hasColumnBreak = false
    }
    const flush = () => {
      this.textWidth = context.width
      const isBlank = (node: TypstNode) =>
        node.func === "space" ||
        node.func === "metadata" ||
        (node.func === "text" && String(node.text).trim() === "")
      while (pending.length > 0 && isBlank(pending[0])) {
        pending.shift()
      }
      while (pending.length > 0 && isBlank(pending[pending.length - 1])) {
        pending.pop()
      }
      if (pending.length > 0) {
        const last = pending[pending.length - 1]
        const text = last.func === "text" ? String(last.text) : ""
        const at = text.search(RESPONSIBILITY)
        if (at !== -1 && (at > 0 || pending.length > 1)) {
          addParagraph(
            [
              ...this.inline(
                [
                  ...pending.slice(0, -1),
                  { ...last, text: text.slice(0, at).trimEnd() },
                ],
                context.style,
              ),
              new TextRun({ children: ["\t"] }),
              ...this.textRuns(text.slice(at), context.style),
            ],
            [
              {
                type: TabStopType.RIGHT,
                position: context.indent + context.width,
              },
            ],
          )
        } else {
          // The words before blank lines shouldn't be spread over the line.
          const { alignment } = context
          if (pending.some(hasBlankLines)) {
            context = { ...context, alignment: AlignmentType.START }
          }
          addParagraph(
            this.inline(
              pending,
              heading ? { ...context.style, bold: undefined } : context.style,
              {},
              heading !== undefined,
            ),
          )
          context = { ...context, alignment }
        }
      }
      pending = []
    }
    // Word can't number a table, so its number goes on an empty paragraph.
    const flushBeforeBlock = () => {
      flush()
      if (marker) {
        addParagraph([])
      }
    }

    // Word joins tables that have nothing between them.
    const separateTables = () => {
      if (pageBreakBefore || this.isAfterTable) {
        addParagraph([])
      }
    }

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]
      if (node.func === "metadata") {
        if (String(node.label ?? "").includes("word-after-signature")) {
          this.afterSignature.push(...flatten(node.value))
        }
        continue
      }
      if (node.func === "parbreak") {
        flush()
        continue
      }
      if (!INLINE_BLOCKERS.has(node.func)) {
        pending.push(node)
        continue
      }

      switch (node.func) {
        case "item": {
          flushBeforeBlock()
          // Markup items are loose siblings, separated only by whitespace.
          const items = [node]
          while (
            i + 1 < nodes.length &&
            ["item", "space", "parbreak"].includes(nodes[i + 1].func)
          ) {
            i++
            if (nodes[i].func === "item") {
              items.push(nodes[i])
            }
          }
          result.push(...this.enumBlocks(items, 1, context))
          break
        }
        case "enum":
          flushBeforeBlock()
          result.push(
            ...this.enumBlocks(
              flatten(node.children),
              typeof node.start === "number" ? node.start : 1,
              context,
            ),
          )
          break
        case "list":
          flushBeforeBlock()
          result.push(...this.listBlocks(flatten(node.children), context))
          break
        case "table":
        case "grid":
          flushBeforeBlock()
          separateTables()
          result.push(...this.table(node, context))
          this.isAfterTable = true
          break
        case "rect":
          flushBeforeBlock()
          separateTables()
          result.push(...this.frame(node, context))
          this.isAfterTable = true
          break
        case "heading":
          flush()
          pending = childrenOf(node).flatMap((child) =>
            // The logo and title of form 870 are laid out using a table.
            child.func === "table"
              ? childrenOf(child).flatMap((cell) => [
                  ...childrenOf(cell),
                  { func: "space" },
                ])
              : child,
          )
          {
            const previous = context
            context = {
              ...context,
              style: { ...context.style, bold: true, size: 28 },
            }
            flush()
            context = previous
          }
          break
        case "pagebreak":
          flush()
          // A trailing page break would only leave an empty page.
          if (
            nodes
              .slice(i + 1)
              .some((n) => !["space", "parbreak"].includes(n.func))
          ) {
            pageBreakBefore = true
          }
          break
        case "align": {
          flush()
          const alignment = String(node.alignment)
          result.push(
            ...this.blocks(
              childrenOf(node),
              {
                ...context,
                alignment: alignment.includes("center")
                  ? AlignmentType.CENTER
                  : // In right to left paragraphs Word swaps left and right, and
                    // no alignment means the side where the text starts.
                    /left|end/.test(alignment)
                    ? AlignmentType.RIGHT
                    : undefined,
              },
              marker,
            ),
          )
          marker = undefined
          break
        }
        case "colbreak":
          flush()
          hasColumnBreak = true
          break
        case "v":
          flush()
          break
        default:
          flush()
          result.push(
            ...this.blocks(childrenOf(node), context, marker, heading),
          )
          marker = undefined
          heading = undefined
      }
    }
    flush()
    if (marker) {
      addParagraph([])
    }
    return result
  }

  frame(node: TypstNode, context: BlockContext): Block[] {
    return [
      new Table({
        style: STYLES.table,
        visuallyRightToLeft: true,
        layout: TableLayoutType.FIXED,
        width: { size: context.width, type: WidthType.DXA },
        indent: { size: context.indent, type: WidthType.DXA },
        columnWidths: [context.width],
        rows: [
          new TableRow({
            children: [
              new TableCell({
                margins: { top: 120, bottom: 60, left: 140, right: 140 },
                width: { size: context.width, type: WidthType.DXA },
                children: this.cellBlocks(childrenOf(node), {
                  ...context,
                  width: context.width - 280,
                }),
              }),
            ],
          }),
        ],
      }),
    ]
  }

  cellBlocks(nodes: TypstNode[], context: BlockContext): Block[] {
    this.isAfterTable = false
    const blocks = this.blocks(nodes, {
      ...context,
      indent: 0,
      enumDepth: 0,
      listDepth: 0,
      enumItem: undefined,
    })
    // Word requires every cell to end with a paragraph.
    if (blocks.length === 0 || blocks[blocks.length - 1] instanceof Table) {
      blocks.push(
        new Paragraph({
          bidirectional: true,
          style: context.paragraphStyle,
        }),
      )
    }
    return blocks
  }

  table(node: TypstNode, context: BlockContext): Block[] {
    const columns: string[] = Array.isArray(node.columns)
      ? node.columns.map(String)
      : Array(typeof node.columns === "number" ? node.columns : 1).fill("1fr")
    const cells = flatten(node.children).flatMap((child) =>
      ["header", "footer"].includes(child.func)
        ? flatten(child.children)
        : [child],
    )
    if (cells.length === 0) {
      return []
    }

    const fixed = columns.map((c) =>
      c.includes("fr") ? undefined : parsePoints(c),
    )
    const fixedWidth = fixed.reduce<number>((sum, c) => sum + (c ?? 0) * 20, 0)
    const fractions = columns.map((c, i) =>
      fixed[i] !== undefined ? 0 : parseFloat(c) || 1,
    )
    const totalFractions = fractions.reduce((sum, f) => sum + f, 0) || 1
    const remaining = Math.max(context.width - fixedWidth, 0)
    const widths = columns.map((_, i) =>
      Math.floor(
        fixed[i] !== undefined
          ? fixed[i]! * 20
          : (remaining * fractions[i]) / totalFractions,
      ),
    )

    const hasLines =
      node.func === "table" && !("stroke" in node && node.stroke === null)
    const occupied: boolean[][] = []
    const rows: TableCell[][] = []
    let x = 0
    let y = 0
    for (const cell of cells) {
      const isCell = cell.func === "cell"
      const colspan = Math.min((isCell && cell.colspan) || 1, columns.length)
      const rowspan = (isCell && cell.rowspan) || 1
      while (occupied[y]?.[x] || x + colspan > columns.length) {
        x++
        if (x >= columns.length) {
          x = 0
          y++
        }
      }
      for (let row = y; row < y + rowspan; row++) {
        occupied[row] ??= []
        for (let column = x; column < x + colspan; column++) {
          occupied[row][column] = true
        }
      }

      const isHeader = hasLines && !this.plainTables && (x === 0 || y === 0)
      const content = isCell ? childrenOf(cell) : [cell]
      // A cell that the template colors, like rgb("#ffe14d").
      const fill =
        isCell && typeof cell.fill === "string"
          ? /#([0-9a-f]{6})\b/i.exec(cell.fill)?.[1].toUpperCase()
          : undefined
      const hasList = content.some((c) =>
        ["enum", "list", "item"].includes(c.func),
      )
      const width = widths.slice(x, x + colspan).reduce((sum, w) => sum + w, 0)
      rows[y] ??= []
      rows[y].push(
        new TableCell({
          columnSpan: colspan,
          rowSpan: rowspan,
          borders: hasLines ? undefined : NO_LINES,
          verticalAlign: VerticalAlign.CENTER,
          width: { size: width, type: WidthType.DXA },
          // Narrow columns have no room for the regular margins.
          margins: width < 1000 ? { left: 20, right: 20 } : undefined,
          shading:
            fill || isHeader
              ? {
                  type: ShadingType.CLEAR,
                  color: "auto",
                  fill: fill ?? "CCCCCC",
                }
              : undefined,
          children: this.cellBlocks(content, {
            ...context,
            width: width - (width < 1000 ? 40 : 160),
            paragraphStyle: !hasLines
              ? undefined
              : isHeader
                ? STYLES.tableTitle
                : STYLES.tableText,
            alignment: hasList && hasLines ? AlignmentType.LEFT : undefined,
          }),
        }),
      )
      x += colspan
      if (x >= columns.length) {
        x = 0
        y++
      }
    }

    return [
      new Table({
        style: hasLines ? STYLES.table : undefined,
        visuallyRightToLeft: true,
        layout: TableLayoutType.FIXED,
        width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
        indent: { size: context.indent, type: WidthType.DXA },
        columnWidths: widths,
        borders: hasLines
          ? undefined
          : { ...NO_LINES, insideHorizontal: NO_LINE, insideVertical: NO_LINE },
        rows: Array.from(
          { length: rows.length },
          (_, i) =>
            new TableRow({
              children: rows[i] ?? [],
              cantSplit: true,
              // Titles are repeated when the table goes on to another page.
              tableHeader:
                (i === 0 && hasLines && !this.plainTables && rows.length > 1) ||
                undefined,
            }),
        ),
      }),
    ]
  }

  /**
   * Stretches every line across the whole column, as required in military
   * letters. Word only stretches justified lines that end with a line break.
   */
  stretched(
    style: string,
    lines: { text: string; bold?: boolean }[],
    options: { border?: boolean; children?: ParagraphChild[] } = {},
  ) {
    return new Paragraph({
      bidirectional: true,
      style,
      border: options.border ? BOX : undefined,
      children: [
        ...(options.children ?? []),
        ...lines.flatMap((line) => [
          this.run(line.text, { bold: line.bold }),
          new TextRun({ break: 1 }),
        ]),
      ],
    })
  }

  line(style: string, children: ParagraphChild[]) {
    return new Paragraph({ bidirectional: true, style, children })
  }

  letterhead({ parameters, layout }: PreparedDocument): Block[] {
    const logos = [
      ...(parameters["for-civillians"] ? ["assets/idf-logo.png"] : []),
      ...(layout.logos.length > 0 ? layout.logos : ["assets/logo.png"]),
    ]
      .map((logo, i) =>
        // Next to the details, and not in a table, so both are easy to edit.
        this.image(logo, { width: 68, height: 68 }, 68, {
          horizontalPosition: {
            relative: HorizontalPositionRelativeFrom.MARGIN,
            ...(i === 0
              ? { align: HorizontalPositionAlign.RIGHT }
              : {
                  offset:
                    (PAGE_WIDTH - 5 * CM) * 635 - (68 * (i + 1) + 8 * i) * 9525,
                }),
          },
          verticalPosition: {
            relative: VerticalPositionRelativeFrom.PARAGRAPH,
            offset: 0,
          },
          wrap: { type: TextWrappingType.SQUARE },
          margins: { top: 0, bottom: 0, left: 114300, right: 114300 },
          layoutInCell: true,
        }),
      )
      .filter((logo) => logo !== undefined)

    const nonEmpty = (text: string) =>
      text
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== "")
    const phoneIndex = layout.senderDetails.indexOf("טלפון")
    const unit =
      phoneIndex === -1
        ? layout.senderDetails
        : layout.senderDetails.slice(0, phoneIndex)
    const phones =
      phoneIndex === -1 ? "" : layout.senderDetails.slice(phoneIndex)

    const border = layout.authorBorder
    const blocks: Block[] = [
      this.stretched(
        STYLES.sender,
        [
          ...nonEmpty(unit).map((text) => ({ text, bold: true })),
          ...nonEmpty(phones).map((text) => ({ text })),
        ],
        { border, children: logos },
      ),
      ...(parameters.hebdate
        ? [
            this.stretched(
              STYLES.sender,
              [
                { text: parameters.hebdate.join(" ") },
                { text: parameters.engdate.join(" ") },
              ],
              { border },
            ),
          ]
        : []),
    ]

    const recipients = (value: string[] | string) =>
      [value].flat().filter((recipient) => recipient !== "")
    for (const to of recipients(parameters.to)) {
      blocks.push(
        this.line(
          STYLES.recipient,
          this.languageRuns(`אל: ${to}`, { underline: true }),
        ),
      )
    }
    for (const da of recipients(parameters.da)) {
      blocks.push(this.line(STYLES.recipient, this.languageRuns(`דע: ${da}`)))
    }
    if (parameters.title) {
      if (layout.greeting) {
        blocks.push(
          this.line(STYLES.greeting, this.languageRuns(`${layout.greeting},`)),
        )
      }
      blocks.push(
        this.line(STYLES.title, [
          this.run("הנדון: "),
          ...this.languageRuns(parameters.title, {
            bold: true,
            underline: true,
          }),
        ]),
      )
    }
    return blocks
  }

  signature({ parameters, layout }: PreparedDocument): Block[] {
    const signature =
      parameters.signature &&
      this.image(
        parameters.signature,
        { width: (layout.signatureWidth * 96) / 2.54 },
        226,
      )
    return [
      this.line(STYLES.closing, [this.run("בברכה,")]),
      ...(signature
        ? [
            new Paragraph({
              bidirectional: true,
              style: STYLES.closing,
              alignment: AlignmentType.CENTER,
              children: [signature],
            }),
          ]
        : []),
      this.stretched(STYLES.signature, [
        { text: `${layout.rank} ${parameters.author}` },
        ...layout.jobTitle
          .split("\n")
          .filter((line) => line.trim() !== "")
          .map((text) => ({ text: text.trim() })),
      ]),
    ]
  }
}

/** Whether a numbered item is a title, in bold, of what is written under it. */
const isSectionTitle = (nodes: TypstNode[]) => {
  const isBlank = (node: TypstNode) =>
    ["space", "parbreak", "metadata"].includes(node.func)
  const start = nodes.findIndex((node) => !isBlank(node))
  let end = start
  while (end !== -1 && nodes[end]?.func === "strong") {
    do {
      end++
    } while (nodes[end]?.func === "space")
  }
  return (
    start !== -1 &&
    end > start &&
    nodes.slice(end).some((n) => !isBlank(n)) &&
    (nodes[end].func === "parbreak" || INLINE_BLOCKERS.has(nodes[end].func))
  )
}

/**
 * Two things that the library writes differently than Word does.
 *
 * The section goes from right to left, which is what puts the first column on
 * the right. And only a list that starts again says so, and only for its first
 * level: with the library's instructions for every level, Word may start the
 * numbers again in the middle of a list after it was edited.
 */
const writeLikeWord = (file: Document) => {
  const { numbering, documentWrapper } = file as any
  const create = numbering.createConcreteNumberingInstance.bind(numbering)
  numbering.createConcreteNumberingInstance = (...list: unknown[]) => {
    create(...list)
    for (const list of numbering.concreteNumberingMap.values()) {
      const startsAgain = list.reference === "numbers" && list.instance > 0
      let level = 0
      list.root = list.root.filter(
        ({ rootKey }: { rootKey: string }) =>
          rootKey !== "w:lvlOverride" || (level++ === 0 && startsAgain),
      )
    }
  }

  for (const section of documentWrapper.document.body.sections) {
    const grid = section.root.findIndex(
      ({ rootKey }: { rootKey: string }) => rootKey === "w:docGrid",
    )
    section.root.splice(
      grid === -1 ? section.root.length : grid,
      0,
      new OnOffElement("w:bidi"),
    )
  }
}

export const exportToWord = async (
  document: OCDocument,
): Promise<Blob | undefined> => {
  const result = await queryWordContent(document)
  if (!result) {
    return
  }
  const { prepared, content } = result
  const { parameters, layout } = prepared

  const paths = findImagePaths(content)
  for (const path of [
    "assets/idf-logo.png",
    "assets/logo.png",
    ...layout.logos,
    ...(parameters.signature ? [parameters.signature] : []),
  ]) {
    paths.add(normalizePath(path))
  }
  const images = new Map<string, LoadedImage>()
  await Promise.all(
    [...paths].map(async (path) => {
      const image = await loadImage(path)
      if (image) {
        images.set(path, image)
      }
    }),
  )

  const standalone = STANDALONE_TEMPLATES.includes(document.type)
  const landscape = document.type === "form-870"
  const margin = Math.round((landscape ? 1 : 2.5) * CM)
  const context: BlockContext = {
    indent: 0,
    enumDepth: 0,
    listDepth: 0,
    style: {},
    width: landscape
      ? (PAGE_HEIGHT - 2 * margin - COLUMN_GAP) / 2
      : PAGE_WIDTH - 2 * margin,
  }
  const converter = new WordConverter(
    images,
    PLAIN_TABLE_TEMPLATES.includes(document.type),
  )

  const body = converter.blocks(flatten(content), context)
  const children: Block[] = [
    ...(standalone ? [] : converter.letterhead(prepared)),
    // An empty document has a line to start writing in.
    ...(body.length > 0 ? body : [new Paragraph({ bidirectional: true })]),
    ...(standalone ? [] : converter.signature(prepared)),
    ...converter.blocks(converter.afterSignature, context),
  ]
  if (children[children.length - 1] instanceof Table) {
    // Word requires a paragraph at the end.
    children.push(new Paragraph({ bidirectional: true }))
  }

  const secretness = (style: string) =>
    converter.line(style, [
      converter.run(parameters.secretness, { bold: true, underline: true }),
    ])
  const footer = standalone
    ? []
    : [
        ...(["סודי", "סודי ביותר"].includes(parameters.secretness)
          ? [secretness(STYLES.footer)]
          : []),
        ...(layout.slogan
          ? [
              converter.line(
                STYLES.footer,
                converter.languageRuns(layout.slogan, { italics: true }),
              ),
            ]
          : []),
      ]

  const file = new Document({
    title: parameters.title,
    creator: parameters.author,
    lastModifiedBy: parameters.author,
    externalStyles: getWordStyles({
      font: layout.useDavidCLM ? "David CLM" : "David",
      size: landscape ? 20 : document.type === "letter-in-memory" ? 36 : 24,
      lineDistance: landscape ? 1 : layout.lineDistance,
      columnIndent: context.width - COLUMN,
    }),
    numbering: {
      config: [
        {
          reference: "bullets",
          levels: ["•", "◦", "▪", "•", "◦", "▪"].map((text, level) => ({
            level,
            text,
            format: LevelFormat.BULLET,
            alignment: AlignmentType.LEFT,
            style: levelStyle(level),
          })),
        },
        ...converter.numbering,
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: PAGE_WIDTH,
              height: PAGE_HEIGHT,
              orientation: landscape
                ? PageOrientation.LANDSCAPE
                : PageOrientation.PORTRAIT,
            },
            margin: {
              top: margin,
              bottom: margin,
              left: margin,
              right: margin,
            },
          },
          column: landscape ? { count: 2, space: COLUMN_GAP } : undefined,
        },
        headers: standalone
          ? undefined
          : {
              default: new Header({
                children: [
                  secretness(STYLES.header),
                  converter.line(STYLES.header, [
                    new TextRun({ children: [PageNumber.CURRENT] }),
                  ]),
                ],
              }),
            },
        footers:
          footer.length === 0
            ? undefined
            : { default: new Footer({ children: footer }) },
        children,
      },
    ],
  })
  writeLikeWord(file)
  return attachOriginal(
    await Packer.toBlob(file),
    document,
    getTemplates()[document.type]?.parameters ?? [],
  )
}
