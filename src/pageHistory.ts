/**
 * One undo history for everything that is typed on the page, whichever field
 * it's in, like in any word processor.
 */

export type TextSelectionRange = [anchor: number, head: number]

export interface PageChange {
  key: string
  before: string
  after: string
  selectionBefore: TextSelectionRange
  selectionAfter: TextSelectionRange
  // How much longer the text became.
  growth: number
  // Letters of a word that the keyboard is still putting together.
  composing: boolean
  time: number
}

export interface HistoryStep {
  key: string
  value: string
  selection: TextSelectionRange
}

// Letters that are typed one after the other are undone together.
const GROUP_MS = 500
const MAX_TYPED = 3
// Documents may have images inside, so old changes are forgotten.
const MAX_ENTRIES = 300
const MAX_CHARACTERS = 20_000_000

export class PageHistory {
  private entries: PageChange[] = []
  private index = 0

  record(change: PageChange) {
    if (change.before === change.after) {
      return
    }
    const last = this.entries[this.index - 1]
    this.entries.length = this.index
    const isTyping = (growth: number) =>
      growth !== 0 && Math.abs(growth) <= MAX_TYPED
    if (
      last &&
      last.key === change.key &&
      last.after === change.before &&
      (change.composing ||
        (change.time - last.time < GROUP_MS &&
          isTyping(change.growth) &&
          isTyping(last.growth) &&
          Math.sign(change.growth) === Math.sign(last.growth)))
    ) {
      this.entries[this.index - 1] = {
        ...change,
        before: last.before,
        selectionBefore: last.selectionBefore,
      }
      return
    }
    this.entries.push(change)
    let characters = 0
    let kept = 0
    while (kept < this.entries.length && kept < MAX_ENTRIES) {
      const { before, after } = this.entries[this.entries.length - 1 - kept]
      characters += before.length + after.length
      if (kept > 0 && characters > MAX_CHARACTERS) {
        break
      }
      kept++
    }
    this.entries.splice(0, this.entries.length - kept)
    this.index = this.entries.length
  }

  get canUndo() {
    return this.index > 0
  }

  get canRedo() {
    return this.index < this.entries.length
  }

  /**
   * A field that was changed elsewhere since, like in the form, is skipped, so
   * that undoing never throws away something newer.
   */
  undo(getValue: (key: string) => string): HistoryStep | undefined {
    while (this.index > 0) {
      const { key, before, after, selectionBefore } =
        this.entries[this.index - 1]
      this.index--
      if (getValue(key) === after) {
        return { key, value: before, selection: selectionBefore }
      }
      this.entries.splice(this.index, 1)
    }
    return undefined
  }

  redo(getValue: (key: string) => string): HistoryStep | undefined {
    while (this.index < this.entries.length) {
      const { key, before, after, selectionAfter } = this.entries[this.index]
      if (getValue(key) === before) {
        this.index++
        return { key, value: after, selection: selectionAfter }
      }
      this.entries.splice(this.index, 1)
    }
    return undefined
  }
}
