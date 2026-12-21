import { ITEM_CONTENT_END, ITEM_CONTENT_START } from "./prepare"

const LIST = "ol, ul"
const START = `[class^="${ITEM_CONTENT_START}"]`
const END = `.${ITEM_CONTENT_END}`

const getLastList = (item: Element | null) =>
  [...(item?.children ?? [])].reverse().find((child) => child.matches(LIST))

/**
 * Whether an item has no text of its own, and only holds lists. That is how
 * items that continue an inner list arrive: inside of new outer items, in lists
 * that may be of another kind.
 */
const isHolder = (item: Element) =>
  item.childNodes.length > 0 &&
  [...item.childNodes].every(
    (child) => child instanceof Element && child.matches(LIST),
  )

const isSamePart = (list: Element, next: Element | null): next is Element =>
  !!next?.matches(LIST) &&
  (next.tagName === list.tagName || [...next.children].every(isHolder))

/** Adds the items of the next part of a list to the part before it. */
const mergeLists = (list: Element, next: Element) => {
  for (const item of [...next.children]) {
    const last = list.lastElementChild
    if (!last || !isHolder(item)) {
      list.append(item)
      continue
    }
    for (const inner of [...item.children]) {
      const innerList = getLastList(last)
      if (innerList && isSamePart(innerList, inner)) {
        mergeLists(innerList, inner)
      } else {
        last.append(inner)
      }
    }
  }
  next.remove()
}

/**
 * Moves what the marks are around into the item before them, and joins the
 * list that goes on after it, so that its numbers go on as well.
 */
export const nestItemContents = (body: HTMLElement) => {
  for (;;) {
    // One without another inside of it, so that the inner ones move first.
    const start = [...body.querySelectorAll(START)].find((start) => {
      let next = start.nextElementSibling
      while (next && !next.matches(END)) {
        if (next.matches(START)) {
          return false
        }
        next = next.nextElementSibling
      }
      return true
    })
    if (!start) {
      break
    }
    const level = Number(start.className.slice(ITEM_CONTENT_START.length))
    const content: Element[] = []
    let end = start.nextElementSibling
    while (end && !end.matches(END)) {
      content.push(end)
      end = end.nextElementSibling
    }
    const list = start.previousElementSibling
    start.remove()
    end?.remove()
    if (!list?.matches(LIST)) {
      continue
    }
    let item = list.lastElementChild!
    for (let i = 1; i < level; i++) {
      item = getLastList(item)?.lastElementChild ?? item
    }
    item.append(...content)
    while (isSamePart(list, list.nextElementSibling)) {
      mergeLists(list, list.nextElementSibling)
    }
  }
  body.querySelectorAll(END).forEach((mark) => mark.remove())
  // A list that starts with an inner item has nothing to say by itself.
  for (const list of [...body.querySelectorAll(LIST)]) {
    const [item, ...others] = list.children
    if (item && others.length === 0 && isHolder(item)) {
      list.replaceWith(...item.children)
    }
  }
}
