import type {
  PreviewPage,
  PreviewUpdate,
  WorkerRequest,
  WorkerResponse,
} from "./typstWorker"
import { offline } from "./config"

export type { PreviewPage }

export interface Preview {
  // Letter shapes and styles that all of the pages use.
  shared: string
  pages: PreviewPage[]
}

// The compiler's memory grows with every edit and is never returned, so in long
// sessions it is replaced with a new one before it slows down the computer.
const MAX_MEMORY_GROWTH_MB = 150

type Request = WorkerRequest extends infer R
  ? R extends { id: number }
    ? Omit<R, "id">
    : never
  : never

class WorkerConnection {
  private worker = new Worker(new URL("./typstWorker.ts", import.meta.url), {
    type: "module",
  })
  private nextId = 0
  private pending = new Map<
    number,
    { resolve: (v: any) => void; reject: (e: Error) => void }
  >()

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      const { resolve, reject } = this.pending.get(data.id)!
      this.pending.delete(data.id)
      if (data.error !== undefined) {
        reject(new Error(data.error))
      } else {
        resolve(data.result)
      }
    }
    this.worker.onerror = (e) => {
      this.pending.forEach(({ reject }) => reject(new Error(e.message)))
      this.pending.clear()
    }
  }

  send(request: WorkerRequest) {
    this.worker.postMessage(request)
  }

  request<T>(request: Request): Promise<T> {
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.send({ ...request, id } as WorkerRequest)
    })
  }

  close() {
    this.worker.terminate()
  }
}

const connectFrom = async (compilerUrl: string, rendererUrl: string) => {
  const connection = new WorkerConnection()
  try {
    await connection.request({ type: "init", compilerUrl, rendererUrl })
    return connection
  } catch (e) {
    connection.close()
    throw e
  }
}

const connectLocally = () =>
  connectFrom(
    "/resources/typst_ts_web_compiler_bg.wasm",
    "/resources/typst_ts_renderer_bg.wasm",
  )

const CDN_COMPILER =
  "https://cdn.jsdelivr.net/npm/@myriaddreamin/typst-ts-web-compiler@0.7.0/pkg/typst_ts_web_compiler_bg.wasm"
const CDN_RENDERER =
  "https://cdn.jsdelivr.net/npm/@myriaddreamin/typst-ts-renderer@0.7.0/pkg/typst_ts_renderer_bg.wasm"
const CDN_TIMEOUT_MS = 4000

const connect = async () => {
  if (window.matchMedia("(display-mode: standalone)").matches || offline) {
    return connectLocally()
  }
  // Some networks block the CDN, or never answer, so the site's own copy is
  // the fallback. A slow answer is fine, but there has to be one.
  const cdn = connectFrom(CDN_COMPILER, CDN_RENDERER)
  const noAnswer = new Promise<never>((_, reject) => {
    const timer = setTimeout(
      () => reject(new Error("The CDN doesn't answer")),
      CDN_TIMEOUT_MS,
    )
    fetch(CDN_COMPILER, { method: "HEAD" })
      .then(() => clearTimeout(timer))
      .catch(() => {})
  })
  try {
    return await Promise.race([cdn, noAnswer])
  } catch (e) {
    console.warn("Failed to load the compiler from the CDN", e)
    cdn.then((connection) => connection.close()).catch(() => {})
    return connectLocally()
  }
}

/** The compiler runs in the background, so it never interrupts the typing. */
export class TypstClient {
  /** Every binary file the compiler was given, by its absolute path. */
  readonly files = new Map<string, Uint8Array>()
  private sources = new Map<string, string>()
  private preview: Preview = { shared: "", pages: [] }
  private initialMemoryMb?: number
  private replacing = false
  private queue: Promise<unknown> = Promise.resolve()

  private constructor(private connection: WorkerConnection) {}

  static async create() {
    return new TypstClient(await connect())
  }

  /**
   * Runs functions one after the other, so that the files of one document are
   * never replaced by another document's files before it is compiled.
   */
  exclusive<T>(run: () => Promise<T>): Promise<T> {
    const result = this.queue.then(run)
    this.queue = result.catch(() => {})
    return result
  }

  addSource(path: string, content: string) {
    if (this.sources.get(path) !== content) {
      this.sources.set(path, content)
      this.connection.send({ type: "source", path, content })
    }
  }

  mapShadow(path: string, content: Uint8Array) {
    this.files.set(path, content)
    this.connection.send({ type: "file", path, content })
  }

  compilePdf(mainFilePath: string) {
    return this.connection.request<Uint8Array | undefined>({
      type: "pdf",
      mainFilePath,
    })
  }

  async renderPreview(mainFilePath: string): Promise<Preview | undefined> {
    const update = await this.connection.request<PreviewUpdate | undefined>({
      type: "preview",
      mainFilePath,
    })
    if (!update) {
      return
    }
    const { pages } = this.preview
    this.preview = {
      shared: update.shared ?? this.preview.shared,
      pages: update.pages.map((page, i) => page ?? pages[i]),
    }

    this.initialMemoryMb ??= update.memoryMb
    if (update.memoryMb - this.initialMemoryMb > MAX_MEMORY_GROWTH_MB) {
      this.replaceWorker()
    }
    return this.preview
  }

  query<T>(mainFilePath: string, selector: string) {
    return this.connection.request<T>({ type: "query", mainFilePath, selector })
  }

  private async replaceWorker() {
    if (this.replacing) {
      return
    }
    this.replacing = true
    try {
      const connection = await connect()
      await this.exclusive(async () => {
        this.sources.forEach((content, path) =>
          connection.send({ type: "source", path, content }),
        )
        this.files.forEach((content, path) =>
          connection.send({ type: "file", path, content }),
        )
        this.connection.close()
        this.connection = connection
        this.initialMemoryMb = undefined
      })
    } catch (e) {
      console.error("Failed to replace the compiler", e)
    } finally {
      this.replacing = false
    }
  }
}
