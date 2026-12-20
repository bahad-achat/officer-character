/**
 * Work that waits a moment so that it doesn't run on every key press. It always
 * runs before the page is left, so nothing that was typed is ever lost.
 */
const tasks = new Map<string, { run: () => void; timer: number }>()

const runTask = (key: string) => {
  const task = tasks.get(key)
  if (task) {
    clearTimeout(task.timer)
    tasks.delete(key)
    task.run()
  }
}

/** Runs at most once per `delay`, with the last function it was given. */
export const defer = (key: string, run: () => void, delay: number) => {
  const timer =
    tasks.get(key)?.timer ?? window.setTimeout(() => runTask(key), delay)
  tasks.set(key, { run, timer })
}

export const flushDeferred = (key?: string) => {
  if (key !== undefined) {
    runTask(key)
    return
  }
  // A task may defer another one: an editor's change is followed by a save.
  while (tasks.size > 0) {
    runTask(tasks.keys().next().value!)
  }
}

export const cancelDeferred = (key: string) => {
  clearTimeout(tasks.get(key)?.timer)
  tasks.delete(key)
}

window.addEventListener("pagehide", () => flushDeferred())
window.addEventListener("popstate", () => flushDeferred(), true)
window.document.addEventListener("visibilitychange", () => {
  if (window.document.visibilityState === "hidden") {
    flushDeferred()
  }
})
