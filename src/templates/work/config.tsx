import { TemplateInfo } from "../../typst";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  group: "כללי",
    name: "עבודה",
    color: "pink",
    parameters: [
      {
        name: "content",
        label: "תוכן",
        lines: 5,
        placeholder: "1. משהו מגניב\n2. משהו נוסף\n\tא. משהו",
        isTypst: true,
      },
    ],
  };
