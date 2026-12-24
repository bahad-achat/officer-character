import { TemplateInfo } from "../../typst"
import { RISK_PARAMETER, updateRiskAssessments } from "../../riskAssessment"
import typstCode from "./template.typ?raw"

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  group: "צה״לי",
  name: "ניהול סיכונים",
  color: "cyan",
  onChange: updateRiskAssessments,
  parameters: [
    {
      name: "event-details",
      label: "פרטי אירוע",
      isTypst: true,
    },
    RISK_PARAMETER,
  ],
}
