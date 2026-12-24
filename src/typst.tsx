import { getImageName, IMAGE_TYPES, prepareImage } from "./images"
import { getLocalStorage } from "./hooks"
import { JSONContent } from "@tiptap/react"
import { IconName } from "./components/Icon"
import { Settings } from "./pages/SettingsPage"
import { getDefaultJobTitle, getDefaultRank, getDefaultSenderDetails, OCDocument } from "./models"
import { getDateParts } from "./dates"
import { showFailureMessage } from "./ui-utilities"
import { getTemplates } from "./templateRegistry"
import { TypstClient } from "./typstClient"
import { ADDED_PARTS, getAddedParts, getPartsPlan } from "./documentParts"

import { TEMPLATES, LIBRARY_CODE } from "./templates"

export const TYPE_TO_EXTENSION = IMAGE_TYPES

declare global {
  interface Window {
    typstCompiler?: TypstClient
    fetchedImages?: Map<string, string>
  }
}

const lastShadows = new Map<string, string>()
const cachedMapShadowBase64 = (
  compiler: TypstClient,
  path: string,
  base64Str: string,
) => {
  if (lastShadows.get(path) !== base64Str) {
    compiler.mapShadow(
      path,
      Uint8Array.from(window.atob(base64Str), (c) => c.charCodeAt(0)),
    )
    lastShadows.set(path, base64Str)
  }
}

let setTypstReady: (compiler: TypstClient) => void
export const typstReady = new Promise<TypstClient>((resolve) => {
  setTypstReady = resolve
})

export const initializeTypst = async () => {
  try {
    const fetchBytes = async (url: string) =>
      new Uint8Array(await (await fetch(url)).arrayBuffer())

    const [compiler, logo, idfLogo] = await Promise.all([
      TypstClient.create(),
      fetchBytes("/logo.png"),
      fetchBytes("/idf-logo.png"),
    ])
    compiler.addSource("/preview.json", "false")
    compiler.addSource("/lib.typ", LIBRARY_CODE)
    compiler.mapShadow("/assets/logo.png", logo)
    compiler.mapShadow("/assets/idf-logo.png", idfLogo)
    window.typstCompiler = compiler
    setTypstReady(compiler)
  } catch (e) {
    console.error("Failed to initialize typst:", e)
    alert("שגיאה בטעינת המערכת, אנא רעננו את העמוד.")
  }
}

export const typstEscape = (text: string) => {
  return "#" + JSON.stringify(text)
}

export const fetchImage = async (url: string, fname?: string) => {
  if (window.fetchedImages?.has(url)) {
    return window.fetchedImages.get(url)!
  }

  const r = await fetch(url)
  const v = await r.arrayBuffer()
  if (!fname) {
    fname =
      new Date().toISOString() +
      "." +
      TYPE_TO_EXTENSION[r.headers.get("Content-Type")!]
  }
  window.typstCompiler!.mapShadow("/" + fname, new Uint8Array(v))

  if (!window.fetchedImages) {
    window.fetchedImages = new Map()
  }
  window.fetchedImages.set(url, fname)

  return fname
}

export const fetchAllImages = async (d: JSONContent) => {
  if (d.type === "image" && d.attrs?.src) {
    await prepareImage(d.attrs.src, (path, data) =>
      window.typstCompiler!.mapShadow(path, data),
    )
  }

  const promises: Promise<void>[] = []
  for (const child of d.content ?? []) {
    promises.push(fetchAllImages(child))
  }
  await Promise.all(promises)
}

export const isTiptapEmpty = (d: JSONContent): boolean => {
  if (d.type === "image") return false;
  if (d.type === "text") return (d.text ?? "").trim() === "";
  for (const child of d.content ?? []) {
    if (!isTiptapEmpty(child)) return false;
  }
  return true;
}

export const tiptapToTypst = (d: JSONContent): string => {
  if (d.type === "doc") {
    if (isTiptapEmpty(d)) return ""
    return d.content?.map(tiptapToTypst).join("") ?? ""
  }

  if (d.type === "image") {
    const name = getImageName(d.attrs?.src ?? "")
    const { width, textAlign } = d.attrs ?? {}
    const image = name
      ? `#image(${JSON.stringify(name)}${width ? `, width: ${Number(width)}%` : ""})`
      : `#box(stroke: 0.5pt + gray, inset: 8pt)[${typstEscape("התמונה לא נטענה")}]`
    return textAlign && textAlign !== "justify"
      ? `#align(${textAlign})[${image}]\n\n`
      : image + "\n\n"
  }

  if (d.type === "paragraph") {
    // An empty line is as tall as a line with letters, like in Word.
    const isBlank = (d.content ?? []).every(
      (child) => child.type === "text" && (child.text ?? "").trim() === "",
    )
    let result =
      (isBlank ? "~" : d.content!.map(tiptapToTypst).join("")) + "\n\n"
    if (d.attrs?.textAlign && d.attrs.textAlign !== "justify") {
      result = `#align(${d.attrs.textAlign})[${result}]`
    }
    return result
  }

  if (d.type === "hardBreak") {
    return "#linebreak()"
  }

  if (d.type === "text") {
    let text = typstEscape(d.text ?? "")
    for (const mark of d.marks ?? []) {
      if (mark.type === "bold") {
        text = `*${text}*`
      } else if (mark.type === "italic") {
        text = `_${text}_`
      } else if (mark.type === "underline") {
        text = `#underline[${text}]`
      } else if (mark.type === "highlight") {
        text = `#highlight[${text}]`
      } else if (mark.type === "strike") {
        text = `#strike[${text}]`
      }
      if (mark.type === "link") {
        let href = mark.attrs?.href ?? ""
        if (href !== "" && !href.includes("://")) {
          href = "https://" + href
        }
        text = `#link(${JSON.stringify(href)})[${text}]`
      }
    }

    return text
  }

  if (d.type === "bulletList") {
    return (
      "#list(" +
      d.content?.map(
        (child) =>
          `list.item[${child.content?.map(tiptapToTypst).join("\n\n")}]`,
      ) +
      ")"
    )
  }

  if (d.type === "orderedList") {
    const start = Number(d.attrs?.start ?? 1)
    return (
      "#enum(" +
      (start > 1 ? `start: ${start}, ` : "") +
      d.content?.map(
        (child) =>
          `enum.item[${child.content?.map(tiptapToTypst).join("\n\n")}]`,
      ) +
      ")"
    )
  }

  if (d.type === "table") {
    const columnCount = d.content![0].content!.reduce(
      (sum, cell) => sum + (cell.attrs?.colspan ?? 1),
      0,
    )
    return (
      `#table(columns: ${columnCount} * (1fr,),` +
      d.content
        ?.map((child) =>
          child.content
            ?.map((child) => {
              const colspan = child.attrs?.colspan ?? 1
              const rowspan = child.attrs?.rowspan ?? 1
              const content = "[" + tiptapToTypst(child) + "]"
              return colspan > 1 || rowspan > 1
                ? `table.cell(colspan: ${colspan}, rowspan: ${rowspan})${content}`
                : content
            })
            .join(","),
        )
        .join(",") +
      ")"
    )
  }

  if (d.type === "tableCell") {
    return d.content?.map(tiptapToTypst).join("") ?? ""
  }

  return ""
}

export interface TemplateParameter {
  name: string
  label: string
  placeholder?: string
  icon?: IconName
  lines?: number
  isTypst?: boolean
  isImage?: boolean
  // The answers that the template knows, which are chosen and not typed.
  options?: string[]
  // Read by the template and not shown, like a number or a color.
  isData?: boolean
  defaultContent?: JSONContent
  tutorial?: React.ReactNode
  variadic?: boolean
  // Starts without items, unlike other fields that repeat.
  isOptional?: boolean
  children?: TemplateParameter[]
  errorChecker?: (v: string) => string | undefined
  typstChecker?: (v: JSONContent) => string | undefined
}

export interface TemplateButton {
  icon: IconName
  label: string
  onClick: (parameters: any) => Promise<void>
}

export interface TemplateInfo {
  group: string
  name: string
  parameters: TemplateParameter[]
  color: string
  typstPreamble?: string
  // Fields that follow from other fields are set here, when a field changes.
  onChange?: (
    previous: Record<string, unknown>,
    next: Record<string, unknown>,
  ) => Record<string, unknown>
  postprocess?: (parameters: any) => Promise<void>
  buttons?: TemplateButton[]
}

export const TEMPLATE_GROUPS = ["כללי", "צה״לי", "בה״די", "בה״די - אלון"]
export { TEMPLATES }

/** Gives the compiler everything the document needs, for any output format. */
const prepareDocument = async (document: OCDocument) => {
  const settings = {
    ...getLocalStorage<Settings>("Settings"),
    ...(document.overrideSettings ? (document.settings ?? {}) : {}),
  }
  const parameters: Record<string, any> = {
    author: settings.fullName ? settings.fullName : "ללא שם",
    title: document.title,
    secretness: document.secretness ?? 'בלמ"ס',
    "for-civillians": document.forCivillians ?? false,
    to: document.to ?? "",
    da: document.da ?? "",
    signature: settings.signature
      ? `signature.${settings.signatureExtension ?? "png"}`
      : "",
  }
  Object.assign(parameters, getDateParts(document))

  const compiler = window.typstCompiler
  if (!compiler) {
    return
  }
  try {
    if (settings.signature) {
      cachedMapShadowBase64(
        compiler,
        `/signature.${settings.signatureExtension ?? "png"}`,
        settings.signature
      )
    }
  } catch (ignored) {}
  compiler.addSource("/parameters.json", JSON.stringify(parameters))
  const templateParameters = JSON.parse(
    JSON.stringify(document.parameters ?? {}),
  )
  if (ADDED_PARTS in templateParameters) {
    // In a form that can be read, whatever was saved.
    templateParameters[ADDED_PARTS] = getAddedParts({
      ...document,
      parameters: templateParameters,
    })
  }
  const templates = getTemplates()
  const translateParameters = async (
    paramInfos: TemplateParameter[],
    parameters: Record<string, any>,
  ) => {
    for (const key in parameters) {
      if (typeof parameters[key] === "string") {
        parameters[key] = parameters[key].replace(/\\t/g, "    ")
      }

      const p = paramInfos.find((x) => x.name === key)
      if (p === undefined) {
        delete parameters[key]
        continue
      }

      if (p.isTypst) {
        try {
          const d: JSONContent = JSON.parse(parameters[key])
          await fetchAllImages(d)
          parameters[key] = tiptapToTypst(d)
        } catch (e) {
          console.log(e)
        }
      }

      if (p.isImage && parameters[key] != "") {
        try {
          parameters[key] = await fetchImage(parameters[key])
        } catch (e) {
          delete parameters[key]
          showFailureMessage(`לצערי לא ניתן להשיג את התמונה שהוזנה ב${p.label}`)
        }
      }

      if (p.children && p.variadic) {
        for (const v of parameters[key]) {
          await translateParameters(p.children, v)
        }
      }
    }
  }
  const postprocess = templates[document.type].postprocess
  await translateParameters(
    templates[document.type].parameters,
    templateParameters,
  )
  // Templates don't know about these, so they're added to what they return.
  const plan = getPartsPlan(document, templateParameters[ADDED_PARTS] ?? [])
  delete templateParameters[ADDED_PARTS]
  compiler.addSource("/parts.json", JSON.stringify(plan))
  if (postprocess) {
    try {
      await postprocess(templateParameters)
    } catch (e) {
      console.log(e)
    }
  }

  if (templates[document.type].typstPreamble) {
    compiler.addSource("/lib.typ",
      LIBRARY_CODE + "\n\n" + templates[document.type].typstPreamble,
    )
  }

  compiler.addSource("/templateParameters.json",
    JSON.stringify(templateParameters),
  )
  const logos = []
  const promises: Promise<void>[] = []
  let i = 0
  for (const logo of settings.logos ?? []) {
    const uploadedLogo = settings.uploadedLogos?.find((l) => l.id === logo)
    if (!uploadedLogo && !logo.startsWith("/") && !logo.startsWith("http")) {
      // It was uploaded in another browser, so it's missing here.
      continue
    }
    if (uploadedLogo) {
      const logoName = `assets/${uploadedLogo.id}.${uploadedLogo.extension}`
      cachedMapShadowBase64(compiler, "/" + logoName, uploadedLogo.data)
      logos.push(logoName)
    } else {
      const logoName = `assets/logo-${i}.${logo.split(".").at(-1)}`
      promises.push(
        fetchImage(logo, logoName).then(() => {})
      )
      logos.push(logoName)
    }
    i++
  }
  await Promise.all(promises)

  const getOverridableField = (field: keyof Settings, getDefault: (s: Settings) => string) => {
    // 1. Document specific setting, if present
    if (document.overrideSettings && document.settings?.[field]) {
      return document.settings[field] as string;
    }
    
    // 2. Preset if chosen
    if (settings.preset && settings.preset !== "custom") {
      return getDefault(settings);
    }
    
    // 3. If custom is chosen, then used provided
    if (settings[field]) {
      return settings[field] as string;
    }
    
    // 4. If custom and the field is not provided, then default value
    return getDefault(settings);
  };

  const layout = {
    logos,
    jobTitle: getOverridableField("jobTitle", getDefaultJobTitle),
    senderDetails: getOverridableField("senderDetails", getDefaultSenderDetails),
    rank: getOverridableField("rank", getDefaultRank),
    sex: settings.sex ?? "זכר",
    signatureWidth: settings.signatureWidth ?? 4,
    useDavidCLM: settings.useDavidCLM ?? false,
    lineDistance: settings.lineDistance ?? 1.5,
    greeting: settings.greeting ?? "שלום רב",
    authorBorder: settings.authorBorder ?? false,
    slogan: settings.slogan ?? "",
  }

  compiler.addSource("/main.typ",
    `
  #import "lib.typ": *
  
  #show: if not-idf-document.at("${document.type}", default: none) == none { idf-document.with(
    author: ${JSON.stringify(settings.fullName ?? "")},
    job-title: ${JSON.stringify(layout.jobTitle)},
    sender-details: ${JSON.stringify(layout.senderDetails)},
    rank: ${JSON.stringify(layout.rank)},
    sex: ${JSON.stringify(layout.sex)},
    logos: (${logos.length > 0 ? logos.map((v) => JSON.stringify(v)).join(", ") + "," : ""}),
    signature-width: ${layout.signatureWidth},
    use-david-clm: ${layout.useDavidCLM},
    line-distance: ${layout.lineDistance},
    greeting: ${JSON.stringify(layout.greeting)},
    author-border: ${layout.authorBorder},
    slogan: ${JSON.stringify(layout.slogan)},
    ..json("parameters.json")
  ) } else { (body) => body }
  
  #arrange-parts(${document.type}(..json("templateParameters.json")), json("parts.json"))
        `.trim(),
  )

  return {
    compiler,
    parameters,
    layout,
    typstPreamble: templates[document.type].typstPreamble ?? "",
  }
}

export type PreparedDocument = NonNullable<
  Awaited<ReturnType<typeof prepareDocument>>
>

const showCompilationFailure = (e: unknown) =>
  showFailureMessage(
    `אוי לא! הייתה שגיאה במהלך הכנת המסמך, אנא צלמו את זה ושלחו למפתחים:\n${e}`,
  )

/**
 * Evaluates the document's template and returns its content as a JSON tree,
 * which lets us build a Word file without rewriting every template.
 */
export const queryWordContent = (document: OCDocument) =>
  window.typstCompiler?.exclusive(() => runWordQuery(document))

const runWordQuery = async (document: OCDocument) => {
  const prepared = await prepareDocument(document)
  if (!prepared) {
    return
  }
  const { compiler, layout, parameters, typstPreamble } = prepared

  // Contextual values only exist after layout, so here they're given directly.
  const overrides = `
#let s(male-text, female-text) = ${layout.sex === "זכר" ? "male-text" : "female-text"}
#let author-name() = ${typstEscape(parameters.author).slice(1)}
#let after-signature(body) = [#metadata(body) <word-after-signature>]
`
  compiler.addSource("/word-lib.typ",
    LIBRARY_CODE + overrides + typstPreamble,
  )
  compiler.addSource("/word.typ",
    `#import "word-lib.typ": *
#metadata(arrange-parts(${document.type}(..json("templateParameters.json")), json("parts.json"))) <word-body>`,
  )

  try {
    const content = await compiler.query<any[]>("/word.typ", "<word-body>")
    return { prepared, content: content[0] }
  } catch (e) {
    showCompilationFailure(e)
  }
}

const compileWith = <T,>(
  document: OCDocument,
  compile: (compiler: TypstClient) => Promise<T>,
  // Compiled instead when the document can't be.
  fallback = document,
) =>
  window.typstCompiler?.exclusive(async () => {
    const run = async (document: OCDocument) => {
      const prepared = await prepareDocument(document)
      return prepared && (await compile(prepared.compiler))
    }
    if (fallback !== document) {
      try {
        return await run(document)
      } catch (e) {
        console.warn("Failed to show the empty fields", e)
      }
    }
    try {
      return await run(fallback)
    } catch (e) {
      showCompilationFailure(e)
    }
  })

export const compilePdf = (document: OCDocument) =>
  compileWith(document, (compiler) => compiler.compilePdf("/main.typ"))

/** @param original the document without the texts that only the preview has */
export const renderPreview = (document: OCDocument, original = document) =>
  compileWith(
    document,
    async (compiler) => {
      compiler.addSource("/preview.json", "true")
      try {
        return await compiler.renderPreview("/main.typ")
      } finally {
        compiler.addSource("/preview.json", "false")
      }
    },
    original,
  )
