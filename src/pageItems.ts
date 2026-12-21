import { isRichTextEmpty, parseRichText } from "./placeholders"
import { TemplateParameter } from "./typst"

/** Fields that can repeat, like the rows of a schedule. */

type Path = (string | number)[]

export interface PageItem {
  // Where the list of items is in the parameters.
  path: Path
  index: number
  count: number
  parameter: TemplateParameter
}

export const getIn = (target: any, path: Path) =>
  path.reduce((value, key) => value?.[key], target)

/** The item that a field belongs to, which is the closest one to it. */
export const findItem = (
  parameters: TemplateParameter[],
  values: Record<string, any> | undefined,
  path: Path,
): PageItem | undefined => {
  let at = path.length - 1
  while (at >= 0 && typeof path[at] !== "number") {
    at--
  }
  if (at === -1) {
    return undefined
  }
  let parameter: TemplateParameter | undefined
  let children = parameters
  for (const key of path.slice(0, at)) {
    if (typeof key === "string") {
      parameter = children.find(({ name }) => name === key)
      children = parameter?.children ?? []
    }
  }
  const items = getIn(values, path.slice(0, at))
  return (
    parameter && {
      path: path.slice(0, at),
      index: path[at] as number,
      count: Array.isArray(items) ? items.length : 0,
      parameter,
    }
  )
}

/** Fields that can repeat start with one item, which is filled in like a form. */
export const addFirstItems = (
  parameters: TemplateParameter[],
  values: Record<string, any> = {},
) => {
  let result = values
  for (const { name, variadic, isOptional, children = [] } of parameters) {
    if (!variadic || (isOptional && !values[name])) {
      continue
    }
    const items: any[] = values[name] || [{}]
    if (!Array.isArray(items)) {
      continue
    }
    const filled = items.map((item) => addFirstItems(children, item ?? {}))
    if (items !== values[name] || filled.some((item, i) => item !== items[i])) {
      result = { ...result, [name]: filled }
    }
  }
  return result
}

/**
 * Whether two lists of items say the same. A field that was typed in and then
 * undone is an empty text instead of nothing at all.
 */
export const isSameContent = (a: any, b: any) => normalize(a) === normalize(b)

const normalize = (value: any) =>
  JSON.stringify(value, (_, part) => {
    if (typeof part === "string") {
      const content = parseRichText(part)
      return part === "" || (content && isRichTextEmpty(content))
        ? undefined
        : part
    }
    // The order of the fields has no meaning.
    return part && typeof part === "object" && !Array.isArray(part)
      ? Object.fromEntries(
          Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)),
        )
      : part
  })
