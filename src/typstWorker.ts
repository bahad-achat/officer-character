import {
  createTypstCompiler,
  createTypstRenderer,
  preloadRemoteFonts,
  TypstCompiler,
  TypstRenderer,
} from "@myriaddreamin/typst.ts"
import { disableDefaultFontAssets } from "@myriaddreamin/typst.ts/dist/esm/options.init.mjs"

export interface PreviewPage {
  svg: string
  width: number
  height: number
}

export type WorkerRequest =
  | { type: "init"; id: number; compilerUrl: string; rendererUrl: string }
  | { type: "source"; path: string; content: string }
  | { type: "file"; path: string; content: Uint8Array }
  | { type: "pdf"; id: number; mainFilePath: string }
  | { type: "preview"; id: number; mainFilePath: string }
  | { type: "query"; id: number; mainFilePath: string; selector: string }

export interface PreviewUpdate {
  // Only sent when it changed.
  shared?: string
  // A page that didn't change is null.
  pages: (PreviewPage | null)[]
  memoryMb: number
}

export interface WorkerResponse {
  id: number
  result?: any
  error?: string
}

// The compiler never returns memory, so its size is reported to the page.
const memories: WebAssembly.Memory[] = []
const rememberMemory = (r: any) => {
  const memory = (r.instance ?? r).exports?.memory
  if (memory) {
    memories.push(memory)
  }
  return r
}
const { instantiate, instantiateStreaming } = WebAssembly
WebAssembly.instantiate = async (...args: any) =>
  rememberMemory(await (instantiate as any)(...args))
WebAssembly.instantiateStreaming = async (...args: any) =>
  rememberMemory(await (instantiateStreaming as any)(...args))

let compiler: TypstCompiler
let renderer: TypstRenderer

const PAGE_START = '<g class="typst-page"'
let lastShared = ""
let lastPages: string[] = []

/** Splits the document, so that only changed and visible pages are drawn. */
const getPreviewUpdate = (svg: string): PreviewUpdate => {
  const starts: number[] = []
  for (
    let i = svg.indexOf(PAGE_START);
    i !== -1;
    i = svg.indexOf(PAGE_START, i + 1)
  ) {
    starts.push(i)
  }
  const lastStart = starts.at(-1) ?? 0
  const script = svg.indexOf("<script", lastStart)
  const end = script === -1 ? svg.lastIndexOf("</svg>") : script

  const shared = svg.slice(svg.indexOf(">") + 1, starts[0] ?? end)
  const pages = starts.map((start, i) =>
    svg
      .slice(start, starts[i + 1] ?? end)
      // Every page is drawn on its own, so its position doesn't matter.
      .replace(/ transform="translate\([^)]*\)"/, ""),
  )

  const update: PreviewUpdate = {
    shared: shared === lastShared ? undefined : shared,
    pages: pages.map((page, i) =>
      page === lastPages[i]
        ? null
        : {
            svg: page,
            width: Number(/data-page-width="([^"]*)"/.exec(page)?.[1] ?? 596),
            height: Number(/data-page-height="([^"]*)"/.exec(page)?.[1] ?? 842),
          },
    ),
    memoryMb:
      memories.reduce((sum, m) => sum + m.buffer.byteLength, 0) / 2 ** 20,
  }
  lastShared = shared
  lastPages = pages
  return update
}

const initialize = async (compilerUrl: string, rendererUrl: string) => {
  compiler = createTypstCompiler()
  renderer = createTypstRenderer()
  await Promise.all([
    compiler.init({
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
      getModule: () => compilerUrl,
    }),
    renderer.init({ getModule: () => rendererUrl }),
  ])
}

const compile = async (format: "vector" | "pdf", mainFilePath: string) => {
  const { result } = await compiler.compile({
    format: (format === "vector" ? 0 : 1) as any,
    mainFilePath,
    diagnostics: "none",
  })
  return result as Uint8Array | undefined
}

const handle = async (request: WorkerRequest) => {
  switch (request.type) {
    case "init":
      return initialize(request.compilerUrl, request.rendererUrl)
    case "source":
      return compiler.addSource(request.path, request.content)
    case "file":
      return compiler.mapShadow(request.path, request.content)
    case "pdf":
      return compile("pdf", request.mainFilePath)
    case "preview": {
      const artifactContent = await compile("vector", request.mainFilePath)
      return (
        artifactContent &&
        getPreviewUpdate(
          await renderer.renderSvg({ format: "vector", artifactContent }),
        )
      )
    }
    case "query":
      return compiler.runWithWorld(
        { mainFilePath: request.mainFilePath },
        async (world) => {
          const { hasError, diagnostics } = await world.compile({
            diagnostics: "unix",
          })
          if (hasError) {
            throw new Error(diagnostics?.join("\n"))
          }
          return world.query<any[]>({
            selector: request.selector,
            field: "value",
          })
        },
      )
  }
}

// Requests run one after the other, in the order they were sent.
let queue = Promise.resolve()
self.onmessage = ({ data }: MessageEvent<WorkerRequest>) => {
  queue = queue.then(async () => {
    const respond = (response: Omit<WorkerResponse, "id">) => {
      if ("id" in data) {
        self.postMessage({ id: data.id, ...response })
      } else if (response.error) {
        console.error(response.error)
      }
    }
    try {
      respond({ result: await handle(data) })
    } catch (e) {
      respond({ error: String(e) })
    }
  })
}
