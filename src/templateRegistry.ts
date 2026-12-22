import { addedPartsParameter, canAddParts } from "./documentParts"
import { getLocalStorage } from "./hooks"
import { TEMPLATES } from "./templates"
import type { TemplateInfo } from "./typst"

// The first of the groups, where a format without one is shown.
const DEFAULT_GROUP = "כללי"

const withAddedParts = (
  templates: Record<string, TemplateInfo>,
): Record<string, TemplateInfo> =>
  Object.fromEntries(
    Object.entries(templates).map(([type, template]) => [
      type,
      canAddParts(type)
        ? {
            ...template,
            parameters: [...template.parameters, addedPartsParameter],
          }
        : template,
    ]),
  )

/**
 * The formats that a person added. One of them may lack fields, and the site
 * must still open.
 */
export const readCustomFormats = (): Record<string, TemplateInfo> => {
  let formats: unknown
  try {
    formats = getLocalStorage("Custom Formats")
  } catch (ignored) {
    return {}
  }
  if (!formats || typeof formats !== "object" || Array.isArray(formats)) {
    return {}
  }
  const text = (value: unknown, fallback: string) =>
    typeof value === "string" && value !== "" ? value : fallback
  return Object.fromEntries(
    Object.entries(formats as Record<string, Partial<TemplateInfo>>)
      .filter(([, format]) => !!format && typeof format === "object")
      .map(([type, format]) => [
        type,
        {
          ...format,
          name: text(format.name, type),
          group: text(format.group, DEFAULT_GROUP),
          color: text(format.color, "gray"),
          parameters: (Array.isArray(format.parameters)
            ? format.parameters
            : []
          ).filter(
            (parameter) =>
              !!parameter &&
              typeof parameter === "object" &&
              typeof parameter.name === "string",
          ),
        } as TemplateInfo,
      ]),
  )
}

let builtIn: Record<string, TemplateInfo> | undefined

export const getTemplates = () => {
  return {
    ...(builtIn ??= withAddedParts(TEMPLATES)),
    ...withAddedParts(readCustomFormats()),
  }
}

export const getNameToTemplateMap = (templates: {
  [key: string]: TemplateInfo
}) => {
  const result: Record<string, string> = {}
  for (const key in templates) {
    result[templates[key].name] = key
  }
  return result
}

export const getTemplatesByGroup = () => {
  const templatesByGroup: Record<string, string[]> = {}
  const templates = getTemplates()
  for (const template in templates) {
    if (!templatesByGroup[templates[template].group]) {
      templatesByGroup[templates[template].group] = []
    }
    templatesByGroup[templates[template].group].push(template)
  }
  return templatesByGroup
}
