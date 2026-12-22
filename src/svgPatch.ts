/**
 * Changes a drawn page into its next drawing, and touches only what differs.
 * A letter that is typed changes one line, and the browser then lays out and
 * paints that line instead of the whole page, and keeps the pictures as they
 * are.
 */

const SVG_NAMESPACE = "http://www.w3.org/2000/svg"

const isElement = (node: Node): node is Element =>
  node.nodeType === Node.ELEMENT_NODE

const canPatch = (from: Node, to: Node) =>
  isElement(from) &&
  isElement(to) &&
  from.namespaceURI === to.namespaceURI &&
  from.localName === to.localName

const patchAttributes = (from: Element, to: Element) => {
  for (const { name, value, namespaceURI } of to.attributes) {
    if (from.getAttribute(name) !== value) {
      from.setAttributeNS(namespaceURI, name, value)
    }
  }
  if (from.attributes.length !== to.attributes.length) {
    for (const { name } of [...from.attributes]) {
      if (!to.hasAttribute(name)) {
        from.removeAttribute(name)
      }
    }
  }
}

const patchChildren = (from: Node, to: Node) => {
  const before = [...from.childNodes]
  const after = [...to.childNodes]
  // Whatever is the same at both ends stays, with all that is in it.
  let start = 0
  const shorter = Math.min(before.length, after.length)
  while (start < shorter && before[start].isEqualNode(after[start])) {
    start++
  }
  let beforeEnd = before.length
  let afterEnd = after.length
  while (
    beforeEnd > start &&
    afterEnd > start &&
    before[beforeEnd - 1].isEqualNode(after[afterEnd - 1])
  ) {
    beforeEnd--
    afterEnd--
  }

  const next = before[beforeEnd] ?? null
  let index = start
  for (; index < beforeEnd && index - start < afterEnd - start; index++) {
    const old = before[index]
    const changed = after[index]
    if (canPatch(old, changed)) {
      patchAttributes(old as Element, changed as Element)
      patchChildren(old, changed)
    } else {
      from.replaceChild(changed, old)
    }
  }
  for (let rest = index; rest < beforeEnd; rest++) {
    from.removeChild(before[rest])
  }
  for (let rest = index; rest < afterEnd; rest++) {
    from.insertBefore(after[rest], next)
  }
}

/** @param svg the element that holds a page, as it was drawn before */
export const patchSvg = (svg: Element, html: string) => {
  // Nothing in it is laid out or painted until it's on the page.
  const next = document.createElementNS(SVG_NAMESPACE, "svg")
  next.innerHTML = html
  patchChildren(svg, next)
  // For the tests: the page must be exactly what a new drawing would be.
  if (import.meta.env.VITE_CHECK_PATCH) {
    const expected = document.createElementNS(SVG_NAMESPACE, "svg")
    expected.innerHTML = html
    if (
      svg.childNodes.length !== expected.childNodes.length ||
      [...svg.childNodes].some(
        (node, index) => !node.isEqualNode(expected.childNodes[index]),
      )
    ) {
      throw new Error("PATCH MISMATCH: the patched page isn't the new page")
    }
  }
}
