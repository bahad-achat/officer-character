import {
  createTypstCompiler,
  preloadRemoteFonts,
  TypstCompiler,
  createTypstRenderer,
  TypstRenderer
} from "@myriaddreamin/typst.ts"
import { getLocalStorage, setLocalStorage } from "./hooks"
import { JSONContent } from "@tiptap/react"
import { FontAwesomeIcon } from "./components/FontAwesome"
import { Settings } from "./pages/SettingsPage"
import { getDefaultJobTitle, getDefaultRank, getDefaultSenderDetails, OCDocument } from "./models"
import { formatJewishDateInHebrew, toJewishDate } from "jewish-date"
import { showFailureMessage } from "./ui-utilities"
import { ENGLISH_MONTHS } from "./utilities"
import { disableDefaultFontAssets } from "@myriaddreamin/typst.ts/dist/esm/options.init.mjs"
import { getTemplates } from "./pages/DocumentsPage"
import { offline } from "./config"

import { TEMPLATES, LIBRARY_CODE } from "./templates"

export const TYPE_TO_EXTENSION: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/svg+xml": "svg",
}

declare global {
  interface Window {
    typstCompiler?: TypstCompiler
    typstRenderer?: TypstRenderer
    fetchedImages?: Map<string, string>
  }
}

const lastSources = new Map<string, string>();
const cachedAddSource = (compiler: TypstCompiler, path: string, content: string) => {
  if (lastSources.get(path) !== content) {
    compiler.addSource(path, content);
    lastSources.set(path, content);
  }
}

const lastShadows = new Map<string, string>();
const cachedMapShadowBase64 = (compiler: TypstCompiler, path: string, base64Str: string) => {
  if (lastShadows.get(path) !== base64Str) {
    const binaryStr = window.atob(base64Str)
    const len = binaryStr.length
    const bytes = new Uint8Array(len)
    for (let j = 0; j < len; j++) {
      bytes[j] = binaryStr.charCodeAt(j)
    }
    compiler.mapShadow(path, bytes);
    lastShadows.set(path, base64Str);
  }
}

export const initializeTypst = async () => {
  setLocalStorage("Initializing Typst", true)
  try {
    const compiler = createTypstCompiler()
    await compiler.init({
      beforeBuild: [
        disableDefaultFontAssets(),
        preloadRemoteFonts([
          "/resources/fonts/DavidCLM-Bold.otf",
          "/resources/fonts/DavidCLM-BoldItalic.otf",
          "/resources/fonts/DavidCLM-Medium.otf",
          "/resources/fonts/DavidCLM-MediumItalic.otf",
          "/resources/fonts/DavidLibre-Bold.ttf",
          "/resources/fonts/DavidLibre-Medium.ttf",
          "/resources/fonts/DavidLibre-Regular.ttf",
        ]),
      ],
      getModule: () =>
        window.matchMedia("(display-mode: standalone)").matches || offline
          ? "/resources/typst_ts_web_compiler_bg.wasm"
          : "https://cdn.jsdelivr.net/npm/@myriaddreamin/typst-ts-web-compiler@0.7.0/pkg/typst_ts_web_compiler_bg.wasm",
    })
    compiler.addSource("/lib.typ", LIBRARY_CODE)
    const pngData = await (await fetch("/logo.png")).arrayBuffer()
    compiler.mapShadow("/assets/logo.png", new Uint8Array(pngData))
    const idfLogoData = await (await fetch("/idf-logo.png")).arrayBuffer()
    compiler.mapShadow("/assets/idf-logo.png", new Uint8Array(idfLogoData))

    const renderer = createTypstRenderer()
    await renderer.init({
      getModule: () =>
        window.matchMedia("(display-mode: standalone)").matches || offline
          ? "/resources/typst_ts_renderer_bg.wasm"
          : "https://cdn.jsdelivr.net/npm/@myriaddreamin/typst-ts-renderer@0.7.0/pkg/typst_ts_renderer_bg.wasm",
    })
    window.typstRenderer = renderer
    window.typstCompiler = compiler
  } catch (e) {
    console.error("Failed to initialize typst:", e)
    alert("שגיאה בטעינת המערכת, אנא רעננו את העמוד.")
  } finally {
    setLocalStorage("Initializing Typst", false)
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
  if (d.type === "image") {
    await fetchImage(d.attrs?.src ?? "", d.attrs?.alt)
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
    fetchImage(d.attrs?.src ?? "", d.attrs?.alt)
    return `#image(${JSON.stringify(d.attrs?.alt ?? "")})`
  }

  if (d.type === "paragraph") {
    let result = (d.content?.map(tiptapToTypst).join("") ?? "#box[]") + "\n\n"
    if (d.attrs?.textAlign && d.attrs.textAlign !== "justify") {
      result = `#align(${d.attrs.textAlign})[${result}]`
    }
    return result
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
    return (
      "#enum(" +
      d.content?.map(
        (child) =>
          `enum.item[${child.content?.map(tiptapToTypst).join("\n\n")}]`,
      ) +
      ")"
    )
  }

  if (d.type === "table") {
    const columnCount = d.content![0].content!.length
    return (
      `#table(columns: ${columnCount} * (1fr,),` +
      d.content
        ?.map((child) =>
          child.content
            ?.map((child) => "[" + tiptapToTypst(child) + "]")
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
  icon?: FontAwesomeIcon
  lines?: number
  isTypst?: boolean
  isImage?: boolean
  defaultContent?: JSONContent
  tutorial?: React.ReactNode
  variadic?: boolean
  children?: TemplateParameter[]
  errorChecker?: (v: string) => string | undefined
  typstChecker?: (v: JSONContent) => string | undefined
}

export interface TemplateButton {
  icon: FontAwesomeIcon
  label: string
  onClick: (parameters: any) => Promise<void>
}

export interface TemplateInfo {
  group: string
  name: string
  parameters: TemplateParameter[]
  color: string
  typstPreamble?: string
  postprocess?: (parameters: any) => Promise<void>
  buttons?: TemplateButton[]
}

export const TEMPLATE_GROUPS = ["כללי", "צה״לי", "בה״די", "בה״די - אלון"]
export { TEMPLATES }

export const compileDocument = async (document: OCDocument, format: "pdf" | "vector" = "pdf") => {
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
  if (document.date) {
    const date = new Date(document.date)
    const hebDateObj = document.afterSunset
      ? new Date(date.getTime() + 24 * 60 * 60 * 1000)
      : date
    const hebdate = formatJewishDateInHebrew(toJewishDate(hebDateObj))
      .replace("חשון", "מרחשוון")
      .split(" ")
    parameters.hebdate = [hebdate[0], "ב" + hebdate[1], hebdate[2]]
    parameters.engdate = [
      date.getDate().toString(),
      "ב" + ENGLISH_MONTHS[date.getMonth()],
      date.getFullYear().toString(),
    ]
  }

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
  cachedAddSource(compiler, "/parameters.json", JSON.stringify(parameters))
  const templateParameters = JSON.parse(
    JSON.stringify(document.parameters ?? {}),
  )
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
          parameters[key] = tiptapToTypst(d)

          await fetchAllImages(d)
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
  if (postprocess) {
    try {
      await postprocess(templateParameters)
    } catch (e) {
      console.log(e)
    }
  }

  if (templates[document.type].typstPreamble) {
    cachedAddSource(compiler, 
      "/lib.typ",
      LIBRARY_CODE + "\n\n" + templates[document.type].typstPreamble,
    )
  }

  cachedAddSource(compiler, 
    "/templateParameters.json",
    JSON.stringify(templateParameters),
  )
  const logos = []
  const promises: Promise<void>[] = []
  let i = 0
  for (const logo of settings.logos ?? []) {
    const uploadedLogo = settings.uploadedLogos?.find((l) => l.id === logo)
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

  cachedAddSource(compiler, 
    "/main.typ",
    `
  #import "lib.typ": *
  
  #show: if not-idf-document.at("${document.type}", default: none) == none { idf-document.with(
    author: ${JSON.stringify(settings.fullName ?? "")},
    job-title: ${JSON.stringify(getOverridableField("jobTitle", getDefaultJobTitle))},
    sender-details: ${JSON.stringify(getOverridableField("senderDetails", getDefaultSenderDetails))},
    rank: ${JSON.stringify(getOverridableField("rank", getDefaultRank))},
    sex: ${JSON.stringify(settings.sex ?? "זכר")},
    logos: (${logos.length > 0 ? logos.map((v) => JSON.stringify(v)).join(", ") + "," : ""}),
    signature-width: ${settings.signatureWidth ?? 4},
    use-david-clm: ${settings.useDavidCLM ?? false},
    line-distance: ${settings.lineDistance ?? 1.5},
    greeting: ${JSON.stringify(settings.greeting ?? "שלום רב")},
    author-border: ${settings.authorBorder ?? false},
    slogan: ${JSON.stringify(settings.slogan ?? "")},
    ..json("parameters.json")
  ) } else { (body) => body }
  
  #${document.type}(..json("templateParameters.json"))
        `.trim(),
  )
  try {
    const result = await compiler.compile({
      format: (format === "vector" ? 0 : 1) as any,
      mainFilePath: "/main.typ",
      diagnostics: "none",
    })
    return result.result
  } catch (e) {
    showFailureMessage(
      `אוי לא! הייתה שגיאה במהלך הכנת המסמך, אנא צלמו את זה ושלחו למפתחים:\n${e}`,
    )
  }
}
