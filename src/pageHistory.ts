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
  // The field to go to, when it isn't the one that changed, like when a whole
  // item was added or deleted.
  focusBefore?: string
  focusAfter?: string
}

/** What the buttons and the keyboard use. */
export interface HistoryControls {
  undo: () => void
  redo: () => void
}

export interface HistoryStep {
  key: string
  value: string
  selection: TextSelectionRange
  focus?: string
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
  undo(
    isCurrent: (key: string, value: string) => boolean,
  ): HistoryStep | undefined {
    while (this.index > 0) {
      const { key, before, after, selectionBefore, focusBefore } =
        this.entries[this.index - 1]
      this.index--
      if (isCurrent(key, after)) {
        return {
          key,
          value: before,
          selection: selectionBefore,
          focus: focusBefore,
        }
      }
      this.entries.splice(this.index, 1)
    }
    return undefined
  }

  redo(
    isCurrent: (key: string, value: string) => boolean,
  ): HistoryStep | undefined {
    while (this.index < this.entries.length) {
      const { key, before, after, selectionAfter, focusAfter } =
        this.entries[this.index]
      if (isCurrent(key, before)) {
        this.index++
        return {
          key,
          value: after,
          selection: selectionAfter,
          focus: focusAfter,
        }
      }
      this.entries.splice(this.index, 1)
    }
    return undefined
  }
}
