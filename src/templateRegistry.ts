import { addedPartsParameter, canAddParts } from "./documentParts"
import { getLocalStorage } from "./hooks"
import { TEMPLATES } from "./templates"
import { TemplateInfo } from "./typst"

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

let builtIn: Record<string, TemplateInfo> | undefined

export const getTemplates = () => {
  return {
    ...(builtIn ??= withAddedParts(TEMPLATES)),
    ...withAddedParts(
      getLocalStorage<Record<string, TemplateInfo>>("Custom Formats"),
    ),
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
