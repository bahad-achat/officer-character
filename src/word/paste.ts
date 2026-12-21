/**
 * What is copied from Word has its lists as plain paragraphs, with the number or
 * the bullet as a text and the level in the style. This makes them lists again,
 * and lets ordinary paragraphs look like the rest of the document.
 */

// Only Word names its styles like this.
const WORD = /\bmso/i
const RIGHT_ALIGNED = /text-align:\s*right;?/i
const LIST_STYLE = /mso-list:\s*(l\d+)\s+level(\d+)/
const MARKER = '[style*="mso-list:Ignore"], [style*="mso-list: Ignore"]'
// A number or a letter with a dot or a bracket after it. Bullets are symbols.
const NUMBER = /^[\s(]*[\p{L}\p{N}]{1,4}[.)]/u

const getListStyle = (element: Element | null) =>
  LIST_STYLE.exec(element?.getAttribute("style") ?? "")

export const cleanWordHtml = (html: string) => {
  if (!WORD.test(html)) {
    return html
  }
  const document = new DOMParser().parseFromString(html, "text/html")
  // The lists that are open, from the outer one to the one of the last item.
  let open: Element[] = []
  for (const paragraph of [...document.body.querySelectorAll("p")]) {
    const style = getListStyle(paragraph)
    if (!style) {
      continue
    }
    const level = Number(style[2])
    const marker = paragraph.querySelector(MARKER)
    const tag = NUMBER.test(marker?.textContent ?? "") ? "ol" : "ul"
    // A symbol may be inside of an element that only sets its font.
    let empty = marker?.parentElement
    marker?.remove()
    while (empty && empty !== paragraph && !empty.textContent?.trim()) {
      const parent: HTMLElement | null = empty.parentElement
      empty.remove()
      empty = parent
    }

    // The list goes on only right after its last item.
    if (paragraph.previousElementSibling !== open[0]) {
      open = []
    }
    open.length = Math.min(open.length, level)
    if (open.length === level && open[level - 1].localName !== tag) {
      // Another kind of list starts at this level.
      open.length = level - 1
    }
    while (open.length < level) {
      const list = document.createElement(tag)
      const item = open.at(-1)?.lastElementChild
      if (item) {
        item.append(list)
      } else if (open.length === 0) {
        paragraph.before(list)
      } else {
        // A level was skipped, so an item without a text holds the list.
        open.at(-1)!.append(document.createElement("li"))
        open.at(-1)!.lastElementChild!.append(list)
      }
      open.push(list)
    }
    const item = document.createElement("li")
    const content = document.createElement("p")
    content.append(...paragraph.childNodes)
    item.append(content)
    open[level - 1].append(item)
    paragraph.remove()
  }
  // Word says that every Hebrew paragraph is on the right. Here that is where
  // they are anyway, with both sides straight. The style is changed as a text,
  // since the browser would drop what it doesn't know from it, like the lists.
  for (const paragraph of document.body.querySelectorAll("p")) {
    const style = paragraph.getAttribute("style") ?? ""
    if (paragraph.getAttribute("dir")?.toLowerCase() === "rtl") {
      paragraph.setAttribute("style", style.replace(RIGHT_ALIGNED, ""))
    }
  }
  return document.body.innerHTML
}
